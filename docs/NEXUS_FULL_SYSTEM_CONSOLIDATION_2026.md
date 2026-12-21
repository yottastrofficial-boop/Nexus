# NEXUS — Consolidação geral (checkpoint) — 2026-12-21

**Este documento é um checkpoint, não o relatório de conclusão.** A consolidação completa pedida (9 fases) não foi concluída: o ambiente não permite validação visual nem no Foundry (navegador/Playwright não autorizados), e várias fases dependem disso. O que foi feito foi auditado, corrigido e testado; o restante está classificado abaixo, sem declarar o projeto pronto.

## 1. Estado inicial do repositório
- Repositório `yottastrofficial-boop/Nexus`; branch `ui/slop-cleanup-1.0.0.260`; `origin/main` = `2ca4fd7` (NEXUS 1.0.0.261, publicado). A branch local `main` estava desatualizada em relação à `origin/main`; nada foi feito nela.
- Branch: 15 commits desta frente, sem conflitos; árvore limpa antes e depois de cada etapa.
- Nenhum merge, tag, release, mudança em `manifest.json`/`system.json`/`CHANGELOG`.

## 2. Diagnóstico por módulo (medido)
Inventário: 125 módulos JS (~35,9 mil linhas), 163 arquivos de teste, 7 CSS.

| Medida | Resultado |
|---|---|
| Ciclos de import em `scripts/` | **0** |
| Identificadores não declarados em `scripts/**` (análise de escopo real) | **1 real** (corrigido, ver §4); 0 restantes |
| Módulos sem importador | 1 morto (`core/actor-property-resolver.js`, só usado por teste); 1 protótipo residual (`sheets/canvas-group-container-prototype.js` + `nexus-canvas-group-dom-prototype.css`, usado só por testes/`validate-package`) |
| Exports sem nenhum uso | 18 (quase todos constantes; baixo impacto) |
| Funções > 80 linhas | 116 de 4126; > 150 linhas: 56 |
| Maiores funções | `createLibraryApplicationClass` 2675; `_mountExplorer` 2312; `activateActorSheetListeners` 1337; `createLibraryCatalogExplorer` 1224; `activateCanvasInteractions` 916 |
| `!important` nos CSS (contagem por `grep`) | 2634 (1246 em `nexus-v1.0.0.css`, 692 universal-library, 300 design-system, 282 library-final-overrides, 112 floating-panels) |
| Testes que não importam código de `scripts/` | 49 de 163 (≈30%: contratos de texto/CSS) |

Por área (classificação):
- **Ficha (JS):** 3 defeitos altos corrigidos (Lote 6A). Funções monolíticas persistem (listeners 1337 linhas, canvas 916). Estado: *concluído, aguardando Foundry* para os defeitos; refatoração *não realizada* (risco alto sem validação no Foundry).
- **Canvas/colagem/histórico:** corrigido neste checkpoint (§4). 44 outros pontos usam `_captureHistory()` + gravação com o mesmo padrão e podem deixar passo de desfazer falso se a gravação falhar — *parcialmente concluído* (só a colagem foi tratada).
- **Menus/popovers:** consolidados no Lote anterior (tokens `--nexus-popup-*`, bloco canônico). *Concluído, aguardando Foundry.*
- **Tipografia/espaçamento da ficha e Biblioteca:** feitos em lotes anteriores (docs próprios). Cores, geometria por tema e composição da ficha: *não realizados* (exigem validação visual por tema).
- **Biblioteca (`library-application.js` 2800 linhas, `catalog-explorer.js` 2420):** apenas revisão estrutural de métricas; sem alterações neste checkpoint — *não realizado*.
- **Chat:** 1 defeito real corrigido (§4).
- **Design System/temas:** sem mudanças neste checkpoint.

## 3. Compatibilidade com Foundry (verificado na documentação oficial)
- A API V14 documenta `foundry.data.operators.ForcedReplacement`/`ForcedDeletion`, `reconstructOperator`, `OPERATOR_IDENTIFIER/VALUE`. **`_replace` e `_del` globais NÃO estão documentados** nesse módulo; as notas da 14.359 não os mencionam. O código usa `_replace(...)` ao gravar layouts (`_writeLayouts`), e a gravação funciona nos testes reais do dono, então o global existe na prática, mas é **API não documentada**. Nenhuma alteração feita (não dá para validar o substituto sem Foundry). Verificação objetiva a fazer no console do Foundry 14.360: `typeof _replace`, `typeof _del` e `_replace({}) instanceof foundry.data.operators.ForcedReplacement`.
- jQuery: as notas oficiais consultadas não confirmam nem negam sua remoção em V14; fontes não oficiais afirmam que foi removido. O código depende de jQuery em dezenas de pontos (`html.find`, `$(document).on`). **Pendente de confirmação no Foundry** (risco P9 do relatório de auditoria).
- O build alvo é 14.360; a versão estável mais recente listada é 14.371 (26/11/2026). Compatibilidade com builds posteriores não foi testada.

## 4. Problemas corrigidos neste checkpoint
1. **P1/P2/P3 (Lote 6A):** `previewValues` indefinido no hook `updateActor`; prévia descartada em `_refreshBoundComponentsSafely`; `translateGroupFrame` sem import (colar grupos).
2. **Colagem — Lote 6B/este:** (a) item "Colar" do menu agora habilita com clipboard só de grupos, como Ctrl+V; (b) falha de gravação não deixa mais passo de desfazer falso (`_captureHistory` devolve token; `_discardHistory` restaura pilhas de desfazer/refazer, inclusive o limite de 80); (c) o erro é registrado e comunicado por `ui.notifications.error`; (d) clipboard e seleção permanecem intactos, sem render.
3. **Chat:** `documentRef` nunca declarado em `nexus-chat-service.js`; atualizar uma referência da Biblioteca sem imagem caía no `catch` e mostrava "Referência indisponível" mesmo com o recurso resolvido. Agora usa `node.ownerDocument` (também correto em janelas destacadas).
4. **Portão permanente:** o teste de identificadores agora varre **todo `scripts/**`** (125 arquivos) e falha, em vez de pular, se o acorn embutido não estiver acessível (opt-out explícito `NEXUS_SKIP_IDENTIFIER_CHECK=1`). Arquivo renomeado para `tests/undeclared-identifiers.test.mjs`.

## 5. Testes criados/modificados (o que executam)
Classificação: [real] código de produção; [adaptador] mini-DOM/adaptador jQuery; [stub] substitui comportamento.
- `canvas-paste-flow` (14): colagem real em mini-DOM — componentes, grupos, aninhados, ids, posições, histórico, menu de contexto real, Ctrl+V em campo de texto, falha de gravação com descarte de histórico, menu com clipboard só de grupos. [real][adaptador]
- `actor-sheet-listeners-integration` (11): `activateActorSheetListeners` real com adaptador jQuery: prévia, gravação, rollback, falhas, re-render, fechamento. [real][adaptador]
- `actor-sheet-runtime` (13): `NexusActorSheet` real com stubs mínimos; inclui 3 testes dos métodos reais de histórico. [real][stub]
- `chat-library-reference-refresh` (3): refresh de referência no serviço de chat real. [real][adaptador]
- `undeclared-identifiers` (4): análise de escopo do código-fonte. [real]
- Mutação feita nos fluxos tocados (descarte de histórico, menu antigo, aviso ao usuário, restauração do refazer, `documentRef`): todas detectadas.

## 6. Resultados
- Suíte completa: **171/171** arquivos de teste.
- `validate-package`: exit 0 (executado no fim do Lote 6B; reexecutado ao final deste checkpoint, ver mensagem de entrega).
- Diff vs `origin/main`: 39 arquivos (+2430/−958): 11 de produção (`scripts/core/context-menu.js`, `scripts/core/nexus-chat-service.js`, `scripts/library/library-resizers.js`, `scripts/sheets/actor-sheet-v1.0.0.js`, `scripts/sheets/canvas-interactions.js`, 6 CSS), 22 de testes/helpers, 6 docs.

## 7. Pendências e decisões que dependem do dono
1. **Falha de gravação nos outros 44 pontos com `_captureHistory()`:** mesma correção exigiria token por operação em cada ponto (alteração ampla). Proposta pendente de autorização.
2. **Módulo morto e protótipo residual** (§2): remover exige remover/ajustar os testes que os cobrem; decisão do dono.
3. **Refatoração das funções monolíticas** (listeners da ficha, canvas, Biblioteca): não iniciada; só com homologação no Foundry disponível, em lotes pequenos.
4. **Fases 4–6 (Design System, cores, geometria por tema, composição da ficha, Biblioteca):** exigem verificação visual por tema; não realizadas.
5. **`_replace`/`_del` e jQuery:** confirmar no Foundry 14.360 (§3).
6. **Acessibilidade (foco, teclado, contraste, alvos):** não auditada neste checkpoint.
7. **Desempenho:** nada medido; nenhuma afirmação de ganho.

## 8. Homologação manual necessária (Foundry 14.360)
Recursos na ficha (digitar/confirmar/rollback, sem erro no console); fechar ficha com edição pendente; colar por Ctrl+V e menu (componentes, grupos, aninhados), desfazer/refazer; forçar falha de gravação (ficha sem permissão) e verificar aviso e histórico; atualização de referência da Biblioteca no chat (com e sem imagem); menus nos 5 temas; `typeof _replace`/jQuery.

## 9. Classificação final por área
| Área | Estado |
|---|---|
| Defeitos P1–P3, colagem, histórico da colagem, chat | Concluído, aguardando Foundry (validado automaticamente em simulação) |
| Portão de identificadores / testes de integração | Concluído e validado automaticamente |
| Menus/popovers, tipografia, espaçamento | Concluído em lotes anteriores, aguardando Foundry |
| Histórico nos demais 44 pontos | Parcialmente concluído |
| Arquitetura/monólitos, Design System, cores, temas, ficha (composição), Biblioteca, acessibilidade, desempenho | Não realizado (justificativas em §7) |

**O projeto NÃO está pronto para homologação final.**
