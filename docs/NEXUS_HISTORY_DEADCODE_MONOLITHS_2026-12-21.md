# NEXUS — Histórico de gravação, código morto e diagnóstico dos monólitos (2026-12-21)

**Branch:** `ui/slop-cleanup-1.0.0.260` · parte de `be9d94e` · sem alteração de `main`, versão, manifest, `system.json` ou CHANGELOG.
**Estado de validação:** implementado e coberto por testes automatizados em Node (ficha real + ator em memória, mini-DOM, jQuery simulado, `_replace` e `CSS` stubados). **Não** validado no Foundry 14.360. Nada aqui é homologação.

## 1. Inventário dos 46 pontos de `_captureHistory()` e classificação

Modelo do histórico: `_captureHistory()` empilha o estado **persistido** (ou o snapshot pendente da fila) e zera o refazer. Logo, o momento da captura não altera o conteúdo capturado; só decide se sobra um passo quando a gravação não acontece ou falha.

| Classe | Descrição | Risco | Pontos |
|---|---|---|---|
| A | capturar → mutar → **uma** gravação, sem retorno no meio | Baixo: só falha de `actor.update` deixava passo falso | 31 na ficha (`actor-sheet-v1.0.0.js`), 8 em `actor-sheet-listeners.js` (441, 452, 460, 520, 1296, 1306, 1324, 1331, 1353), 2 em `actor-sheet-library-context.js`, `drop` do canvas |
| B | captura **antes** de guarda/retorno antecipado/lote sem sucesso (passo falso **sem** falha de gravação) | **Real** | `_addComponentsBatch`, `_updateLayoutSetting` (width/height), `_updateComponentSetting` (3 retornos), `_addSavedGroupToCanvas`, `persistInteractionEditor` (save-flow, fluxo/template ausente, comando recusado), handler de `component-setting` (5 retornos, ex. `customBinding` inválido), editor de apresentação (captura no `input`, gravação só no `change`) |
| C | gravação feita por helper/outro evento | Médio | gesto por ponteiro (`finish` → `_saveCanvas`), movimento por teclado (captura na 1ª seta, grava no flush; sem movimento deixava passo), `_saveCanvas` (retorno sem layout) |
| D | multi-gravação / pós-gravação que pode lançar | Baixo | `_removeLayout` (verificações depois da gravação), `_newLayout`/`_addSavedLayoutToActor` |
| E | colar | Corrigido no checkpoint `cff7a91` | `pasteClipboardComponents` |

Não alterado de propósito: gravações sem captura de histórico (ex. `updateSource` do handler de componente) — não é ponto de captura; fora do escopo.

## 2. Correções feitas (commits)

- `cf400a1` — **mecanismo**: `_writeLayouts(layouts, active, { render, history })`. Se a gravação rejeitar, o token é descartado (só se ainda for o topo da pilha; restaura refazer e a entrada que o limite de 80 havia expulsado) e o erro é propagado. Sem token, comportamento idêntico ao anterior. Opção aditiva: contratos de assinatura em `validate-package` reapontados (a opção `render` continua opcional).
- `aa8989b` — classe B da ficha: captura movida para imediatamente antes da gravação (4 operações).
- `bed9d90` + `fe04207` — classe A da ficha: 23 sites passam o token (inclui `_addComponent` avulso, `_addSavedLayoutToActor`).
- `68fc510` — listeners (classes A/B/C), `_saveCanvas` com token (ponteiro e teclado; teclado sem movimento descarta), `drop`, `library-context` (a falha já era tratada com aviso, deixando passo falso). Editor de apresentação passou a capturar no `change`, junto da gravação (o `input` só alterava memória; o estado anterior capturado é o mesmo).
- Contratos de texto reapontados ao comportamento (sem enfraquecer): `validate-package` (3 regex aceitam o `history` aditivo) e `actor-write-coordination` (regex idem). Nenhum teste removido.

Não mudei operações corretas só para uniformizar: `pasteClipboardComponents` mantém o próprio `try/catch` (precisa da notificação ao usuário); o descarte duplo é inofensivo (`_discardHistory` só age no topo).

## 3. Código morto — verificado, **nada removido**

| Item | Evidência | Conclusão |
|---|---|---|
| `scripts/core/actor-property-resolver.js` | Sem import em `scripts/`; só `tests/actor-property-resolver.test.mjs`. A auditoria `PROPERTY_RUNTIME_INTEGRATION_AUDIT_2026-12-15.md` o registra como contrato genérico "implementado e testado", com integração aos consumidores "ainda não iniciada" e proíbe trocar `resolveNexusBinding()` mecanicamente. | Base planejada, ainda não conectada. **Não é resíduo.** Teste é comportamental (leitura de caminho próprio, segurança de segmentos). |
| `scripts/sheets/canvas-group-container-prototype.js` + `styles/nexus-canvas-group-dom-prototype.css` | CSS fora de `system.json`/`manifest.json`/`@import` (o cabeçalho diz "experimental, excluído"); JS só em `tests/group-container-prototype.test.mjs` e `validate-package`. ROADMAP 1.0.0.233: protótipo isolado "para homologação"; "a integração definitiva depende desse teste". `RELEASE_STABILITY_POLICY` §6: remover protótipo só após identificar consumidores e registrar em `docs/archive/`. | Experimento deliberado aguardando decisão do dono sobre nova tentativa de containers DOM. **Não removi.** O bloco em `validate-package` que proíbe ligar o renderer experimental à ficha é um guarda válido. |

**Decisão do dono (2026-12-22): MANTER** o protótipo DOM (JS, CSS, `tests/group-container-prototype.test.mjs` e as proteções em `validate-package`) como experimento reservado para uma possível implementação futura de containers DOM; não integrar à ficha nem alterar seu comportamento. **Manter** também `actor-property-resolver.js` e seus testes como base planejada (sem substituir mecanicamente os mecanismos atuais). Nenhum dos dois foi tocado.
Também sem uso: 18 exports (maioria constantes), deixados.

## 4. Testes adicionados e o que realmente executam

Fixture `tests/helpers/sheet-history-fixture.mjs`: `NexusActorSheet` **real** + ator em memória (`getFlag`/`update` com falha injetável). Executam código de produção: `_readLayouts`, `_normalizeLayout`, `_writeLayouts` (fila, merge, normalização), `_captureHistory`, `_discardHistory`, `_restoreHistory` e as operações. Simulados: ApplicationV2, `render`, `_replace` (identidade), `CSS.escape`.

- `sheet-history-write.test.mjs` (7): sucesso (passo = estado anterior, refazer limpo); falha na gravação (sem passo, mesma pilha de refazer, dado intacto, erro propagado); fila funcional após falha; sem token nada muda; token antigo não descarta passo mais novo; desfazer/refazer coerentes; guarda estrutural de texto (nenhuma captura sem token — é texto, não comportamento).
- `sheet-history-operations.test.mjs` (9): `_updateLayoutSetting`, `_updateComponentSetting`, `_addComponentsBatch`, `_addComponent`, `_deleteComponents`, `_resetGlobalAppearance` — sucesso, retorno antecipado/no-op sem passo, falha na gravação, estado anterior exato no passo.
- `sheet-history-listeners.test.mjs` (5): handlers reais `config-component-text` e `group-setting` (via jQuery simulado) e `_saveCanvas` com token (falha, sucesso, sem layout).
- Mutação verificada: remover o `catch`/descarte, remover o token dos listeners e reverter a posição da captura fazem testes falharem.

[Superado pela seção 8 — lacunas tratadas em 2026-12-22.] Lacunas de teste: gestos reais de ponteiro/teclado em `canvas-interactions.js` (`finish`, `flushKeyboardMove`, `drop`) e `persistInteractionEditor`/`component-setting` com retornos antecipados foram alterados e passam na suíte existente, mas **não têm teste comportamental novo** (dependem de DOM/gesto mais pesado). Só `_saveCanvas` (o elo de gravação) está coberto.

## 5. Resultados

Suíte (`node tests/run-all.mjs`): 174/174 arquivos; `node tests/validate-package.mjs`: exit 0 (execução em Node 22 local, sem Foundry).

## 6. Pendências e riscos

- Foundry 14.360: nada disto foi validado lá (desfazer após falha real de `actor.update`, gestos reais).
- Não revisei `_restoreHistory` quanto a falhas de gravação durante desfazer/refazer.
- Sites sem teste novo listados em §4.
- `_replace`/`_del` e presença de jQuery no V14 seguem sem confirmação oficial (conferir no console do Foundry: `typeof _replace`, `typeof _del`, `_replace({}) instanceof foundry.data.operators.ForcedReplacement`).
- Editor de apresentação continua alterando `_currentLayout` em memória a cada tecla; se a gravação do `change` falhar, a tela diverge do dado até o próximo render (anterior a este trabalho, não é histórico).
- Decisão do dono sobre o protótipo DOM (§3).

## 7. Plano arquitetural dos monólitos (somente diagnóstico; nada refatorado)

Medidas (linhas / listeners / closures de 1º nível): `activateActorSheetListeners` 1330 / 44 `.on` + 15 `addEventListener` / 19; `activateCanvasInteractions` 919 / 72 closures, 1 `AbortController`; `createLibraryApplicationClass` 2675 / 76 `addEventListener`; `_mountExplorer` 2312 / 73; `createLibraryCatalogExplorer` 1224 / 112 closures de 1º nível, 11 listeners. Regra geral: **não dividir só para encolher**; cortar apenas onde há fronteira de estado/ciclo de vida.

### `activateActorSheetListeners` (`actor-sheet-listeners.js:24`)
- Responsabilidades misturadas: ciclo de vida/namespace (limpeza do render anterior), criação de grupos, edição de recursos/valores (já extraída em parte: `activateActorSheetSkillListeners/ResourceListeners/PropertyValueListeners/AliasListeners/PropertyPickerListeners`), inspetor de componente/grupo (`data-component-setting`, `data-group-setting`), editor de interações (`persistInteractionEditor`), camadas/arrastar, tema/tipografia.
- Estado compartilhado: `sheet` (estado de interação, seleção, `_currentLayout`), `inspectorNamespace`, `isSheetOwnedControl`, `getInspectorComponent*`, `persistInteractionEditor`, `renderSheetIfOpen`. Acoplamento forte via closures.
- Fronteiras naturais: (1) inspetor de componente (1033–1290), (2) inspetor de grupo (1290–1360), (3) editor de interações (`persistInteractionEditor` + handlers), (4) camadas/painel (800–990). O padrão `activateActor*Listeners(sheet, ns, isOwned, deps)` já existente é o molde.
- Ciclo de vida: cada módulo extraído deve registrar só no `inspectorNamespace` e entrar na mesma limpeza (`$(document).off(namespace)`); nunca criar segundo namespace.
- Riscos: perder ordem de registro (delegados no `document` vs diretos), handlers duplicados após re-render, `_componentEditorTargetId` e foco/scroll restaurados (`restoreEditorViewport`).
- Ordem e testes por passo: 1º extrair o helper `persistInteractionEditor` (testar com o harness de integração: salvar fluxo, comando recusado, histórico); 2º inspetor de grupo (já coberto parcialmente por `sheet-history-listeners`); 3º inspetor de componente (maior; exige teste de `component-setting` com retornos antecipados e restauração de viewport); 4º camadas. Após cada passo: `actor-sheet-listeners-integration` (contagem de vínculos por namespace, limpeza ao fechar) e o analisador de identificadores.

### `activateCanvasInteractions` (`canvas-interactions.js:96`)
- Mistura: geometria/guias/snap, renderização de grupos e cantos conectados, clipboard (copiar/colar/recortar), seleção/inspetor, gesto por ponteiro (`beginGroupMove`, `processPointerMove`, `finish`, `cancel`), teclado (`beginKeyboardMove`…`flush`), menu de contexto, drag preview/drop da biblioteca.
- Estado compartilhado denso: `gesture`, `keyboardMove*`, `componentElements`, `guides`, `selectionBox`, `canvas`, e `sheet._nexusInteractionActive`. Um único `AbortController` (`listenerScope`) cobre ciclo de vida; `sheet._nexusKeyCleanup` faz flush.
- Fronteiras naturais: **clipboard** (já testável: fixture de colagem), **geometria pura** (`anchors/alignMove/alignResize/otherRects`: funções sem DOM, candidatas a módulo puro com testes numéricos), **drag preview/drop** (autônomo). Ponteiro e teclado compartilham `gesture`/`restoreCanvasKeyboardFocus`/`saveAfterGesture` e **não** devem ser separados sem um objeto de estado explícito.
- Riscos: perda do cleanup único, corrida entre flush do teclado e novo render, histórico/gravação (token passado a `_saveCanvas`).
- Passos/testes: 1º geometria pura (testes de unidade de alinhamento/snap com tabelas); 2º clipboard (testes existentes de paste); 3º drag preview/drop; deixar ponteiro+teclado por último, só com testes de gesto simulados (a escrever antes).

### `createLibraryApplicationClass` (`library-application.js:126`) e `_mountExplorer` (449–2760, 2312 linhas dentro da classe)
- A "função" é uma fábrica de classe ApplicationV2 com `_mountExplorer` ocupando ~86% dela: monta toda a UI imperativamente (barra de comandos, pastas, preferências, backup, menu de contexto, teclado, arrastar/soltar, tear-off) com 73 `addEventListener` e 136 `await`.
- Estado: `savePreferences`, `refreshFolders`, `renderSafely`, `backupService`, seleção, `render()` local; só um `AbortController`/limpeza parcial (4 menções de cleanup) → risco de listeners acumulados.
- Fronteiras naturais: commandbar, árvore de pastas, backup/importação, menu de contexto, drag/drop e tear-off. Cada uma consome o mesmo `render`/estado da biblioteca.
- Riscos: ordem de montagem, closures capturando `render`, vazamento de listeners no re-render, regressões visuais (não testáveis sem Foundry).
- Pré-requisito antes de qualquer corte: levantar o contrato de estado compartilhado (um objeto `explorerContext` explícito) e testes de montagem/limpeza em mini-DOM; só então extrair uma seção por vez (começando por backup/importação, de menor acoplamento visual).

### `createLibraryCatalogExplorer` (`catalog-explorer.js:1197`)
- Fábrica de componente com 112 closures de 1º nível (estado + helpers + render de detalhes). Maior coesão que os demais: é um módulo pequeno sob forma de função longa.
- Fronteiras: normalização/filtragem do catálogo (pura), renderização de lista, `renderDetails`, seleção (`notifySelectionChanged`).
- Risco menor; candidato a primeiro corte dentro da biblioteca: extrair funções puras (filtro/ordenação) com testes numéricos, mantendo a fábrica como orquestradora.

### Ordem global sugerida (quando autorizado)
1. Funções puras com testes (geometria do canvas, filtros do catálogo). 2. `persistInteractionEditor` + inspetor de grupo. 3. Clipboard/drag do canvas. 4. Inspetor de componente. 5. Seções do `_mountExplorer` após contrato de estado. Cada passo: commit próprio, suíte completa, `validate-package`, e homologação no Foundry antes de passar ao seguinte nos itens visuais.


## 8. Atualização 2026-12-22 — revisão complementar e preparação arquitetural

Decisões do dono aplicadas: manter protótipo DOM e `actor-property-resolver` (§3); fechar as lacunas de teste do histórico; extrair somente funções puras isoláveis em Node; **não** dividir `activateActorSheetListeners`, `activateCanvasInteractions` nem `_mountExplorer` antes da homologação correspondente.

### 8.1 Histórico — lacunas fechadas
Commits: `1881db5`, `a674496`.
- **`_restoreHistory` com falha de gravação** (código real + ator em memória): falha ao desfazer ou refazer preserva as DUAS pilhas e o dado persistido; a fila serializada não trava (a restauração seguinte funciona); com duas restaurações simultâneas e a 1ª falhando, a 2ª aplica só um passo. Achado: `_restoreHistory` já estava correto; o **atalho Ctrl+Z/Ctrl+Shift+Z/Ctrl+Y** deixava a rejeição escapar (sem aviso e sem devolver o foco ao Canvas). Corrigido com `restoreHistorySafely` (log, notificação de erro, retorna `false`, foco restaurado). Caminho feliz preservado e testado.
- **Gestos reais do Canvas** (`tests/canvas-gestures-history.test.mjs`, 8 testes; fixture `tests/helpers/canvas-gesture-fixture.mjs`): executa o `activateCanvasInteractions` REAL sobre o mini-DOM. Arrastar = 1 captura e token repassado a `_saveCanvas`; clique sem mover e `pointercancel` = nenhuma captura/gravação; falha na gravação = sem passo falso e o erro continua visível; teclado (várias setas) = 1 captura e 1 gravação no `keyup`; seleção bloqueada = nenhuma captura; `drop` com sucesso/tipo inválido/falha; Ctrl+Z/Y com falha.
- **`component-setting` e `persistInteractionEditor`** (`tests/sheet-history-listeners.test.mjs`, agora 7 testes): caminho inválido (`customBinding`) e componente fora do dado persistido = sem passo; valor válido = 1 passo com estado anterior exato; falha = 0 passo e dado intacto; `add-flow` = 1 passo, falha = 0 e usuário avisado; `remove-flow`/`save-flow`/`add-library-flow` recusados = 0 passos e dado intacto.
- Mutação verificada: remover o token de `_saveCanvas`, capturar cedo demais (pointer, component-setting, interações) e remover o tratamento do atalho fazem testes falharem.
- O que é simulado: ficha do Canvas (registrador mínimo cujo `_saveCanvas`/`_writeLayouts` seguem o contrato "falha ⇒ descarta o token", já provado na ficha real), rAF síncrono, geometria dos elementos, jQuery, `_replace`, `CSS.escape`. Não é Foundry.

### 8.2 Extrações puras (sem mudança de comportamento)
- `4b25b73` — `scripts/core/canvas-geometry.js` ganhou `clampCanvasBox`, `computeMoveAlignment`, `computeResizeAlignment`, `getResizeEdge`, `getRectsUnion`; `canvas-interactions.js` delega (as guias continuam desenhadas no closure; a duplicata local `anchors` virou `getAxisAnchors`). Teste (`canvas-geometry-extraction.test.mjs`, 6) compara com cópia literal da implementação anterior em milhares de entradas pseudoaleatórias (inclusive fora dos limites e com encaixes reais) e verifica que a entrada não é alterada.
- `2572131` — novo `scripts/library/catalog-sorting.js`: `filterLibraryVisibleResources`, `createLibraryResourceComparator`, `getLibraryFolderEntries`; `render()` do explorador delega. Teste (`catalog-sorting-extraction.test.mjs`, 2) compara com o bloco literal anterior em mais de 5.000 cenários (13 modos × 4 visões). Três asserções de TEXTO sobre a ordenação (`library-ui-contract`, `library-explorer-layout-storage`) foram reapontadas ao comportamento do comparador, mantendo a intenção (nome alterna sentido; tamanho/data/tags ordenam nos dois sentidos).
- Contratos públicos e dados persistidos: inalterados; `createLibraryCatalogExplorer` mantém a mesma API. Nada de `game.nexus.*`, formatos ou CSS tocado. Os monólitos continuam como estavam (apenas menores por delegação, sem divisão de responsabilidades).

### 8.3 Resultados
Suíte: 177/177 arquivos; `validate-package` exit 0 (Node local, sem Foundry).

### 8.4 Riscos ainda pendentes
- Tudo acima é automatizado em Node; **nenhum** fluxo foi observado no Foundry 14.360 (gestos reais de ponteiro/teclado, `drop` a partir da Biblioteca, Ctrl+Z após falha real de `actor.update`, edição no inspetor).
- O pointerup/`drop` com falha de gravação ainda propaga a rejeição do listener (erro visível no console, sem aviso ao usuário); o histórico fica consistente, mas não há notificação nesses dois fluxos (decisão de UX pendente).
- Fixture de gestos usa ficha simulada: a integração real `finish` → `_saveCanvas` real está coberta por partes (wiring aqui, `_saveCanvas` real em `sheet-history-listeners`), não de ponta a ponta.
- `_replace`/`_del` e jQuery no V14: confirmação oficial continua pendente.
- Editor de apresentação ainda atualiza `_currentLayout` em memória a cada tecla.

### 8.5 O que continua dependendo de homologação real
Qualquer divisão de `activateActorSheetListeners`, `activateCanvasInteractions` ou `_mountExplorer`; validação visual/funcional de arrastar, teclado, soltar da Biblioteca e desfazer/refazer no Foundry 14.360; a integração (ou arquivamento) do protótipo de containers DOM e do `actor-property-resolver`.

### 8.6 Próximos passos seguros (sem homologação)
Mais extrações puras com oráculo (por exemplo, `otherRects` com dados em vez de elementos, cálculo de `smartKeys` do catálogo, helpers de `keyboardMove`), sempre com teste contra a implementação anterior e sem tocar em listeners ou ciclo de vida.

## 9. Fechamento da etapa (2026-12-22)

### 9.1 Notificações de falha no Canvas (`66850a8`)
`pointerup`/`finish`, soltar da Biblioteca (`drop`) e liberação do teclado tinham a rejeição solta (erro só no console). Agora, em falha de gravação: log + **um** aviso ao usuário (erro marcado `nexusUserNotified` impede aviso duplicado se outra camada já o comunicou), geometria anterior restaurada na tela (gesto e teclado) para não sugerir sucesso, histórico consistente (token descartado), seleção preservada no `drop` (a nova seleção só é aplicada após gravar) e nenhum `render` de sucesso. Sucesso e gestos normais não mudam. Ctrl+Z/Y já tratava a falha (§8.1). Nenhuma camada inferior (`_saveCanvas`, `_writeLayouts`) notifica, então não há duplicidade hoje; a marca protege futuras camadas.

### 9.2 Teste ponta a ponta (`9f7cfe5`, `tests/canvas-e2e-history.test.mjs`, 4 testes)
Cadeia **real**: `activateCanvasInteractions` → eventos `pointerdown/move/up` (e teclado) → `finish`/`flushKeyboardMove` → `NexusActorSheet._saveCanvas` → `_writeLayouts` (fila, merge, normalização) → `actor.update`; também reais `_captureHistory`, `_discardHistory`, `_readLayouts`, `_setSelection`, `_restoreHistory`. Comprova: uma captura por operação válida; gravação correta (e demais componentes intactos); estado anterior no desfazer e desfazer/refazer restaurando; falha real sem passo falso, pilhas idênticas às de antes, dado intacto, um aviso, tela restaurada e recuperação posterior; clique sem mover e `pointercancel` sem captura nem `actor.update`; teclado (1 captura/1 gravação; falha restaura). Mutação verificada (remover o descarte em `_writeLayouts` derruba 2 testes aqui e 2 em `sheet-history-write`; captura incondicional e token ausente também derrubam).
**Continua simulado:** mini-DOM (sem layout/estilo/foco reais), jQuery (adaptador só com `find().each`), rAF síncrono, `render` da ficha, `_replace`, `CSS.escape`, `ui.notifications`, `Actor.update` do Foundry (ator em memória) e o ciclo ApplicationV2. Achado de fixture: um rAF síncrono que devolve id não nulo trava `pointerMoveFrame`; a fixture devolve 0.

### 9.3 Revisão das extrações puras
- Exports/imports corretos; `canvas-geometry.js` e `catalog-sorting.js` **sem DOM/Foundry** (teste de texto confirma ausência de globais e imports de ficha). A duplicata local `anchors` já virou `getAxisAnchors`; o `compareText` do explorador foi removido. Resta uma comparação textual parecida em `explorer-tree-renderer.js` (sem `numeric: true`, semântica diferente): **deixada** de propósito.
- Os testes comparam **comportamento anterior × novo**: oráculos com cópia literal do código antigo (geometria: milhares de entradas; catálogo: >5.000 cenários × 13 modos), com verificação de que há encaixes reais exercitados. Mutação confirmada.
- Limites/entradas inválidas: NaN, layout menor que o mínimo, tamanhos zero/negativos e arredondamentos de borda foram **caracterizados contra o legado** (idênticos). Endurecimentos mínimos, sem efeito em entradas válidas: `computeResizeAlignment` com direção ausente/não textual não lança (antes `TypeError`) e `getLibraryFolderEntries` com pastas ausentes devolve `[]`. Não endurecidos (herdam o legado; chamadores sempre passam dados válidos): recurso `null` no comparador e pasta sem `name` com busca ativa lançam como antes.

### 9.4 Inventário de outras funções puras (SOMENTE inventário; nada extraído)
| Candidato | Onde | Observação / risco |
|---|---|---|
| Clamp do deslocamento por união de caixas (`clamp(dx,-minX,W-maxR)`) | `canvas-interactions` ~594 (ponteiro) e ~763 (teclado) | Mesma matemática duplicada; extração segura com oráculo. Mover só a conta, não o loop de DOM. |
| Cálculo de `smartKeys` (favoritos/recentes/coleção/atalho/raiz) | `catalog-explorer` ~1939 | Pura dado `preferences`/visão/`hiddenResourceKeySet`; boa candidata com oráculo. |
| Validação de caminho de `customBinding` (regex) e normalização `system.` | `actor-sheet-listeners` ~1089 | Pura; extrair deve preservar mensagens e retornos antecipados (cobertos por teste). |
| Interpretação numérica por chave (`width`/`height`/fonte) no `component-setting` | `actor-sheet-listeners` | Pura em parte; separar do DOM exige cuidado. |
| `clipboardHasContent` | `canvas-interactions` ~238 | Trivial; extrair não compensa. |
| `pick` de cor de tema | `catalog-explorer` ~490 | Pura, pequena; sem ganho real. |
| Comparação de nomes da árvore | `explorer-tree-renderer` | Semântica distinta do catálogo; não unificar sem decisão. |
Fora de escopo (dependem de DOM, estado compartilhado ou ciclo de vida): corpo dos listeners, `finish`/`cancel`/teclado, `_mountExplorer`, `createLibraryApplicationClass`.

### 9.5 Verificar no Foundry 14.360 (lista objetiva)
1. Arrastar e redimensionar componente: posição gravada; Ctrl+Z restaura; Ctrl+Shift+Z/Ctrl+Y refaz.
2. Mesmo gesto com gravação bloqueada (ex.: ator sem permissão de edição): aparece UM aviso de erro, o componente volta à posição anterior e o Ctrl+Z não desfaz nada "fantasma".
3. Clique sem mover, duplo clique e Esc/cancelamento durante o gesto: nada gravado e nenhum passo no Ctrl+Z.
4. Setas do teclado (várias seguidas): um único passo; falha de gravação restaura a posição.
5. Arrastar um item da Biblioteca para o Canvas: componente criado, selecionado e desfazível; sem permissão: um aviso, seleção anterior mantida, nenhum componente criado.
6. Ctrl+Z/Y com falha real de `actor.update`: aviso e foco no Canvas.
7. Inspetor: alterar valores de componente/grupo, `customBinding` inválido (não cria passo), editor de interações (adicionar/remover/salvar fluxo).
8. Catálogo da Biblioteca: todos os modos de ordenação (nome, tipo, origem, tamanho, data, tag), visões favoritos/recentes/coleções e a listagem de pastas conferem com o comportamento anterior.
9. Console do Foundry: `typeof _replace`, `typeof _del`, `_replace({}) instanceof foundry.data.operators.ForcedReplacement`; presença de jQuery em `ActorSheetV2`.
10. Nenhuma regressão visual no Canvas após o aviso/restauração de geometria (grupos, cantos conectados).

### 9.6 Resultados e riscos restantes
Suíte: 178/178 arquivos de teste · `validate-package`: exit 0 (Node local). Riscos: tudo acima é automatizado em Node, nada visto no Foundry; `reportPersistFailure` usa `ui.notifications.error` (API pública, mas a mensagem em pt-BR ainda não foi vista na UI); gestos de grupo/marquee com falha não têm teste dedicado (usam o mesmo `finish`); o protótipo DOM e o `actor-property-resolver` permanecem intocados.

*Este documento não declara a consolidação concluída nem o projeto pronto para homologação final.*
