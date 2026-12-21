# NEXUS — Correções de JavaScript da ficha (Lote 6A) — 2026-12-20

Escopo: apenas os três defeitos comprovados em `docs/NEXUS_SHEET_JAVASCRIPT_AUDIT_2026-12-20.md` (P1, P2, P3), mais testes comportamentais. Nenhuma refatoração, template, CSS, manifest, versão ou CHANGELOG foi alterado.

**Estado: implementado e validado por testes automatizados simulados. NÃO homologado no Foundry 14.360.**

## Defeitos corrigidos

| ID | Arquivo | Causa | Correção |
|----|---------|-------|----------|
| P1 (alto) | `scripts/sheets/actor-sheet-v1.0.0.js` (`_onRender`, hook `updateActor`) | O callback chamava `_refreshBoundComponents(changes, previewValues)`, mas `previewValues` não existe nesse escopo: `ReferenceError` a cada `updateActor` do ator da ficha. | Chamada passou a ser `this._refreshBoundComponents(changes)`. Filtro por ator, atualização incremental e remoção do hook em `_onClose` inalterados. |
| P2 (alto) | mesmo arquivo (`_refreshBoundComponentsSafely`) | O método aceitava `previewValues`, mas chamava `_refreshBoundComponents(changes)`, descartando a prévia temporária dos recursos (editor → `preview` → ficha). | Repasse: `_refreshBoundComponents(changes, previewValues)`. Separação prévia / persistência / refresh pós-gravação / rollback preservada; falha visual continua capturada (retorna `false` e avisa). |
| P3 (alto) | `scripts/sheets/canvas-interactions.js` (linha 2) | `pasteClipboardComponents` usa `translateGroupFrame`, que não era importado: `ReferenceError` ao colar, depois de remapear ids e antes de gravar. Os testes anteriores só procuravam texto no arquivo. | Adicionado `translateGroupFrame` ao import de `../core/group-geometry.js`. |

## Testes adicionados

- `tests/canvas-paste-flow.test.mjs` (9 testes) + `tests/helpers/canvas-paste-fixture.mjs`. Executa o `activateCanvasInteractions` real (atalho Ctrl+V, `remapGroupClipboardPayload`, geometria, histórico) sobre o mini-DOM, com uma ficha-registrador (grava `writes`/`history`/ordem de eventos). Cobre: só componentes; lista legada; só grupos; componentes + grupos; grupos aninhados (hierarquia, `componentIds`, `childOrder` remapeados); posições relativas (+grade); ids novos sem duplicação (inclusive em colagens repetidas); um único ponto de desfazer capturado antes da gravação; sem histórico/gravação com clipboard vazio, sem layout ativo e fora do modo de edição.
- `tests/actor-sheet-runtime.test.mjs` (10 testes) + `tests/helpers/actor-sheet-fixture.mjs`. Carrega a `NexusActorSheet` real com stubs mínimos (ApplicationV2, Hooks, `$`, `document`, `ui`) e cards falsos. Executa o `_onRender` real e: P1 (callback do hook sem erro, componente vinculado atualizado, outro ator/ficha desconectada/caminho não relacionado ignorados); P2 (prévia de valor e de máximo chega ao `_componentContext`, valor do ator intacto, barra atualizada, volta ao persistido sem prévia, falha visual → `false` + aviso); fluxo com o editor real `createActorSheetResourceValueEditor` (prévia síncrona, gravação só ao confirmar, rollback ao falhar a gravação, falha visual não bloqueia gravação); `_onClose` remove os dois hooks.
- `tests/sheet-undeclared-identifiers.test.mjs` + `tests/helpers/undeclared-identifiers.mjs`. Analisador de escopo ES-module (acorn do Node 22, sem dependências) sobre os 27 arquivos de `scripts/sheets/`: reconhece var/let/const/class/function/import, parâmetros/destructuring, catch, labels, `typeof`; globais ES builtins + navegador + Foundry. Reporta `arquivo:linha — 'nome'`. 2 testes: casos sintéticos (acerto e erro) e varredura real. Sem falsos positivos nos arquivos atuais.

### Verificação por mutação
- Sem o import de `translateGroupFrame`: 6 dos 9 testes de colagem e o teste de identificadores falham.
- P1 revertido: 2 testes da ficha e o de identificadores (`previewValues@1071`) falham.
- P2 revertido: 4 testes da ficha falham.

## Resultados de validação
- Cada teste novo isolado: 9/9, 10/10, 2/2.
- `node tests/run-all.mjs`: 169/169 arquivos (166 anteriores + 3 novos).
- `node tests/validate-package.mjs`: concluído sem erro; `node --check` nos dois arquivos alterados: ok.
- Diff de código de produção: 2 arquivos, 3 linhas.

## Limitações dos testes simulados
- Nada disso roda no Foundry 14.360; ApplicationV2, Hooks, Actor, jQuery e DOM são simulações mínimas. O DOM da ficha é falso (só os seletores usados pelo ramo "resource").
- A fiação de `actor-sheet-listeners.js` (preview/persist/rollback) é **replicada** no teste, pois `activateActorSheetListeners` (jQuery, ~1300 linhas) não roda sem Foundry. Se essa fiação mudar, o teste não detecta sozinho.
- Etapas pesadas de `_onRender` (listeners, canvas, mídia, tema) são stubadas na instância.
- A ficha do teste de colagem é um registrador: não prova persistência em `actor.update` nem renderização.
- O teste de identificadores exige `node --expose-internals` para acessar o acorn embutido; se indisponível, ele é pulado com mensagem explícita. Os globais do Foundry são uma lista; `_replace`/`_del` foram tratados como globais do Foundry, ainda sem confirmação na documentação oficial.
- Observação (não alterada, não verificada no Foundry): na atualização incremental, um componente de recurso só é refeito se `dataPath`/`currentPath`/`maxPath` etc. do próprio componente coincidirem com o caminho alterado; um componente `pv` sem `dataPath` não entra nessa dependência. Não tratado neste lote.

## Pendente no Foundry real
1. P1: sem erro no console ao alterar recursos do ator com a ficha aberta (incl. outro cliente/token vinculado).
2. P2: prévia imediata ao digitar PV/PM/PE, gravação ao confirmar, rollback visual em falha.
3. P3: colar componentes, grupos e grupos aninhados no editor; desfazer/refazer.
4. Confirmar `_replace`/`_del` e a disponibilidade do jQuery na V14 build 360.

Não iniciados (sem autorização): Lote 6B/6C, refatorações, P4/P7/P8/P9.
