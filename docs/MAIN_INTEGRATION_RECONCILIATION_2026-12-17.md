# Reconciliação da integração principal — 17/12/2026

## Objetivo e regra de integração

Este inventário registra as PRs abertas no repositório no momento da revisão e distingue:
- mudanças que já possuem equivalente no código atual;
- mudanças candidatas a integração seletiva;
- propostas incompatíveis, obsoletas ou dependentes de migração;
- alterações que só podem entrar depois de rebase, testes e validação específica.

**Não se deve mesclar todas as PRs em lote.** Uma PR aberta ou um commit exclusivo não prova que o conteúdo ainda é correto para a arquitetura atual. A integração deve preservar os contratos públicos `game.nexus.*`, os dados persistidos e a compatibilidade Foundry 14.

## Base observada

- `main` inicial do inventário, antes da integração da PR #308: `1c90764ef7ece55dfb33cbc827d52a514cd3c1a4`.
- Candidata visual: PR #308, branch `ui/visual-quality-audit-2026-12-17`.
- HEAD da candidata após sincronizar o manifesto: `a7254669fe39c2756b2b29c4700b51c2b8169e79`.
- A comparação da candidata com `main` mostra 376 commits no histórico e delta líquido de 60 arquivos; a contagem de commits não deve ser confundida com 375 mudanças independentes a reaplicar.
- Versão estável mantida: `1.0.0.259`. Nenhuma tag ou release deve ser criada/reutilizada nesta reconciliação.

## Inventário das PRs abertas

| PR | Alteração / dependência | Estado da revisão | Decisão de integração |
|---|---|---|---|
| #308 | Consolidação visual, Biblioteca fase 2, testes de contrato, CI e documentação; 375 commits no histórico, delta líquido de 59 arquivos. | Integrada à main em 17/12/2026 por squash commit `3ebe09fe29598dced710475665e150760de69ea6`. CI pós-merge: Validate package e Package and regression validation aprovados; job de release ignorado. A homologação manual Foundry 14.360 não foi executada. | Candidata principal para atualizar a linha de código. O manifesto deve espelhar exatamente os arquivos declarados em `system.json`. Merge não equivale a release nem a homologação visual. |
| #215 | Cache assíncrono de metadados e validação de tipos de cards; depende de #214 e #213; 4 commits / 4 arquivos. | `library-module-registry.js` é idêntico ao da branch. A `main` usa `library-resource-cache.js` e uma implementação mais nova de `library-nexus-provider.js` (inclui ordenação e cache compartilhado); a implementação antiga da PR não deve substituir a atual. | Considerar a PR supersedida pela arquitetura atual. Não mesclar a cadeia antiga; só reabrir a análise se um teste provar que falta algum contrato de concorrência/invalidação. |
| #214 | Extração do controlador de navegação do Explorer; depende de #213; 8 commits / 4 arquivos. | `scripts/library/library-navigation-controller.js` já existe em `main`. | Funcionalidade-base já representada. Não reaplicar a extração; comparar apenas eventuais correções residuais. |
| #213 | Separação dos provedores NEXUS e Foundry; 8 commits / 6 arquivos. | `library-foundry-provider.js`, `library-nexus-provider.js`, `library-resource-utils.js` e registro correspondente já existem em `main`. | Arquitetura-base já representada. Não mesclar a branch antiga; verificar apenas deltas pontuais após #308. |
| #212 | Testes de ciclo de vida da Biblioteca; 2 commits / 2 arquivos. | Testes relacionados já existem na suíte atual, mas a equivalência de cada cenário deve ser verificada antes de encerrar a PR. | Não mesclar automaticamente. Portar somente cenários de regressão ainda ausentes. |
| #211 | Geometria, persistência e integridade de grupos; depende de #210 e usa uma estratégia de limites diferente da #210. | GitHub reporta conflito; `surfaceInsets` diverge de `manualBounds` e das decisões atuais. | Bloquear merge direto. Extrair apenas bugs reproduzidos no modelo atual; não combinar dois modelos de redimensionamento. |
| #209 | Reconstrução seletiva da ficha a partir da 1.0.0.185; 67 commits / 55 arquivos. | Parte do ciclo de vida e do Read Model já existe; a fachada de propriedades é somente leitura por decisão de arquitetura. A PR inclui alterações extensas de ficha, Canvas e dados. | Não mesclar a reconstrução inteira. Comparar por subsistema e portar correções comprovadas sem introduzir API de escrita incompatível ou regressão de persistência. |
| #193 | Remoção de menus legados da ficha e arquitetura Inspector; 122 commits / 65 arquivos. | Sobrepõe a arquitetura de menus/painéis preservada no produto atual. | Não integrar a remoção ampla. Só reavaliar correções isoladas que não removam fluxos deliberados. |
| #190 | Redimensionamento manual de molduras de grupos e estabilidade de ponteiro; 29 commits / 24 arquivos. | A proposta de moldura manual conflita com a decisão atual de produto e com o modelo de composição. | Não mesclar. Reaproveitar apenas correções de ponteiro que sejam independentes e demonstráveis. |
| #187 | Remoção de menus incorporados e migração para ferramentas flutuantes; 64 commits / 31 arquivos. | Sobreposição direta com a arquitetura de menus/painéis que foi mantida. | Não integrar a remoção estrutural. Revisar apenas correções independentes. |
| #185 | Consolidação de ownership de renderização de grupos; 13 commits / 12 arquivos. | Branch antiga, baseada em estado anterior; sobrepõe mudanças posteriores de Canvas. | Não mesclar diretamente. Revalidar o ownership atual e portar somente falhas ainda existentes. |
| #156 | Motor seguro de expressões e base de mensagens de recursos no chat; 27 commits / 9 arquivos. | Motor de expressões e adaptador de áudio já estão no código atual; há possíveis diferenças residuais de bootstrap, chat, CSS e testes. | Não mesclar a PR inteira. Fazer comparação residual e integrar separadamente apenas o que estiver ausente e compatível. |
| #155 | Refinamentos de breadcrumbs, árvore e drop na ficha; 30 commits / 6 arquivos. | Sobreposição com o Explorer atual e com a revisão da Biblioteca da PR #308. | Reconciliar após #308; portar somente comportamentos ausentes, com testes de navegação e drag-and-drop. |
| #144 | Transferência tipada de Actors, Items e cards universais; 49 commits / 24 arquivos. | Família de cards usa schema anterior ao schema 4 atual. | Adiar. Reprojetar sobre schema 4 e planejar migração aditiva 4→5, backup e parser retrocompatível antes de integrar. |
| #143 | Importação de cenas pela sidebar; depende de #142; 9 commits / 5 arquivos. | Dependência e contratos de transferência ainda não reconciliados com o código atual. | Adiar com #142; revisar depois da migração de cards e da estabilização da Biblioteca. |
| #142 | Cards universais e transferência de documentos Foundry; 23 commits / 11 arquivos. | Usa a família de schema anterior e sobrepõe a Biblioteca atual. | Adiar; não mesclar até haver schema 4→5, migração, backup e testes de round-trip. |
| #141 | Cards extensíveis para módulos e transferência para ficha; 28 commits / 14 arquivos. | Parte do ecossistema de cards; sobreposição com #137–#144 e incompatibilidade de schema. | Adiar; consolidar como uma única proposta arquitetural, não integrar em paralelo. |
| #140 | Provedores modulares e drag-and-drop de grupos; 19 commits / 12 arquivos. | Sobreposição com providers já existentes e com o ecossistema de cards. | Reconciliar depois da revisão do schema; não mesclar a branch antiga. |
| #139 | Módulos extensíveis, cards tipados e drag-and-drop; 37 commits / 14 arquivos. | Mesmo conjunto funcional de #137–#144; sobreposição entre PRs. | Adiar e consolidar em uma única implementação compatível com schema 4. |
| #137 | Fundação de transferência modular de cards; 46 commits / 20 arquivos. | Base de #137–#144, mas schema e contratos não correspondem ao estado atual. | Adiar até especificação consolidada e migração aditiva. |
| #124 | Estabilização 1.0.0.143 e pesquisa estruturada da Biblioteca; 21 commits / 14 arquivos. | Base muito antiga; os módulos centrais de busca e Explorer evoluíram desde então. | Não mesclar diretamente. Comparar apenas requisitos de busca ainda não atendidos e adicionar testes direcionados se houver lacuna. |

## Manifestos

A revisão encontrou uma inconsistência real na candidata #308: `system.json` declarava `styles/nexus-actor-sheet-quality.css`, mas `manifest.json` não. O manifesto foi sincronizado na branch candidata antes do merge. Após a integração, `manifest.json` e `system.json` em `main` têm o mesmo blob SHA (`2a5885ca861d72eb942a094e9b858d5f68b5675f`), mantêm a versão estável `1.0.0.259` e apontam para o download/tag existentes. CI pós-merge validou manifesto, templates, estilos, regressões e ZIP.

Na linha principal, `manifest.json` e `system.json` estavam idênticos antes da integração. Não se deve incrementar a versão apenas para sincronizar arquivos nem apontar o download para um artefato que ainda não foi publicado.

## Gate de integração e release

1. CI após a sincronização dos manifestos: concluído com sucesso na PR e novamente após o merge em `main`.
2. Caminhos declarados em `styles`, `esmodules` e `languages`: validados pelo job `Validate package`.
3. Testes automatizados e ZIP: validados pelo job `Package and regression validation` e pelo build do pacote.
4. Fazer homologação funcional/visual em Foundry VTT 14.360; CI não substitui essa etapa.
5. Integrar os deltas residuais em commits/PRs pequenos por subsistema, sempre baseados no HEAD atualizado.
6. Só depois da homologação e aprovação preparar uma nova versão e uma nova tag; nunca reutilizar `v1.0.0.259`.

## Limites conhecidos

Este inventário decide o destino de integração de cada PR aberta, mas não declara todas as diferenças residuais como corrigidas. PRs classificadas como “reconciliar” ou “adiar” exigem comparação de conteúdo e testes específicos antes de qualquer port. Branches antigas não devem ser apagadas nem PRs encerradas automaticamente.


## Branches sem PR e commits fora da linha principal

A listagem do GitHub retornou **343 branches**. Isso inclui branches históricas, branches de release, tentativas de recuperação, duplicatas de trabalho e branches que já estão atrás da linha principal. Não é seguro tratar cada ponta de branch como código pendente válido.

Foi feita uma comparação adicional de 12 branches recentes ou relacionadas aos subsistemas revisados, usando a `main` pós-merge como base:

| Branch | Diferença reportada | Avaliação |
|---|---:|---|
| `docs/editor-panels-plan-2026-12-17` | 6 commits à frente / 2 atrás; 7 arquivos | Divergente e sobreposta ao rebuild de painéis integrado em #308, mas os blobs não são idênticos. Não mesclar; revisar o delta de tokens/estilos e os testes antes de qualquer port. |
| `fix/library-and-menu-layouts-2026-12-16` | 13 à frente / 81 atrás; 10 arquivos | Branch antiga com manifesto, documentação e CSS divergentes. Não mesclar; comparar apenas correções de layout ainda reproduzíveis. |
| `fix/library-app-frozen-options-and-menu-interactions-2026-12-16` | 17 à frente / 77 atrás; 12 arquivos | Sobrepõe aplicação da Biblioteca e janelas; um teste de aplicação já é idêntico ao da main, mas os arquivos de produção divergem. Não mesclar integralmente. |
| `fix/library-cascade-menus-and-panel-layout-2026-12-16` | 0 à frente / 18 atrás | Sem commits exclusivos em relação à main; não há delta a integrar. |
| `fix/library-restoration-and-applicationv2-2026-12-16` | 13 à frente / 79 atrás; 11 arquivos | Variante antiga da aplicação/janelas. Não mesclar; revalidar somente comportamentos ainda ausentes. |
| `fix/library-restore-200px-columns-and-panel-v2-2026-12-16` | 21 à frente / 75 atrás; 12 arquivos | Variante divergente com mudanças em colunas, painéis e aplicação. Não mesclar diretamente. |
| `feat/unified-floating-menu-shell-2026-12-14` | 0 à frente / 453 atrás | Sem commits exclusivos; já está inteiramente atrás da main. |
| `feat/canvas-hierarchical-layers-ux-2026-12-13` | 44 à frente / 511 atrás; 14 arquivos | Grande divergência em Canvas, ficha e hierarquia. Não mesclar; revisar os contratos atuais e portar somente bugs ainda existentes. |
| `fix/canvas-component-reference-integrity-2026-12-14` | 5 à frente / 504 atrás; 3 arquivos | Delta pequeno, mas em código de Canvas que mudou bastante. Requer comparação funcional e teste focado antes de portar. |
| `fix/canvas-connected-corners-and-selection-2026-12-14` | 0 à frente / 471 atrás | Sem commits exclusivos em relação à main. |
| `fix/canvas-contact-edge-segments-2026-12-15` | 24 à frente / 436 atrás; 12 arquivos | Branch antiga e divergente; alterações de geometria/contato não podem ser transplantadas sem reproduzir cenários no Canvas atual. |
| `fix/canvas-create-group-click-2026-12-13` | 2 à frente / 581 atrás; 2 arquivos | Delta pequeno em listener/teste, mas a base é muito antiga; verificar se o comportamento já foi corrigido por commits posteriores antes de portar. |

A comparação `ahead/behind` é histórica e não substitui comparação semântica de conteúdo quando as bases divergiram. Em particular, uma branch “à frente” pode conter commits antigos cuja mudança líquida já foi substituída por outra implementação.

**Resultado:** nenhuma dessas branches foi mesclada automaticamente. As branches sem commits exclusivos foram classificadas como sem delta; as divergentes permanecem preservadas para revisão seletiva. O inventário de 343 branches não significa que 343 mudanças devam entrar no produto.

## Estado após a atualização

- PR #308: merged em `main` por squash, commit `3ebe09fe29598dced710475665e150760de69ea6`.
- Atualização documental posterior: commit `ac1ad27625013878d505dad1529509c8f595c6c5`.
- `manifest.json` e `system.json`: idênticos na main.
- Versão/URL de distribuição: permanecem em `1.0.0.259`.
- CI pós-merge: ambos os workflows concluídos com sucesso; publicação ignorada.
- Homologação manual no Foundry VTT 14.360: ainda pendente.


## Reconciliação seletiva posterior — chat, Biblioteca e Canvas

Após a integração da PR #308, as PRs antigas foram comparadas novamente contra a main atualizada. O objetivo foi identificar deltas comportamentais ainda ausentes, não recuperar branches antigas como unidades de integração.

### PR #156 — chat e referências

- Branch: feat/chat-references-expression-foundation; HEAD avaliado: efb0e0b6b2baa415845f1690e2713d7d23b24cb4.
- A branch está 5 commits à frente e 1.317 atrás da main no histórico; seu delta líquido restante alcança apenas quatro arquivos.
- A implementação atual da main já contém evolução posterior no serviço de chat: sendText com escape de conteúdo, normalização/validação de referências da Biblioteca, payload de referência com dados-semente, resolução e atualização explícita da referência. O bootstrap atual também possui o composer separado.
- A branch antiga não contém essas evoluções e não deve substituir o serviço atual.
- **Decisão:** não mesclar a PR #156 nem copiar seu serviço. A fundação de expressões, áudio e chat já foi evoluída na main; qualquer requisito residual deve ser formulado como comportamento ausente e testado separadamente.

### PR #155 — Explorer e transferência para o Canvas

- Branch: fix/library-refinements-import-preview; HEAD avaliado: 6d00a0ed0ed2d93a1e02c667ee95dac4c9675ef7.
- A branch está 30 commits à frente e 1.339 atrás da main; seus arquivos de aplicação e listeners pertencem a uma organização anterior.
- A Biblioteca atual extraiu a navegação para library-navigation-controller.js; portanto, a implementação de breadcrumbs da branch, ainda acoplada ao antigo library-application.js, não pode ser reaplicada integralmente.
- O parser de importação da Biblioteca atual já reconhece o MIME nativo application/x-foundry-document; o listener do Canvas ainda tem diferenças de reconhecimento de payload e de apresentação da prévia.
- A branch acrescenta CSS extenso e várias regras visuais de baixa granularidade, incluindo tamanhos tipográficos e overrides que não devem ser transplantados sem revisão contra o tema padrão do Foundry.
- **Decisão:** não mesclar a PR #155. Manter como candidatos separados: breadcrumbs adaptativos implementados no controlador atual e prévia de drop do Canvas com dimensões/conteúdo do recurso. Antes de portar, cada candidato precisa de implementação compatível com a arquitetura atual, testes e revisão visual; nenhuma alteração desta PR foi integrada nesta etapa.

### PR #209 — reconstrução seletiva da ficha

- Branch: recovery/185-selective-sheet-remaster; HEAD avaliado: 3ed809fdaeba961039e402aef83170963bf51be9.
- A branch está 67 commits à frente e 1.176 atrás da main, com 55 arquivos no delta.
- A main já possui implementações posteriores de propriedades — provider, read model e resolver — mas a branch propõe outro serviço de propriedades com escrita direta em Actor e flags. Isso não é compatível para integração em bloco com a separação atual entre leitura/runtime e serviço de escrita.
- A branch também altera profundamente ficha e Canvas. A main já contém outras versões dos ciclos de vida de ponteiro, seleção, grupos e painéis; os arquivos antigos não podem substituir essas versões.
- **Decisão:** não mesclar a PR #209 integralmente. Foi isolado um defeito reproduzível na composição de grupos automáticos aninhados: ao reposicionar um grupo filho, os layoutOrigin de seus descendentes não acompanhavam o deslocamento, permitindo snapback posterior.
- A correção foi implementada diretamente sobre a arquitetura atual em PR #309, sem importar a reconstrução da ficha.

### PR #309 — correção integrada

- PR: https://github.com/yottastrofficial-boop/Nexus/pull/309
- Alteração: ao deslocar um grupo aninhado no layout automático do pai, deslocar também os layoutOrigin do grupo e de todos os seus descendentes.
- Teste de regressão: tests/group-composition-nested-origin.test.mjs, cobrindo a desativação posterior do layout do pai sem retorno dos componentes às coordenadas antigas.
- Merge por squash: 7886f2e5ea5edae37822cc1eff00e735428db64c.
- CI pré-merge: Validate NEXUS e Validate and Release concluídos com sucesso; pacote Foundry construído; publicação ignorada.
- CI pós-merge: ambos os workflows concluídos com sucesso; publicação ignorada.
- Nenhum schema, flag persistido, contrato público ou versão de distribuição foi alterado.

## Estado consolidado após PR #309

- HEAD de main após a integração: 7886f2e5ea5edae37822cc1eff00e735428db64c.
- PRs #156 e #155 permanecem sem merge; a PR #209 permanece sem merge. Nenhuma foi encerrada automaticamente.
- A correção de origem dos grupos aninhados foi integrada de forma isolada e coberta por teste.
- manifest.json e system.json continuam idênticos; versão estável permanece 1.0.0.259.
- Não houve nova tag, release ou publicação.
- Homologação manual no Foundry VTT 14.360 continua pendente.


## Auditoria adicional de branches órfãs — Canvas, painéis e Biblioteca

Estas comparações foram feitas depois da integração da PR #309. As contagens ahead/behind são históricas; blobs idênticos e contratos atuais foram usados para decidir se existia algo a portar.

### fix/canvas-component-reference-integrity-2026-12-14

- Comparação: 5 commits à frente / 507 atrás.
- scripts/core/canvas-structure.js tem o mesmo blob SHA na branch e na main: 0b01d1b07aa654ddcd3fa6f9f1d398e63de64321. Não há mudança de produção a recuperar nesse arquivo.
- A versão de actor-sheet-v1.0.0.js da branch mantém resolução de propriedades embutida na ficha e não contém a composição atual por actor-property-runtime e actor-property-write-service.
- O validate-package.mjs da branch também está vinculado à arquitetura antiga.
- **Decisão:** não portar a branch. O código central de estrutura do Canvas já é idêntico; o restante é uma implementação anterior da ficha.

### fix/canvas-contact-edge-segments-2026-12-15

- Comparação: 24 commits à frente / 439 atrás.
- scripts/sheets/canvas-connected-corners.js tem o mesmo blob SHA na branch e na main: 520598960fe797e37e97fb0824647d3fe3fb02a3.
- O algoritmo de segmentos de contato já está na main; o delta restante da branch concentra-se em documentação, manifesto e testes antigos.
- **Decisão:** não portar código de geometria. A branch está funcionalmente supersedida para o algoritmo principal de contato.

### docs/editor-panels-plan-2026-12-17

- Comparação: 6 commits à frente / 5 atrás.
- A branch reorganiza CSS e remove parte do legado, mas a versão atual da main já separa os estilos de painéis flutuantes e mantém testes que verificam a propriedade e a quantidade das regras compartilhadas.
- O CSS da branch reintroduz regras concorrentes e estilos antigos de baixa granularidade; também contém tipografia excessivamente reduzida e tratamentos visuais que não correspondem ao padrão nativo do Foundry.
- O teste editor-panels-tokens.test.mjs da main é mais completo e inclui a camada nexus-floating-panels.css; não há assertions exclusivas da branch que justifiquem recuperar o teste antigo.
- **Decisão:** não portar CSS nem testes da branch. Usar a main como fonte canônica e revisar problemas visuais reais diretamente nos componentes proprietários.

### fix/library-app-frozen-options-and-menu-interactions-2026-12-16

- Comparação: 17 commits à frente / 80 atrás.
- tests/library-application.test.mjs tem o mesmo blob SHA na branch e na main: c5f6d691bef537e3951ca79cf7cee85227dd5bef.
- A branch de panel-window.js volta a usar mergeObject com janela redimensionável; a main atual reconstrói opções mutáveis e mantém os painéis não redimensionáveis devido ao comportamento de opções congeladas observado no Foundry V14. Reintroduzir a versão antiga reabriria o risco que a main já evita.
- A branch também contém lógica de filtro por tag sem controles correspondentes no template atual; esse trecho não constitui uma funcionalidade integrada.
- **Decisão:** não mesclar nem portar o arquivo antigo. A main possui contrato mais seguro para ApplicationV2 e o teste de aplicação já está idêntico.

**Resultado desta rodada:** quatro branches órfãs foram examinadas em nível de arquivo/contrato. Nenhuma exigiu integração. Não foram apagadas branches nem encerradas PRs.


## PR #310 — breadcrumbs adaptativos e prévia de drop do Canvas

- PR: https://github.com/yottastrofficial-boop/Nexus/pull/310
- Base: main em 87c1c3b0a1cb6d0d508e8923b5b965875497be07.
- Merge por squash: 74454967eab1f21a133e8bb602523956053b91d8.
- Biblioteca: preserva o primeiro e o último nível do caminho, substitui ancestrais intermediários por elipse quando a largura não comporta o caminho completo e mantém os ancestrais mais próximos que couberem. A elipse navega para o nível intermediário oculto mais próximo.
- Ciclo de vida: ResizeObserver acompanha mudanças de largura; o controlador é descartado ao ser substituído e ao fechar a aplicação.
- Canvas: a prévia usa dimensões declaradas no recurso ou dimensões canônicas do tipo, centraliza no cursor, respeita os limites visíveis e mantém o mesmo centro na posição final de inserção.
- Dragover: como DataTransfer pode proteger o conteúdo durante a movimentação, o Explorer mantém metadados transitórios em memória compartilhada e os limpa no dragend. O payload transferido/persistido não foi alterado.
- Imagens: thumbnails só são usadas em fontes permitidas; falhas de carregamento removem a imagem sem quebrar a prévia.
- Testes adicionados: library-breadcrumb-layout.test.mjs, library-drop-preview.test.mjs e library-navigation-visual-contract.test.mjs.
- CI pré-merge no HEAD d038ed05e2a6f191a5fd87e5fccdad67ae74f443: sintaxe 125/125; suíte 151/151 arquivos de teste; pacote Foundry construído e validado; publicação ignorada.
- CI pós-merge no commit 74454967eab1f21a133e8bb602523956053b91d8: Validate NEXUS e Validate and Release concluídos com sucesso; pacote Foundry construído/validado; job de publicação ignorado.
- Nenhum schema, dado persistido ou contrato público foi alterado. Versão estável permanece 1.0.0.259; sem tag, release ou publicação.
- Homologação visual/funcional no Foundry VTT 14.360 continua pendente.


- Atualização documental final após a confirmação do CI pós-merge: `643f7a7884457910541bf2cfe52b62a02baf8e67` (o HEAD de `main` é posterior a esse commit se houver novas alterações subsequentes).
