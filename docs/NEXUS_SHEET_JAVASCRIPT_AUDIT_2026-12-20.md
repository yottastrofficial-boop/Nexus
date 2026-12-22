# Auditoria do JavaScript da ficha — 2026-12-20

Natureza: **somente diagnóstico**. Nenhum arquivo de implementação, template, estilo, versão, manifest ou CHANGELOG foi alterado. Nada aqui é refatoração ou otimização concluída. Documento histórico de uma etapa.

## 1. Estado do repositório (verificado em 2026-12-20)
- Branch `ui/slop-cleanup-1.0.0.260`, commit `af17589`, árvore limpa.
- `origin/main` = `2ca4fd7` (inalterada). Trabalho anterior preservado (menus `--nexus-popup-*`, tipografia da ficha).
- Testes na última execução registrada: 166/166; `validate-package` rc=0. Não reexecutados nesta etapa (nada mudou).

## 2. Arquivos analisados
Núcleo da ficha, em `scripts/sheets/`: `actor-sheet-v1.0.0.js` (4360 linhas), `actor-sheet-listeners.js` (1360), `canvas-interactions.js`, `actor-alias-listeners.js`, `actor-sheet-listener-lifecycle.js`, `actor-sheet-resource-value-editor.js`, `actor-sheet-resource-listeners.js`, `actor-property-*-listeners.js`, `actor-sheet-rendering.js`, `canvas-viewport.js`, `canvas-play-interactions.js`, `canvas-connected-corners.js`, `panel-window.js`. Templates e `scripts/core/*` só quando necessário para entender a relação com o DOM. Testes em `tests/` foram lidos para avaliar cobertura.

## 3. Escopo e limitações
- **Nada foi executado no Foundry.** Tudo abaixo vem de leitura de código, histórico git e análise estática. Itens marcados "a confirmar no Foundry" dependem do comportamento real do V14.360.
- Não há medições de tempo: nenhum ganho de desempenho é afirmado. Onde há suspeita de custo, ela está marcada como **não medida**.
- Contagens textuais (regex) são inventário, não prova de defeito.
- Não ampliado ao sistema inteiro; `scripts/core` aparece apenas como referência de comparação.

## 4. Inventário (método e números)
Método: regex sobre o código sem comentários, 20 arquivos de `scripts/sheets/`. Contagem textual; um mesmo padrão pode ser omitido se escrito de forma incomum.

| Item (ficha, 20 arquivos) | Total |
|---|---|
| `addEventListener` / `removeEventListener` | 52 / 13 |
| Registros diretos em `document`/`window` (`addEventListener`) | 8 |
| Chamadas jQuery `.on(`/`.off(` | 75 (dos quais 21 handlers delegados em `$(document)`) |
| `querySelector` / `querySelectorAll` | 193 / 49 |
| `innerHTML` | 3 |
| `requestAnimationFrame` / `setTimeout` | 22 / 4 |
| `ResizeObserver`/`MutationObserver`/`IntersectionObserver` | 6 |
| `document.querySelector*` direto em `actor-sheet-v1.0.0.js` / `actor-sheet-listeners.js` | 7 / 3 |
| `ownerDocument` (uso para janelas destacadas) | 0 |

Maiores funções (AST via TypeScript, 4 arquivos da ficha: 838 funções): `activateActorSheetListeners` 1337 linhas, `activateCanvasInteractions` 907, `activateActorAliasListeners` 427, `_mountFloatingUI` 322, `_setSelection` 320, `_prepareContext` 197, `_refreshBoundComponents` 185. Funções > 150 linhas: 8 (> 80 linhas: 18). Referência de `scripts/core`: 25 de 1982 funções > 150 linhas.

Cobertura: nenhum teste importa `actor-sheet-v1.0.0.js` (a classe `NexusActorSheet`). 16 testes leem fontes da ficha como texto; 17 importam módulos auxiliares (`canvas-interactions`, `sheet-interaction-state`, etc.).

## 5. Ciclo de vida
Fluxo: `render()` (sobrescrito) captura rolagem/foco → `_onRender` → migrações assíncronas → `activateListeners` (jQuery) → hooks → `_refreshBoundComponents` → `_activateCanvas`; `_onClose` desfaz tudo.

Pontos corretos (evidência):
- Gerações invalidam continuações assíncronas: `_nexusRenderGeneration`, `_nexusUiRestoreGeneration`, `_nexusRefreshGeneration`, `_nexusCanvasEditorGeneration`, conferidas após cada `await` em `_onRender`.
- Recursos globais seguem o padrão "limpa o anterior antes de registrar": `_nexusCreateGroupClickCleanup` (listeners.js:375), `_nexusSheetLibraryContextCleanup`, `_nexusFloatingCleanup` (v1.0.0.js:3966), `$(document).off(inspectorNamespace)` (listeners.js:347). `disposeActorSheetListenerResources` é idempotente e tem teste.
- `_onClose` remove os hooks `updateActor` e `nexusDesignApplied`, observers, listeners de `document`/`window`, painéis flutuantes e a lista de propriedades no `document`.
- `canvas-interactions.js` usa um escopo de listeners com `abort()`; `canvas-play-interactions.js` registra e remove em pares.

Fluxo de dados: persistência do valor de recurso é separada da prévia visual (`actor-sheet-resource-value-editor.js`: prévia síncrona, gravação com atraso de 180 ms, descarga no blur e no fechamento). Essa separação é correta; os defeitos P1 e P2 impedem que a prévia funcione.

## 6. Renderização e sincronização
- Atualização incremental: `_refreshBoundComponents` usa um único `Map` de cartões por id e filtra por caminhos alterados (`_collectActorUpdatePaths`). A estrutura é razoável; custo por chamada **não medido**.
- Gravações com `{ render: false }` (listeners.js:476) dependem de refresh explícito; as demais dependem da re-renderização nativa do Foundry (comportamento a confirmar no V14.360).
- `_onRender` executa a cada render: `activateListeners` (remove e recria 21 handlers delegados no `document`, mais os handlers diretos) e, no fim, `_mountFloatingUI` (portal, 2 observers, 2 listeners de `document`, 2 de `window`). Há limpeza, então não é vazamento; é reconstrução completa a cada render. **Custo não medido.**
- `render()` captura ~20 seletores de rolagem a cada chamada e restaura 2 quadros depois (`requestAnimationFrame` duplo). Possível salto visível de rolagem; **não observado**.

## 7. Problemas encontrados

Convenção: **Comprovado** = demonstrado por leitura/análise estática reproduzível; **Risco potencial** = decorre do código mas não foi reproduzido; **Oportunidade** = melhoria sem defeito atual.

### P1 — Alto, comprovado: `previewValues` não declarado no hook `updateActor`
1. `scripts/sheets/actor-sheet-v1.0.0.js:1071`.
2. O handler chama `this._refreshBoundComponents(changes, previewValues)`.
3. Causa: `previewValues` não existe em `_onRender` nem no módulo (aparece só como parâmetro de outros métodos). Introduzido no commit `f5b228b` (2026-12-16).
4. Consequência: a cada `updateActor` do ator da ficha aberta o handler lança `ReferenceError`; o refresh incremental disparado pelo hook nunca roda. O Foundry costuma registrar o erro e continuar (a confirmar). O impacto real depende da re-renderização nativa cobrir as atualizações; se não cobrir, vira Crítico.
5. Evidência: `(let|const|var) previewValues` não existe no arquivo; análise TS2304 (seção 9) aponta a linha 1071.
6. Solução: remover o segundo argumento ou declarar o valor correto (a chamada do hook não tem prévia).
7. Risco: baixo (a chamada só pode melhorar).
8. Testes: carregar a classe com Foundry simulado, disparar `Hooks.callAll("updateActor", ...)` e verificar que não lança e que o componente ligado atualiza.

### P2 — Alto, comprovado: a prévia imediata do recurso é descartada
1. `actor-sheet-v1.0.0.js:1219-1222` e `actor-sheet-listeners.js:479`.
2. `preview` chama `_refreshBoundComponentsSafely(null, { [path]: value })`, mas o método declara `previewValues` e chama `_refreshBoundComponents(changes)` sem repassá-lo.
3. Causa: o commit `f5b228b` ("support immediate optimistic resource previews") alterou a assinatura e a chamada em `_onRender`, mas não o corpo do wrapper (`git blame`: linha 1221 é de `e7ae3db`).
4. Consequência: ao digitar um valor de recurso, os componentes ligados não mudam até a gravação (≈180 ms depois e re-leitura do ator). Isso contradiz o objetivo de resposta visual imediata sem depender de atraso.
5. Evidência: leitura do fluxo `actor-sheet-resource-value-editor.js` → `preview` → wrapper → `_refreshBoundComponents(null)` → `_componentContext(..., previewValues = null)`. O teste do editor de recurso cobre o editor isolado, não a ficha.
6. Solução: repassar `previewValues` no wrapper.
7. Risco: baixo; a prévia só substitui os valores dos caminhos informados e `rollback` já existe.
8. Testes: com a ficha instanciada, simular `input`, verificar o texto do componente antes da gravação e a reversão em `rollback`.

### P3 — Alto, comprovado: colar grupos copiados lança `ReferenceError`
1. `scripts/sheets/canvas-interactions.js:280`.
2. Causa: `translateGroupFrame` é usado mas não importado (o arquivo importa só `translateGroupContents` e `normalizeGroupFrame`). Introduzido em `53bb2491` (2026-12-14).
3. Consequência: ao colar (Ctrl+V ou menu "Colar") um conteúdo com grupos, a função assíncrona falha antes de `_captureHistory`; nada é colado. Colar só componentes funciona, porque o callback do `map` não executa com lista vazia.
4. Evidência: análise TS2304; a função existe em `scripts/core/group-geometry.js:14`; `actor-sheet-v1.0.0.js` a importa corretamente.
5. Solução: importar `translateGroupFrame`.
6. Risco: baixo.
7. Testes: colar um payload com grupo e com componentes+grupo e verificar cópias, deslocamento e entrada de histórico.
8. Observação: `tests/canvas-interactions-locks.test.mjs:185` verifica apenas que o texto `translateGroupFrame` aparece no método; por isso o teste passa com o import ausente (ver P5).

### P4 — Alto, risco potencial: handlers delegados no `document` sem verificar a ficha dona
1. `actor-sheet-listeners.js`: 21 handlers `$(document).on(...${inspectorNamespace})`; sem verificação de dono em 348, 501–510, 935, 948, 968, 985, 1023, 1029, 1033 e, na prática, nos de estilo de texto (1008–1032), cuja checagem (`getInspectorComponent`) só confirma que o elemento está num `.nexus-component-inspector`, não de qual ficha.
2. Causa: o namespace é por ficha, mas o seletor é global: dois eventos de uma única interação disparam os handlers de todas as fichas abertas. Só os handlers de `[data-component-setting]` (1040/1056) e de mídia (357) comparam o painel com `nexus-${sheet.id}-component`.
3. Consequência provável: com duas fichas NEXUS abertas em modo de edição e inspetor visível, uma alteração (por exemplo, tamanho de fonte ou campo de interação) na ficha B também executa o handler da ficha A, que aplica o valor ao componente selecionado em A.
4. Evidência: leitura dos handlers e de `getInspectorComponent`. **Não reproduzido.**
5. Solução: validar `element.closest(".nexus-panel-window")?.id`/dono antes de agir, num ponto único (`getInspectorComponent`), ou delegar no próprio painel.
6. Risco: moderado (o inspetor pode viver no corpo da ficha ou em painel flutuante; as duas origens precisam ser tratadas).
7. Testes: duas fichas simuladas, alteração em uma, e verificação de que a outra não muda.

### P5 — Moderado, comprovado: a cobertura de testes não alcança a classe da ficha
- Nenhum teste importa `actor-sheet-v1.0.0.js`; 16 testes leem fontes como texto (`source.includes(...)`). P1–P3 passaram despercebidos por isso.
- Recomendação: um teste de carga da classe com Foundry simulado (mini-DOM já existe) e um teste de identificadores não declarados nos arquivos da ficha.

### P6 — Moderado, comprovado: funções monolíticas
Seção 4. `activateActorSheetListeners` mistura menus, inspetor, recursos, aliases, grupos e atalhos; `_setSelection` (320 linhas) mistura estado e apresentação. Dificulta testar e foi a origem de P4 (handlers repetidos, cada um com sua própria checagem).

### P7 — Moderado, risco potencial: reconstrução completa a cada render
Seção 6. Possível custo em renders frequentes (por exemplo, atualizações de ator); **não medido**. Não propor cache sem medir.

### P8 — Moderado, risco potencial: consultas globais e `document` principal
- `render()` lê `document.querySelector('[data-tool-panel="aliases"]')` (primeiro painel de **qualquer** ficha) em vez de `this.element`.
- 9 usos de `document.activeElement` e `document.addEventListener` em vez do documento da janela; nenhum `ownerDocument`. Em janelas destacadas (o V14 tem hooks para pop-out) esses pontos olham o documento errado. A confirmar.

### P9 — Baixo, a confirmar: dependência de jQuery e do global `_replace`
- A ficha usa `$` e `html.find(...).on(...)` em larga escala (75 chamadas). Uma fonte não oficial afirma que o V14 removeu o jQuery; as notas oficiais lidas (14.349) não mencionam o assunto. A ficha publicada funciona hoje, mas o risco existe.
- `_replace(...)` (`actor-sheet-v1.0.0.js:1843`, desde 2026-11-24) não é declarado no código. A documentação V14 lista `foundry.data.operators.ForcedReplacement`; a existência de `_replace` como global não foi confirmada. Como o salvamento de layouts funciona desde novembro, é provavelmente um global do Foundry.

### P10 — Baixo: `activateListeners(html)`
Nome herdado da API V1 usado como camada própria sobre `_onRender`. Sem defeito; só nomenclatura.

## 8. Resumo por prioridade
Crítico: 0. Alto: 4 (P1, P2, P3 comprovados; P4 risco potencial). Moderado: 4 (P5, P6 comprovados; P7, P8 potenciais). Baixo: 2.

## 9. Como os números e achados foram obtidos
- Inventário: regex (seção 4), executado em Python sobre o código sem comentários.
- Funções: AST do TypeScript (`typescript` em `/opt/npm-tools`, fora do repositório) sobre 4 arquivos da ficha e sobre `scripts/core/*.js`.
- Identificadores não declarados: `ts.createProgram` com `checkJs`, apenas códigos 2304/2552, excluindo globais conhecidos do Foundry. Resultado em `scripts/sheets/*.js`: 3 ocorrências — `previewValues` (P1), `translateGroupFrame` (P3) e `_replace` (P9, provável global). Os scripts de apoio não estão no repositório.
- Histórico: `git blame` e `git log -S` nos trechos citados.
- Documentação: API V14 (`ForcedReplacement`) e notas de versão 14.349; lacunas registradas em P9.

## 10. Plano sugerido (não iniciado)
1. **6A — Correções pontuais com teste (P1, P2, P3).** Três alterações de 1 linha cada, mais testes que instanciam a ficha. Maior valor e menor risco.
2. **6B — Teste de identificadores não declarados + teste de carga da classe (P5).** Fecha a lacuna que escondeu 6A.
3. **6C — Escopo por ficha nos handlers delegados (P4).** Ponto único de validação do dono; testar com duas fichas.
4. **6D — Medição.** Perfil de `render`/`_refreshBoundComponents`/`_mountFloatingUI` com uma ficha real; só então decidir sobre P7 e P8.
5. **6E — Decomposição de `activateActorSheetListeners` (P6),** por área, apenas depois de 6A–6C com testes.
6. **Foundry real:** confirmar P1 (erro no console), P2 (atraso da prévia), P3 (colar grupo), P8 (janela destacada) e P9 (jQuery, `_replace`).
