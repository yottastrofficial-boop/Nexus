# NEXUS — Integração dos testes da ficha (Lote 6B) — 2026-12-21

Nenhum arquivo de produção foi alterado neste lote (`scripts/`, templates, CSS, manifest, versão, CHANGELOG intactos). Só testes e helpers de teste.

**Estado: testes automatizados simulados passando. NÃO homologado no Foundry 14.360.**

## 1. Diagnóstico (antes do Lote 6B)

| Fluxo | Lote 6A | Problema |
|---|---|---|
| `NexusActorSheet._onRender`, `_refreshBoundComponents*`, `_onClose` | executados de verdade | cards eram objetos falsos, não DOM |
| `activateActorSheetListeners` (1300+ linhas, jQuery) | **não executado** | fiação de `preview/persist/rollback` **replicada** no teste |
| Editor de recursos | real | ligado a callbacks escritos no teste, não aos de produção |
| Colagem | `activateCanvasInteractions` real | sem menu de contexto, sem campo de texto, sem falha de gravação |

Impedimento: o código usa `html.find(...).on(...)` e `$(document).on("evento.namespace", seletor, fn)` em dezenas de pontos, e o Foundry/jQuery não existe no Node.
Menor infraestrutura adicional: um adaptador jQuery que apenas registra `.on/.off` e despacha eventos, sobre o mini-DOM do repositório.

## 2. Melhorias realizadas

- `tests/helpers/jquery-recorder.mjs` (novo, ~75 linhas): `$(node)`, `.find`, `.on` (direto e delegado), `.off(.namespace)`, `trigger()`. Qualquer outro método é um no-op encadeável. Não é jQuery.
- `tests/helpers/actor-sheet-fixture.mjs`: opção `miniDom` e `$` injetável.
- `tests/helpers/mini-dom.mjs`: suporte a `:first-of-type` / `:last-of-type`. Sem isso o `_refreshBoundComponents` real lançava no mini-DOM **depois** de atualizar o texto; a falha era engolida e gerava só um aviso, o que mascarava cenários. Agora os testes exigem **zero avisos** no fluxo normal.
- `tests/helpers/canvas-paste-fixture.mjs`: opções `writeFails`, alvo do evento e `openContextMenu()` (menu real).

## 3. Testes adicionados

Classificação: **[real]** executa código de produção; **[adaptador]** usa o adaptador/mini-DOM; **[stub]** substitui comportamento; **[Foundry]** só valida no Foundry real.

`tests/actor-sheet-listeners-integration.test.mjs` (11) — **[real]+[adaptador]**. Executa `NexusActorSheet` (construtor real) → `activateListeners` → `activateActorSheetListeners` → editor de recursos → `serializeActorPropertyWrite` → `_refreshBoundComponentsSafely` → `_refreshBoundComponents` → `_componentContext` → DOM, e `_onClose`:
1. instalação dos handlers sem erro;
2. digitar → prévia imediata, ator intacto, nenhuma gravação;
3. `change` → grava `system.resources.pv.value` com `{render:false}`;
4. `focusout` grava;
5. valor não numérico ignorado;
6. falha na gravação → rollback para o valor persistido (sem avisos);
7. falha visual não bloqueia a gravação;
8. novo `activateListeners` não duplica handlers delegados; gravação única;
9. fechar: edição pendente é gravada (flush), handlers removidos, eventos posteriores não agem;
10. gravação concluída com `element = null` não lança nem mexe no DOM antigo;
11. slider do modo de jogo: prévia sem gravar (a gravação do slider em `change` **não** é coberta: depende do serviço de escrita do Foundry).

`tests/canvas-paste-flow.test.mjs` (+4, total 13) — **[real]+[adaptador]**: menu de contexto real "Colar" (habilitado e desabilitado), Ctrl+V dentro de campo de texto ignorado, falha assíncrona na gravação (sem render, seleção e clipboard preservados).

`tests/sheet-undeclared-identifiers.test.mjs` (4) — **[real]** sobre o código-fonte: casos sintéticos ampliados (arguments, new.target, import.meta, campos privados, destructuring, `++`, `+=`, heranças, chaves computadas, templates), varredura dos 27 arquivos, sinalização de indisponibilidade e presença obrigatória.

### Verificação por mutação (produção revertida depois de cada uma)
- `preview` vira no-op ou envia como `changes` → falham 3 testes.
- `rollback` vira no-op → falha o teste 6.
- remover `$(document).off(namespace)` do re-render ou do `_onClose` → falham os testes 8 e 9.
- P2 revertido → falham testes de prévia.

## 4. Ciclo de vida (Etapa 3)

Nenhum defeito demonstrado; nenhuma alteração de comportamento.
- Hooks `updateActor`/`nexusDesignApplied` registrados em `_onRender` e removidos em `_onClose` (já coberto no Lote 6A).
- Delegados `$(document)` usam namespace por ficha, limpos antes de reinstalar e em `_onClose` (testes 8 e 9).
- Timers de gravação pendentes são liberados (flush) no re-render e no fechamento; gravação tardia com ficha fechada é inofensiva (teste 10).
- Não demonstrado: duplicação de handlers **diretos** (`html.find().on`) em re-render. Depende de o ApplicationV2 recriar o DOM da ficha a cada render; só verificável no Foundry.

## 5. Observações (não corrigidas, sem alteração de código)
1. **Menu "Colar" × Ctrl+V:** o menu desabilita "Colar" quando `_clipboard.components` está vazio; Ctrl+V aceita clipboard só com grupos. Na prática grupos vazios são raros; baixo impacto.
2. **Falha de gravação ao colar:** `_captureHistory()` ocorre antes de `_writeLayouts`; se a gravação rejeitar, fica um passo de desfazer sem mudança real e a Promise rejeita dentro do handler de teclado (erro não tratado no console). Proposta separada: capturar/descartar histórico conforme o resultado da gravação e tratar o erro com aviso.
3. Componente de recurso sem `dataPath/currentPath/maxPath` não entra na atualização incremental do hook (registrado no Lote 6A).

## 6. Analisador de identificadores (Etapa 5)

Revisado com 30 casos-limite (parâmetros, destructuring, imports/exports, blocos, funções aninhadas, classes com campos/privados/static, generators, labels, `arguments`, `new.target`, `import.meta`, `import()`): sem falsos positivos e sem falsos negativos. Limitações conhecidas: não detecta TDZ (uso antes de `let/const` no mesmo escopo, que só falha em execução); `typeof x` é sempre aceito; globais do Foundry são uma lista (um global novo e legítimo aparece como falso positivo até ser adicionado); `_replace`/`_del` ainda sem confirmação oficial.

Dependência de `node --expose-internals`: o Node não oferece parser JavaScript sem APIs internas, e o repositório não tem dependências. Sem alternativa viável sem pacote externo. Mudança: **falha** quando o acorn embutido não está acessível (o CI usa Node 22, onde está); pular só com `NEXUS_SKIP_IDENTIFIER_CHECK=1`, que aparece como "skipped" com motivo.

## 7. Limitações
- Mini-DOM, adaptador jQuery, Hooks, ator em memória e `ui` são simulados; não há bubbling nativo nem ordem real entre handlers nativos e jQuery.
- Etapas de canvas e painéis flutuantes da ficha são stubadas nos testes de listeners.
- Seletores que o mini-DOM não suporta lançam erro; novos seletores em produção podem exigir extensão do helper.
- Os testes do Lote 6A (`actor-sheet-runtime`) continuam usando cards falsos e a fiação replicada do editor; ficam como cobertura de unidade, a integração real está no arquivo novo.

## 8. Validação
Testes novos individualmente: 11/11, 10/10, 13/13, 4/4. Suíte completa: 170/170. `validate-package`: exit 0. `node --check` em todos os arquivos de teste/helper novos ou alterados: ok. Diff contra `b82c4f8`: 7 arquivos de teste/helper, nenhum de produção.

## 9. Pendente no Foundry 14.360
Digitar/confirmar/rollback de recursos na ficha aberta; re-render sem handlers duplicados; fechar a ficha com edição pendente; colar por Ctrl+V e menu de contexto; presença de `_replace`/`_del` e do jQuery.
