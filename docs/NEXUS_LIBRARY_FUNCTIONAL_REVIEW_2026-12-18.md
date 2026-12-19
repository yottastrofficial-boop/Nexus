# NEXUS — Revisão funcional da Biblioteca (2026-12-18)

Branch `ui/slop-cleanup-1.0.0.260`. Sem alteração de `main`, versão, manifestos, release ou PR. `nexus-library-final-overrides.css` intacto. **Nada aqui foi validado no Foundry 14.360; não há navegador, jsdom nem DOM de teste para o explorer neste ambiente.** "Funcional" abaixo significa: lido no código e coberto por teste de lógica, não observado em uso.

## 1. Inventário
**Janela e shell** — `scripts/library/library-application.js` (2897 linhas; `createLibraryApplicationClass` é um único fechamento de ~2750 linhas), `templates/library/library.hbs`, abas (`library-tab-manager.js`), navegação/histórico (`library-navigation-controller.js`, `library-breadcrumb-layout.js`), árvore (`explorer-tree-renderer.js`), backup (`library-backup-service.js`).
**Catálogo/Explorer** — `catalog-explorer.js` (2431 linhas; `createLibraryCatalogExplorer` é um fechamento de ~1200 linhas): grade/lista, cards, inspetor, seleção, favoritos/recentes, coleções, pastas, previews por tipo.
**Prévias** — `preview-renderer.js`, `theme-inspector.js`, `flow-graph-layout.js`, `logic-editors.js` (editor de lógica/fluxo).
**Serviços de dados (core, 25+ módulos `library-*`)** — store (`library-store`), preferências (`library-preferences`), provedores (`library-nexus-provider`, `library-foundry-provider`), registro de recursos e módulos, busca (`library-search-query`), importação/transferência Foundry, compartilhamento, composições, cache, mídia.
**Controles do template**: Novo (pasta, asset, importar pasta/compêndio, atalho, layout, componente, composição), busca com sintaxe `type:/source:/folder:/tag:/name:`, recortar/copiar/colar/renomear/excluir, atualizar, ordenação (12 critérios), grade/lista, histórico voltar/avançar/subir, breadcrumbs, abas.
**CSS**: v1 (legado), `nexus-universal-library.css`, `nexus-design-system.css`, `nexus-floating-panels.css`, `final-overrides` (fora de escopo).
**Documentos**: `LIBRARY_ARCHITECTURE.md`, `LIBRARY_EXPLORER_SPEC.md`, `LIBRARY_MODULE_CONTRACT.md`, `NEXUS_LIBRARY_PHASE_2_AUDIT_2026-12-17.md`, `FOUNDRY_VALIDATION_1.0.0.260.md` (cenário LIB-01..).

## 2. Verificações estáticas feitas (reprodutíveis)
- Dos 78 atributos `data-*` emitidos por template/renderizadores da Biblioteca, **77 têm consumidor** (seletor JS, `dataset` ou CSS). Os 7 valores de `data-library-new-action` e os 5 de `data-library-command` têm tratamento no JS. **Não há botão do template sem ação.**
- Inerte: `data-library-list-heading="Biblioteca"` (nenhum consumidor JS/CSS).
- `catch {}` vazios: 5 em `library-application.js`, 2 em `catalog-explorer.js`, 1 em `library-tab-manager.js`. Revisados: são detecção de recurso (`setPointerCapture`, `structuredClone`, fontes) e `JSON.parse` de payload de arrasto; **não escondem falha de persistência**.
- Persistência (favoritos, recentes, pasta, coleções) falha com aviso ao usuário em todos os fluxos lidos.
- Módulos `library-*` sem teste que os importe: `library-foundry-provider.js`, `library-resource-order.js`.
- **Nenhum teste monta o DOM do explorer** (`createLibraryCatalogExplorer`) nem o shell da janela: o comportamento de cliques, seleção, teclado e re-render só tem cobertura nas funções puras extraídas. É a maior lacuna de contrato.
- CSS da Biblioteca não tem regras específicas de Steam/Linux/Medieval (a identidade vem de tokens do Design System); estados no CSS universal: hover 72, `:focus-visible` 25, desabilitado 16, selecionado 15.

## 3. Achados
| # | Gravidade | Achado | Causa | Estado |
|---|---|---|---|---|
| F-1 | Média | Remover um favorito pelo **inspetor** não o tirava da lista na visão "Favoritos" (o botão do card re-renderizava; o do inspetor só atualizava ícones). | Três cópias da lógica de alternar favorito com comportamentos diferentes. | **Corrigido** |
| F-2 | Baixa | Limites de favoritos (500) e recentes (30) duplicados como literais no explorer, fora de `library-preferences`; `toggleLibraryFavorite`/`recordLibraryRecent` só eram usados por testes. | Lógica reimplementada na UI. | **Corrigido** (helpers únicos) |
| F-3 | Baixa | Texto incorreto: "Nenhuma conjunto criada." | Erro de concordância. | **Corrigido** ("Nenhum conjunto criado.") |
| F-4 | Baixa | Esqueleto de arrasto por ponteiro (move/finish/captura) copiado nos dois redimensionadores (colunas da lista e painéis), com `finish` podendo rodar mais de uma vez. | Duplicação. | **Corrigido** (`pointer-drag.js`, finalização idempotente) |
| F-5 | Baixa | `data-library-list-heading` sem consumidor. | Legado. | **Corrigido**: sem referências em scripts, estilos, testes, templates ou docs (busca no repositório inteiro); removido do template, com contrato em `library-ui-contract` |
| F-6 | Alta (manutenção) | Dois fechamentos gigantes (≈2750 e ≈1200 linhas) concentram estado, DOM e eventos; sem testes de DOM. Qualquer refatoração é arriscada sem homologação. | Crescimento incremental. | Parcial: harness de DOM criado (§7); a divisão ainda não é recomendada, ver §7.4 |
| F-7 | Média | Sem cobertura: `library-foundry-provider`, `library-resource-order`. | — | **Corrigido** (§7.3) |
| F-8 | Média | Biblioteca e Comportamento têm larguras distintas (1120px × 900px) e o teste antigo afirmava que eram iguais (já corrigido na auditoria de `!important`). Confirmar a intenção. | Decisão não documentada. | **Decisão registrada** (§8): mantidos 1120px e 900px; entra na homologação responsiva |

## 4. Correções implementadas
Grupo A (F-1..F-3): `toggleLibraryFavoriteKey` e `pushLibraryRecentKey` em `library-preferences.js` (puras, sem mutar); o explorer as usa nos três pontos; `toggleLibraryFavorite`/`recordLibraryRecent` passam a delegar a elas; remover favorito no inspetor em "Favoritos" re-renderiza a lista.
Grupo B (F-4): `scripts/library/pointer-drag.js` substitui os dois blocos duplicados em `library-application.js`.
**Testes**: `library-preferences.test.mjs` (+3), `library-catalog-explorer.test.mjs` (+1 contrato: sem limites duplicados, helper usado, refresh em Favoritos), novo `library-pointer-drag.test.mjs` (4 casos: captura, término único, cancelamento/perda de captura, falha de captura), `library-ui-contract.test.mjs` ajustado (o contrato agora aponta ao helper onde a captura vive; não foi removido). `node tests/run-all.mjs`: 155/155; `validate-package`: rc=0.
**Limitações**: o re-render de F-1 e a troca do arrasto (F-4) são comportamento de DOM **não exercitado**; precisam de verificação no Foundry.

## 5. Revisão visual integrada (Etapa 3)
**Não realizada**: depende de capturas no Foundry (tema padrão, Steam, Linux, Medieval) e navegador não está autorizado. Só há a verificação estática acima. Roteiro de captura: grade/lista, card selecionado/hover/foco/desabilitado, inspetor por tipo, composições, menu Novo, estados vazios, larguras mínima/padrão/máxima, em 4 temas.

## 6. Pendências e próximos passos
1. Homologar no Foundry: F-1 (Favoritos), arrasto de colunas e painéis, janela estreita.
2. Decidir F-8 e F-5.
3. Criar harness mínimo de DOM para o explorer (sem dependência de rede) **antes** de dividir `createLibraryCatalogExplorer`/`createLibraryApplicationClass`.
4. Testes para `library-foundry-provider` e `library-resource-order`.
5. Próxima interface: **Editor** — mapear painéis (`NexusPanelWindow`, inspetor, color-picker), o mesmo inventário estático, e usar o resultado de consolidação do `nexus-color-picker` da auditoria anterior.

## 7. Atualização — harness de DOM e conclusão da etapa (2026-12-19)

### 7.1 Harness (`tests/helpers/mini-dom.mjs`)
Não há jsdom/happy-dom nem rede. Foi escrito um DOM mínimo, testado por si (`mini-dom.test.mjs`, 6 casos), que executa o **código real** da Biblioteca: elementos, `classList`/`dataset`/atributos, seletores (classe, id, atributo com operadores, `:not`, `:is`, `:disabled`, combinadores), `closest`/`matches`, eventos com bubbling/`stopPropagation`/`once`/`AbortSignal`, `CustomEvent`, `replaceChildren`/fragmentos/`innerHTML` simples, foco e `setRect` para medidas. **Seletor ou pseudo-classe não suportados lançam erro** (não passam em silêncio). Falhas de asserção não imprimem a árvore (evita estouro de memória). Só se substituem dependências do Foundry: `ApplicationV2` e o registro de provedores/documentos. As preferências usam a normalização real.
**Limites**: sem layout/CSS, foco real, drag-and-drop nativo, `ResizeObserver` ou Handlebars do Foundry; não prova comportamento visual nem integração com o Foundry 14.360.

### 7.2 Cobertura nova (componentes reais)
- `library-explorer-dom.test.mjs` (12): cards na lista, estado vazio, vazio em Favoritos, falha do registro, favorito pelo card, remoção em Favoritos pelo card **e pelo inspetor (F-1)**, inspetor fora de Favoritos sem re-render, seleção/ctrl/Escape/aria/notificação, recentes sem duplicar, erro de `resolve`, `dispose` e re-render sem acumular listeners. Verificado por mutação: removendo a correção de F-1 o teste falha.
- `library-window-dom.test.mjs` (7): a **janela real** monta com o template; navegação para Favoritos; integração janela→explorer→preferências (remover favorito pelo inspetor); redimensionar painel e persistência entre renderizações; coluna da lista por ponteiro e teclado; fechar descarta o explorer e **todos** os listeners; re-renderizar limpa a renderização anterior.
- `library-resizers-dom.test.mjs` (9): colunas e painéis por ponteiro (captura, mínimo/máximo, só botão principal, fim por `pointerup`/`pointercancel`/`lostpointercapture`, nada após soltar) e teclado (passos 8/24 e 10/25, direção invertida do inspetor, limites), token histórico `--nexus-library-sidebar-width`. Mutação: remover o fim do arrasto ou o limite mínimo faz os testes falharem.
- `library-pointer-drag.test.mjs` (4), `library-resource-order.test.mjs` (6: 12 modos, acentos/numeração natural, desempate determinístico, dados incompletos), `library-foundry-provider.test.mjs` (8: bridge obrigatório, listagem/cursor, tipo desconhecido, kind, pasta sem ids, ids com falha/arma de Item, paginação com concorrência ≤ 50, ausência de `reference`, ações e gate de GM).

### 7.3 Problemas concretos encontrados pelos testes
1. **Listeners sem `AbortSignal`** em `library-application.js`: 5 (`nexus-library-folder-selected`, `-folder-context`, `-remove-shortcut`, `contextmenu` e `click` do container) continuavam registrados após fechar/re-renderizar. Corrigido amarrando-os a `uiController.signal` (comportamento igual; só o ciclo de vida muda). Impacto prático baixo (o DOM é descartado), mas era inconsistente com os demais.
2. **Redimensionadores presos a `_onMount`**: lógica de arrasto/teclado e largura vivia dentro do método gigante e só era testável montando a janela inteira. Extraída para `scripts/library/library-resizers.js` (`bindLibraryListColumnResizers`, `bindLibraryPanelResizers`, `normalizeLibraryPanelSizes`), preservando nomes de estado da janela (`_libraryListColumnWidths`, `_libraryPanelSizes`). Três contratos de texto que fixavam limites (200/180/360, 200/200/460) e o token histórico passaram a verificar **valores em execução** e a apontar o módulo novo; nenhuma asserção foi removida.
3. Contrato do recurso: o inspetor assume `resource.tags` como array (providers reais sempre normalizam). Um provedor externo que omitir `tags` quebra o inspetor (`.join`). Fica como risco para provedores novos; não alterei o comportamento.
4. **Sobre dividir os dois arquivos grandes**: o coração do acoplamento é que `_mountExplorer` (~2.500 linhas) mistura abas, navegação, menus, operações, backup e arrasto sobre o mesmo `root`. A única separação segura e provada necessária foi a dos redimensionadores. Próximos candidatos (a decidir com testes por área, não agora): menus de contexto, painel de backup, abas. Não foram divididos.

### 7.4 Arquivos alterados nesta etapa
`scripts/library/library-application.js` (usa os redimensionadores, 5 listeners com signal), **novo** `scripts/library/library-resizers.js`, `templates/library/library.hbs` (atributo inerte), testes: `library-ui-contract`, `library-layout-regression`, `library-cascade-and-menu-contract` (reapontados), **novos** `mini-dom`, `library-explorer-dom`, `library-window-dom`, `library-resizers-dom`, `library-resource-order`, `library-foundry-provider`, e `tests/helpers/{mini-dom,library-explorer-fixture,library-window-fixture}.mjs`.

### 7.5 Resultados
`node tests/run-all.mjs`: 161/161 arquivos. `node tests/validate-package.mjs`: rc=0. Sem mudança em `main`, versão, manifestos, `nexus-library-final-overrides.css` ou CSS.

## 7B. Segunda rodada — menus, pastas, abas, backup/importação (2026-12-19)

### Cobertura alcançada (código real; só ApplicationV2, registro, DialogV2, `ui.notifications` e o serviço de backup do Foundry são substituídos)
- **Menu de contexto universal** (`tests/context-menu-dom.test.mjs`, 10): posição/ARIA/foco, ação fecha e devolve o foco, desabilitados, erro vai para `onError`, Escape/clique fora/Tab cancelam e removem os listeners do documento, navegação por teclado, submenus, segundo menu substitui o primeiro, cleanup idempotente.
- **Janela real** (`tests/library-window-flows-dom.test.mjs`, 15): Nova pasta (raiz, subpasta herdando coleção, nome vazio/cancelado sem salvar, nome aparado), menu da pasta (Excluir com confirmar/cancelar e menu fechado, Renomear desabilitado em pasta padrão e funcional em pasta própria), menu removido ao fechar a janela, abas (nova, trocar restaurando o estado de cada aba, persistir após nova renderização, fechar, fechar a última fecha a janela), backup (importar código confirmar/cancelar/vazio, arquivo inválido, limite de 5 MB, serviço ausente, prévia, copiar, exportar).
- **Serviço de backup** (`tests/library-backup-integrity.test.mjs`, 5): entradas inválidas não alteram dados; reimportar o próprio backup não duplica nem sobrescreve; prévia não grava; plano inválido recusado; falha ao espelhar flags antigas vira aviso sem perder a importação.

### Problemas encontrados e corrigidos
- Importar código sem `DialogV2.input` retornava em silêncio → agora avisa o erro.
- Botão Exportar backup era o único do grupo sem `signal` da renderização → agora é removido no fechamento.
- Nenhum risco de perda de dados encontrado: a importação é aditiva (conflitos preservados), validada antes de gravar, e a confirmação só grava se a Biblioteca não mudou desde a prévia.

### Limites do harness
Sem layout/CSS reais, sem `dataTransfer`/arraste nativo, sem foco real do navegador, sem `<details>` nativo; `Blob`/download e `File` são simulados. O fluxo de exclusão de pasta com subpastas e referências em abas é coberto por testes puros (`library-tab-manager`), não pela janela.

### Riscos remanescentes / validação manual no Foundry 14.360
Menus de contexto de recursos, coleções e árvore (apenas o da pasta foi exercitado pela janela); arrastar abas e destacar janela; download real do `.json` e seletor de arquivo; colar/recortar pastas; exclusão de pasta com subpastas abertas em outras abas; posicionamento do menu perto das bordas.

### Resultados
`node tests/run-all.mjs`: 164/164 arquivos. `validate-package`: rc=0. `nexus-library-final-overrides.css` e manifestos sem diferença para `main`. Nada foi validado visualmente nem no Foundry.

## 7C. Revisão final de integração (2026-12-19)

### Fluxos pendentes — análise
| Fluxo | Como funciona | Riscos | Automatizado | Só no Foundry |
|---|---|---|---|---|
| Menus de recurso/coleção/árvore | `contextmenu` no contêiner → `showUniversalContextMenu`; ações chamam botões da barra de comandos (Excluir), `savePreferences` e o registry. Erros caem no `onError` padrão (aviso). Atalho de teclado (Menu/Shift+F10) redispara `contextmenu`. | Ação que delega a clique de botão depende do estado de habilitação do botão. | Menu da pasta pela janela real; menu universal em 10 testes; clipboard de recursos (lote inválido). | Posição nas bordas, foco real, menus de recurso/coleção com provedores reais. |
| Recortar/colar pastas | `_libraryClipboard` na instância; `pasteClipboardInto` usa `moveLibraryFolder`/`duplicateLibraryFolderTree` dentro de `savePreferences(fn)` (atômico). | **Corrigidos:** copiar para a própria subárvore dava erro enganoso; clipboard com pasta já excluída ficava travado; cópias de recursos eram criadas antes de validar o lote (órfãs). | 5 testes de janela + guarda pura. | Atalhos Ctrl+X/C/V com foco real. |
| Arrastar abas / destacar janela | `dragstart/over/drop` com `dataTransfer` customizado; `coordinator.detachTab/moveTab`; reorder/agrupar via `_tabManager`. | **Corrigido:** barra de abas movida para o cabeçalho nativo podia ser duplicada a cada nova renderização do app. | Reordenar/agrupar/fechar (tab-manager e janela); cabeçalho sem duplicata. | Arrastar de verdade, janela destacada do Foundry, mover entre janelas. Não simulado (DnD e janelas são nativos). |
| Excluir pasta com subpastas abertas em outra aba | Exclusão calcula descendentes dentro do `savePreferences`, limpa `_tabManager` (`clearFolderReferences`) e o estado ativo. | Sem defeito: nenhuma aba mantém referência removida; ativar a outra aba não mostra pasta inexistente. | Teste de janela com 2 abas. | Histórico voltar/avançar após exclusão. |
| Download do backup `.json` | `Blob` (application/json) + `URL.createObjectURL` + âncora `download` + `revokeObjectURL` após 1 s. | Âncora não anexada ao DOM (ok em Chromium/Electron). | Conteúdo, tipo e liberação da URL. | O arquivo realmente baixado, nome e diálogo do sistema. |

### Revisão crítica — resultado
Corrigidos (todos com teste de regressão que falha sem a correção): (1) cópia de pasta na própria hierarquia; (2) clipboard obsoleto com pasta excluída; (3) cópias órfãs quando um item do lote não aceita duplicar/atalho; (4) barra de abas duplicada no cabeçalho; (5) 11 `void render()` de filtros/busca podiam gerar rejeição sem tratamento → `renderSafely` avisa o usuário.
Sem achado: listeners globais (nenhum `document/window.addEventListener` fora do `signal`; timers limpos no `close`), persistência por `savePreferences(fn)`, importação de backup aditiva e validada, erros de menu não silenciosos.
Observações, sem alteração: o "Adicionar aos favoritos" do menu de recursos mantém regra própria de lote (alternar todos) e literal 500 igual a `MAX_FAVORITES`; o rótulo não muda para "Remover". `library-application.js` (~2800 linhas) e `catalog-explorer.js` seguem grandes; divisão só quando houver necessidade concreta.

### Arquivos alterados nesta etapa
`scripts/core/library-preferences.js`, `scripts/library/library-application.js`, `tests/helpers/library-window-fixture.mjs` (gancho `beforeRender`), `tests/library-window-flows-dom.test.mjs` (23 testes).

### Resultados
Suíte 164/164; `validate-package` rc=0; `nexus-library-final-overrides.css` e manifestos sem diferença para `main`.

### Roteiro de homologação manual (NÃO realizado — requer Foundry 14.360)
Repetir em cada tema: **Padrão, Steam, Linux, Medieval**; estados: normal, hover, foco (teclado), selecionado, desabilitado.
1. **Janela/ciclo de vida:** abrir, fechar, reabrir (abas e filtros restaurados), abrir duas vezes (uma instância), redimensionar do mínimo ao maior, painéis 1120 px/900 px em tela estreita, sem barra de abas duplicada após a ficha reabrir a Biblioteca.
2. **Navegação/persistência:** pastas, coleções, Favoritos/Recentes, voltar/avançar, recarregar a página e conferir preferências.
3. **Menus:** botão direito e tecla Menu/Shift+F10 em pasta, recurso (um e vários), coleção e árvore; Escape, clique fora, Tab; menu perto das bordas; ações Abrir/Copiar caminho/Enviar/Excluir/Propriedades.
4. **Pastas:** criar, subpasta, renomear, recortar/copiar/colar (inclusive dentro de si mesma e após excluir a origem), excluir com subpastas abertas em outra aba, restaurar padrão.
5. **Abas:** nova, trocar, fechar, fechar a última, reordenar, agrupar/desagrupar, arrastar para fora (janela destacada) e de volta, mover entre janelas.
6. **Backup:** exportar (arquivo `.json` baixado e abre), copiar código, importar arquivo e código válidos, inválidos, >5 MB, cancelar a confirmação, importar o mesmo backup duas vezes (sem duplicar).
7. **Redimensionadores:** colunas da lista e painéis, com mouse e persistência.
Registrar evidência (captura/vídeo) por tema antes de marcar como validado.

### Estado da revisão funcional automatizada
Critérios atendidos: fluxos críticos cobertos, riscos identificados, problemas corrigidos ou documentados, suíte e `validate-package` aprovados, limites do harness e pendências de homologação explícitos. Biblioteca **revisada no nível automatizado**; **não homologada** no Foundry.

## 8. Decisão de layout (autorizada pelo dono)
Mantidos, sem padronizar: painel da **Biblioteca 1120px** (`min(1120px, calc(100vw - 24px))`) e painel de **Comportamento 900px** (`floating-panels`). A janela `ApplicationV2` da Biblioteca declara posição inicial 900×600 em `DEFAULT_OPTIONS`; a relação entre essas larguras deve ser conferida na homologação. **Entra na homologação responsiva**: comparar as duas larguras em janela estreita (< 1144px), padrão e larga, nos 4 temas.

## 9. Pendências (a Biblioteca NÃO está concluída)
- **Homologação no Foundry 14.360** (Padrão, Steam, Linux, Medieval; normal/hover/foco/selecionado/desabilitado; responsividade): pendente.
- **Verificação de comportamento real no Foundry**: pendente (favoritos pelo inspetor, arrastes, drag-and-drop de recursos/abas, menus de contexto, importação/exportação, backup).
- Sem teste de DOM ainda para: drag-and-drop (usa `dataTransfer` nativo) e menus de recurso/coleção/árvore (ver §7B).
- Eventual normalização de `tags` no contrato do inspetor.
- Próxima interface (Editor) **não** iniciada, conforme instrução.
