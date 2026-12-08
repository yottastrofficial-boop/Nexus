## Revisão 1.0.0.210 — validação do Canvas

A revisão integra correções de isolamento das interações, encerramento de gestos, superfície compartilhada dos grupos e preservação de vínculos em operações de cópia.

- O modo de uso e o modo de edição mantêm seus listeners isolados.
- Gestos interrompidos durante reconstrução ou encerramento da ficha restauram geometria, seleção e histórico temporários.
- Os grupos mantêm uma superfície visual compartilhada; a seleção de membros relacionados não reintroduz fundos ou bordas individuais.
- A cópia e duplicação de composições completas preservam vínculos internos com IDs remapeados.
- Os contratos automatizados cobrem também undo/redo, molduras manuais, `layoutOrigin` e reordenação de camadas.
- A CI verifica 122/122 arquivos de teste e 110/110 scripts. A validação visual/funcional no Foundry VTT 14.360 ainda depende de teste manual.

## Revisão 1.0.0.209 — estabilização dos grupos do Canvas

A revisão corrige problemas na persistência e interação de grupos e subgrupos sem alterar o modelo de dados salvo.

- A gravação do Canvas passa a usar o mapa canônico de molduras: molduras manuais não são substituídas pelos limites dos componentes; grupos superiores automáticos continuam incluindo subgrupos manuais visíveis.
- Grupos superiores não podem mover nem redimensionar descendentes bloqueados, inclusive por teclado.
- A seleção de grupo completo preserva a superfície compartilhada e remove divisórias individuais entre seus componentes.
- Cliques que não iniciam gestos limpam o estado temporário de interação; cliques secundários não iniciam arrastes.
- CI aprovada (118/118 testes e 110/110 scripts), pacote `nexus.zip` publicado e manifestos sincronizados. A validação funcional real permanece necessária no Foundry VTT 14.360.

## Revisão 1.0.0.208 — recuperação do Canvas e dos painéis

A revisão recupera a ficha a partir do checkpoint funcional 1.0.0.192 e reconecta os painéis de edição à arquitetura atual.

- Reintegra janelas ApplicationV2 independentes, Inspector, árvore de camadas, seletor de propriedades e painel Comportamento.
- Reaproveita melhorias recentes de grupos e subgrupos quando compatíveis com a ficha recuperada: hierarquia, molduras aninhadas, redimensionamento, bloqueios, seleção e persistência.
- Os testes automatizados de CI cobrem contratos e regressões; os sete cenários Playwright ainda dependem de execução em Foundry VTT 14.360 real.
- A versão 1.0.0.208 não deve ser confundida com validação funcional manual; o último checkpoint funcional confirmado continua sendo 1.0.0.192.

## Revisão 1.0.0.207 — grupos e subgrupos do Canvas

A revisão adapta a geometria e as interações dos grupos hierárquicos à arquitetura atual da ficha.

- A moldura automática do grupo superior considera molduras manuais visíveis dos subgrupos.
- Composição de layouts, renderização, alinhamento, movimento e redimensionamento usam a mesma resolução de molduras.
- Mover um grupo superior mantém sincronizadas as molduras manuais dos subgrupos e os componentes descendentes.
- Componentes bloqueados não são movidos indiretamente por seleção múltipla; a regra vale para mouse e teclado.
- O destaque de seleção preserva as propriedades visuais individuais dos componentes.
- CI da PR #205: 109/109 arquivos de teste aprovados. Validação visual/funcional manual no Foundry VTT 14.360: pendente.
- Último checkpoint funcional confirmado: 1.0.0.192.


## Revisão 1.0.0.204 — correção das interações do Canvas

A revisão corrige a fronteira entre a ficha e os controles que são renderizados fora de sua raiz DOM.

- A seleção permanece disponível ao clicar nos controles flutuantes de Agrupar/Desagrupar da própria ficha.
- O menu contextual do Canvas identifica a ficha proprietária; suas ações não perdem os componentes selecionados antes de executar.
- Controles de outras fichas e cliques externos continuam sendo tratados como externos.
- O listener de atualização dos contatos conectados observa o evento de seleção correto na raiz da ficha.
- Testes dedicados cobrem identidade da ficha, controles flutuantes, menu contextual, isolamento entre fichas e preservação da seleção.
- Não há alteração no modelo persistido de componentes, grupos, layouts ou dados mecânicos.
- Validação visual/funcional manual no Foundry VTT 14.360: pendente; o checkpoint funcional confirmado permanece em 1.0.0.192.

## Histórico de publicação — 1.0.0.203

A versão 1.0.0.203 corrige controles e interações visuais do Canvas sem alterar o modelo persistido de componentes e grupos.

- Controles flutuantes de Agrupar e Desagrupar ficam disponíveis no modo Configuração e acompanham a seleção atual.
- A seleção usa destaque estrutural discreto, preservando fundo, ícones e textos originais dos cards.
- O cálculo de contato entre cantos e bordas considera componentes soltos, membros do mesmo grupo direto e superfícies de grupos em escopos separados.
- Cantos são retificados apenas quando efetivamente tocam outro canto ou uma borda; contato lateral é tratado separadamente.
- CI Validate NEXUS e Validate and Release: aprovadas no commit integrado à main; suíte completa: 108/108 arquivos de teste.
- Pacote nexus.zip: construído, verificado e anexado à Release v1.0.0.203; system.json e manifest.json sincronizados em 1.0.0.203.
- Os antigos painéis embutidos, janelas de ferramentas e rotas do Inspector legado não fazem parte da ficha atual; os contratos do pacote verificam sua ausência.
- Validação visual/funcional manual no Foundry VTT 14.360: pendente; o checkpoint funcional confirmado permanece em 1.0.0.192.

## Histórico de publicação — 1.0.0.202

A versão 1.0.0.202 restaura o fluxo contextual completo do Canvas e alinha a interação com o modelo hierárquico de grupos já existente no NEXUS.

- O menu contextual oferece operações de recorte, cópia, colagem, criação, agrupamento, vínculo, desagrupamento, duplicação, ordenação, bloqueio, visibilidade e exclusão.
- Agrupar uma seleção pode encapsular grupos completos como subgrupos, sem duplicar propriedade de componentes.
- Desagrupar remove um nível por vez e preserva componentes, subgrupos e relações restantes.
- Composições copiadas e duplicadas remapeiam IDs e referências internas.
- Movimento de grupo desloca seus descendentes; redimensionar a moldura manual não escala componentes.
- Os modos Padrão e Configuração continuam no menu nativo da ficha; os cards não têm divisória entre título e conteúdo.
- CI, testes automatizados, validação do pacote e construção do ZIP: aprovados.
- Validação visual/funcional manual no Foundry VTT 14.360: pendente; o checkpoint funcional confirmado permanece em 1.0.0.192.

## Histórico de revisão — 1.0.0.201

A versão 1.0.0.201 reuniu a correção do menu nativo da ficha e uma revisão funcional do Canvas. A edição usa os modos Padrão e Configuração; grupos e subgrupos compartilham o mesmo mecanismo de renderização e preservam suas relações durante reorganização, cópia, duplicação e uso pela Biblioteca.

- A hierarquia é normalizada para impedir ciclos, referências inválidas e propriedade duplicada de componentes.
- Movimentação de grupos preserva molduras manuais e origens de layout em todos os níveis aninhados.
- Layouts horizontal, vertical e em grade consideram a moldura manual de subgrupos e permanecem estáveis após re-renderização.
- Bloqueio e visibilidade continuam herdados dos grupos ancestrais.
- A divisória entre o título e o conteúdo dos cards foi removida.
- Não há alteração do formato persistido de layouts, IDs, flags, schemas de Actor ou dados mecânicos.
- CI e pacote: aguardando validação desta revisão.
- Validação visual/funcional manual no Foundry VTT 14.360: pendente.
- Último checkpoint funcional confirmado: 1.0.0.192.

## Versão preparada para publicação — 1.0.0.196

- A ficha utiliza apresentação temporária Canvas-only: layout ativo e Canvas permanecem visíveis; navegação e botões administrativos ficam ocultos.
- O Inspetor de Propriedades permanece disponível pelos caminhos contextuais e por duplo clique.
- A versão do pacote e os manifestos foram preparados para 1.0.0.196; a publicação oficial depende do workflow de release.
- A validação automatizada está em execução após a correção; a validação visual/funcional manual no Foundry VTT 14.360 permanece pendente.
- Último checkpoint funcional confirmado: 1.0.0.192.

## Versão preparada para publicação — 1.0.0.195

- A limpeza da navegação lateral e dos estilos de painéis obsoletos está preparada para integração na `main`.
- A versão de pacote, `system.json` e `manifest.json` foi atualizada para 1.0.0.195; o endereço de download aponta para a Release que será criada pelo workflow oficial após o merge.
- A validação automatizada da revisão anterior passou em 107/107 arquivos de teste; a nova execução de CI está em andamento após a atualização da documentação de versão.
- A validação visual/funcional manual no Foundry VTT 14.360 permanece pendente; último checkpoint funcional confirmado: 1.0.0.192.

## Versão publicada para validação — 1.0.0.194

A reconstrução da navegação e dos menus da ficha, o Canvas fixo em 800 × 800 px, o Inspector e a árvore de Camadas foram preparados para uso no Foundry VTT 14.360. O responsável autorizou a integração na main e a publicação do pacote para instalação e validação prática. A release oficial e o asset nexus.zip foram publicados e confirmados pelo workflow, que também sincronizou os manifestos. A validação manual desta versão ainda está pendente. O último checkpoint funcional confirmado permanece em 1.0.0.192.

- Release oficial publicada: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.194; pacote: https://github.com/yottastrofficial-boop/Nexus/releases/download/v1.0.0.194/nexus.zip.
- SHA-256 do asset `nexus.zip`: `84e77c09b526ca5c1a1487f4bcdfd265c47bc8d5460c43e5ecc8c3a75a0f85ca`.
- Workflow oficial Validate and Release: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47621277606; Validate NEXUS: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47621277614. Ambos concluídos com sucesso; manifesto e metadados do pacote sincronizados após a confirmação do asset.

## Ficha e menus aprovados — 1.0.0.192

A PR #182 foi integrada à `main` pelo commit `ec275897da8358fd31513dfa0eba3205d5d44af9`. A navegação da ficha usa sete botões flutuantes individuais; os seis painéis ApplicationV2 permanecem independentes e a Biblioteca Universal continua como aplicação separada, contextualizada pelo Actor atual. Projeções de aliases, propriedades nativas, camadas, grupos e apresentação visual foram extraídas para módulo especializado, mantendo regras de domínio e persistência na ficha. O responsável do projeto testou e aprovou esta versão no Foundry VTT 14.360 em 2026-12-06. CI: sintaxe 107/107, suíte 105/105, build e ZIP aprovados. A release 1.0.0.192 e a sincronização do manifesto estão em preparação pelo workflow oficial. O checkpoint funcional confirmado é 1.0.0.192.

## Redesign dos sete painéis — 1.0.0.191

A PR #178 foi integrada à `main` pelo commit `cc83cf0d8c08ac3213b05b1af0a88aca58a76ee8`; a versão 1.0.0.191 foi publicada na release oficial, com asset `nexus.zip` confirmado e `system.json`/`manifest.json` sincronizados. Os seis painéis de ferramentas receberam uma apresentação visual reconstruída e uma geometria interna que respeita as janelas externas de 400×600 px. A Biblioteca Universal continua como aplicação independente de 900×600 px, com identidade visual harmonizada. IDs, atributos `data-*`, eventos, seleção, serviços, dados e persistência foram preservados. CI, contratos automatizados e empacotamento foram aprovados. Por decisão de escopo, Playwright não foi utilizado; a validação visual/funcional dentro do Foundry VTT 14.360 não foi realizada. O checkpoint funcional confirmado permanece em 1.0.0.70.

## Painéis independentes e editor de Comportamento — 1.0.0.190

A PR #176 foi integrada à `main` pelo commit `e1cf8d29f503c9be385780c4edfcbd04e1d6df49`. Propriedades, Camadas e Comportamento voltam a operar em janelas ApplicationV2 independentes, com geometria padrão de 400×600 px, posicionamento lado a lado quando há espaço e cascata em telas menores. O editor de Comportamento resolve a raiz correta após o reparenting, e os testes automatizados cobrem o ciclo de fluxos, persistência e contraste dos 12 temas. A publicação 1.0.0.190 foi autorizada com a validação Playwright no Foundry VTT 14.360 ainda pendente; isso não promove o checkpoint funcional, que permanece em 1.0.0.70.

## Modernização do Inspector, Canvas e Workspace — 1.0.0.189

As PRs #172, #173 e #174 integram à `main` a janela contextual do Inspector com três abas, as correções de interação do Canvas, o registro central das ferramentas do Workspace e a serialização das aberturas concorrentes de painéis. O modelo persistido, os schemas, as flags, os IDs e a API pública foram preservados. A CI e o pacote automatizado foram aprovados nas PRs; os cenários Playwright locais foram adicionados, mas ainda dependem de execução em Foundry VTT 14.360 autenticado. A validação visual/funcional permanece pendente e o último checkpoint funcional confirmado continua em 1.0.0.70.

## Correção do Editor de Comportamentos — 1.0.0.188

A PR #171 foi integrada à `main` pelo commit `8463450aa13c9f3b88ba00b7405dc6dd2dd24799`. A alteração vincula localmente os handlers de ações e navegação entre abas às raízes dos painéis flutuantes de Comportamento e Propriedades, com limpeza por ciclo de vida e testes de regressão. O modelo de dados, os identificadores e o formato de persistência dos fluxos foram preservados. CI e empacotamento pós-merge foram aprovados; a validação funcional no Foundry VTT 14.360 permanece pendente e o último checkpoint funcional confirmado continua em 1.0.0.70.

## Remaster estrutural da ficha — 1.0.0.187

A PR #170 foi integrada à `main` pelo commit `0ad8b20ae22a2b4601f484e35d4c6d8d9113bdc1`. A etapa remove a ativação duplicada do Canvas e introduz controle de lifecycle para renderizações assíncronas, invalidando continuações obsoletas após nova renderização ou fechamento. A proteção não interrompe migrações ou gravações já iniciadas e preserva schemas, IDs, flags, persistência, API pública e layout. Os testes automatizados e o empacotamento foram aprovados. A validação funcional no Foundry VTT 14.360 permanece pendente; o último checkpoint funcional confirmado continua em 1.0.0.70.

## Versão publicada — 1.0.0.186

A versão 1.0.0.186 integra a modernização arquitetural da ficha NEXUS. A fachada pública `game.nexus.properties` centraliza leitura, catálogo, descrição, resolução, gravação serializada, invalidação e assinatura de atualizações. O seletor e o Inspector utilizam a API pública; a ficha observa alterações e encerra as inscrições no teardown. CI, testes automatizados e empacotamento foram aprovados após o merge na `main`, e a release/manifesto foram sincronizados pelo workflow oficial. A validação visual/funcional no Foundry VTT 14.360 ainda não foi executada nesta atualização; o último checkpoint funcional confirmado permanece em 1.0.0.70.

## Modernização arquitetural da ficha — integrada na main

A PR #169 foi integrada na `main` pelo commit `db4bea36a7fb96c76c3f56e843abaccd462723ea`. A API pública de propriedades compõe o Read Model e o resolver canônicos, preserva destinos físicos e formatos legados e delega gravações ao fluxo serializado existente. O seletor, o Inspector e a ficha consomem a fachada; as inscrições reativas são encerradas no teardown. Os testes automatizados cobrem aliases, gravações, expressões, propriedades virtuais, notificações e lifecycle. A validação visual/funcional no Foundry VTT 14.360 permanece um gate separado.

## Em preparação — 1.0.0.184

A revisão concentra a estabilização do ciclo de vida da Biblioteca e das janelas ApplicationV2, recuperação de abas após fechamento, abas destacáveis, área de seleção e fechamento independente, botão de criação de fluxos e reorganização visual dos painéis Geral e Propriedades. A validação automatizada está em andamento; a verificação visual/funcional no Foundry VTT 14.360 permanece pendente. O manifesto estável continua na versão 1.0.0.183 até a publicação oficial.

## Versão publicada — 1.0.0.183

A revisão estabiliza o estado e a abertura da Biblioteca, a interação das abas, a criação de fluxos, o contraste dos componentes selecionados e os menus contextuais do Canvas. Também documenta a migração futura dos sete menus laterais para Workspace e Inspector contextual, sem substituir os painéis atuais nesta etapa. CI, pacote, release e manifesto estável foram confirmados pelo workflow oficial. Release: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.183. A validação visual/interativa no Foundry VTT 14.360 permanece pendente.

## Candidata — 1.0.0.182

A revisão inicia a refatoração visual dos painéis flutuantes da ficha: redimensionamento nativo, limites mínimos via CSS e superfícies compartilhadas para cabeçalho, conteúdo, foco e responsividade. O conteúdo dos painéis e seus listeners são preservados. A publicação estável depende da aprovação dos testes, do pacote e do workflow oficial. A validação visual/interativa no Foundry VTT 14.360 permanece pendente.

## Versão publicada — 1.0.0.181

A release consolida correções de concorrência e identidade no Workspace, ciclo de vida da Biblioteca, persistência do Inspector e operações em seleção múltipla. Os workflows oficiais validaram testes e pacote, confirmaram o asset da release e sincronizaram o manifesto estável. A validação visual/interativa no Foundry VTT 14.360 permanece pendente.

## Preparação de publicação — 1.0.0.180

A revisão corrige persistência do Inspector, foco/camadas dos painéis, ciclo de vida das guias da Biblioteca, área clicável das abas e posição da busca. Os manifests foram preparados para 1.0.0.180. A publicação estável depende da aprovação final do CI, integração na `main` e confirmação do asset pelo workflow oficial. A validação visual/interativa no Foundry VTT 14.360 permanece pendente.

## Versão publicada — 1.0.0.178

A versão 1.0.0.178 está publicada no canal estável. Estabelece a identidade dos recursos da Biblioteca (Base, Compartilhado e Referência), com persistência retrocompatível, backups v4 e criação independente de Actors a partir de modelos. O pacote e o manifest estável foram publicados pelo workflow oficial. A validação manual no Foundry VTT 14 permanece pendente.

Release: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.178

## Estado da versão — 1.0.0.177 (publicada)

A release https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.177 contém os ajustes do Explorer da Biblioteca: Pop-Out pelo menu de janela, Detach por drag-out, rodapé de operação inferior, árvore com indentação/alinhamento revisados e Grid com dimensionamento ajustado. CI e pacote nexus.zip foram aprovados e o manifesto foi sincronizado. A validação visual/funcional no Foundry VTT 14.360 permanece manual.

## Estado da versão — 1.0.0.176 (publicada)

A release 1.0.0.176 integra a Biblioteca ao Workspace Core: guias com estado independente, seleção/expansão/histórico por guia, múltiplas janelas ApplicationV2, transferência, destaque/reanexação e persistência de sessão por usuário. A restauração valida a propriedade das guias antes de aplicar o snapshot. A compatibilidade do Store e das flags legadas foi preservada. CI: 297 testes aprovados, 0 falhas, 77/77 arquivos de teste e 90/90 arquivos JavaScript verificados; pacote e asset `nexus.zip` confirmados e manifesto sincronizado.

Release: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.176. A validação funcional no Foundry VTT 14.360 permanece manual; drag-out, detach/attach, fechamento/recuperação e restauração após reload ainda precisam de teste no cliente real.
## Estado histórico da base — 1.0.0.171 (restaurada)

A candidata integra o fluxo de destino à Biblioteca original, adiciona exclusão/restauração de pastas padrão, abas agrupáveis, preferências no Estúdio de Aparência e ajustes de precisão do Canvas. CI e pacote estão em validação; o teste funcional no Foundry VTT 14.360 continua manual. O checkpoint funcional permanece em 1.0.0.70.

## Estado da versão — 1.0.0.170 publicada

A revisão corrige a atualização do caminho selecionado no Inspector do navegador visual de destino e conecta o formulário de nova pasta ao estilo dedicado. A CI passou (68/68 arquivos de teste), o pacote `nexus.zip` foi construído e a release/manifesto estável foram publicados e sincronizados: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.170. A validação funcional no Foundry VTT 14.360 permanece manual; o checkpoint funcional permanece em 1.0.0.70.

## Estado da versão — 1.0.0.167 publicada

A 1.0.0.167 disponibiliza correções de integridade e organização da Biblioteca, remoção reversível de recursos externos, restauração de conteúdos padrão, miniaturas e movimentação real para a raiz. A validação funcional no Foundry VTT 14.360 continua manual; o checkpoint funcional permanece em 1.0.0.70.

## Estado da versão — 1.0.0.166 publicada

A 1.0.0.166 amplia a Biblioteca com importação em lote de pastas e compêndios, cópia independente e referência UUID, organização híbrida, Composições de Conteúdo, salvamento explícito da ficha para a Biblioteca e prévia de inserção no Canvas. A validação funcional no Foundry VTT 14.360 continua manual; o checkpoint funcional permanece em 1.0.0.70.

`system.json` e `manifest.json` declaram 1.0.0.166. O pacote oficial está publicado em https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.166.

## Estado da versão — 1.0.0.164 em validação

A `main` está preparando a versão de pacote 1.0.0.164 como atualização de metadados, sem declarar novos recursos. `system.json` identifica a candidata; `manifest.json` permanece na versão estável 1.0.0.163 até a validação automatizada, a construção do ZIP e a confirmação do asset oficial.

A versão **1.0.0.163** foi publicada como atualização de metadados do pacote Foundry, preservando o código funcional distribuído na 1.0.0.162. Não foram declaradas funcionalidades novas nesta atualização.

O `system.json` e o `manifest.json` declaram 1.0.0.163 e apontam para o ZIP correspondente. CI, empacotamento, release e asset `nexus.zip` foram confirmados pelo workflow oficial. A validação funcional no Foundry VTT 14.360 foi confirmada pelo responsável do projeto; o último checkpoint funcional registrado permanece em 1.0.0.70.

## Estado do código — 1.0.0.155 (em revisão)

O catálogo visual está sendo reconstruído: padrão NEXUS, sete temas cromáticos e quatro estilos (Fantasia Medieval, Horror Cósmico, Herói e Cyberpunk). A tipografia nativa foi reduzida a pilhas seguras do sistema; o Inspector exibe amostra CSS e a edição avançada continua escopada no Estúdio. Favoritos deixam de ocupar os cards em grade, mas permanecem na Lista e no Inspector. Perfis ativos antigos são normalizados para o padrão; a inicialização da Biblioteca preserva temas salvos e fontes personalizadas. CI e validação visual permanecem pendentes.

## Estado do código — 1.0.0.154 (publicada)

A revisão isola o palco escalonado das regras legadas, protege a tipografia dos espécimes e dos previews de temas, unifica a resolução de famílias entre Grid e Inspector e torna explícitos os estados de registro/carregamento/fallback. CI, testes e pacote foram aprovados; a release `v1.0.0.154` e o asset `nexus.zip` foram publicados, e `system.json`/`manifest.json` estão sincronizados. A inspeção visual/funcional no Foundry VTT 14 continua pendente; o último checkpoint funcional confirmado permanece 1.0.0.70.

## Estado do código — 1.0.0.153 (publicada)

A revisão corrige o tamanho dos glifos na Lista, conecta recursos tipados a uma representação visual compacta, consulta APIs públicas de fontes e reaplica o fallback às imagens clonadas. O conteúdo importado continua inerte; schemas, IDs, flags, formatos persistidos e regras do RPG permanecem preservados. O manifesto estável foi sincronizado para 1.0.0.153 após a publicação registrada no histórico.

## Estado do código — 1.0.0.152 (publicada)

A versão 1.0.0.152 aprimorou o Preview Renderer da Biblioteca: fontes são desenhadas diretamente na área do cartão, ícones e SVGs aproveitam o espaço disponível, imagens preservam proporções e temas mantêm a mini-janela abstrata. A implementação usa CSS/DOM nativos, sem dependências de captura, cache persistente ou execução de conteúdo importado. A release e o manifesto foram sincronizados pelo workflow oficial; inspeção visual no Foundry VTT 14 build 360 permanece manual.

## Estado do código — 1.0.0.151 (candidata na PR #126)

A candidata corrige a referência ausente de preferências no Inspector e introduz o Preview Renderer universal: temas usam uma janela abstrata sem texto demonstrativo, fontes são reduzidas proporcionalmente como conjunto e imagens/estruturas mantêm representações adequadas. O contrato mantém conteúdo importado inerte e preserva schemas, IDs, flags, formatos persistidos e regras do RPG. A validação automatizada e a publicação pelo workflow são gates pendentes; a inspeção visual no Foundry VTT 14 build 360 permanece manual.

## Estado do código — 1.0.0.150 (publicada)

A revisão de estabilização consolida correções na Biblioteca Universal e na infraestrutura: pesquisa estruturada uniforme entre providers, persistência serializada de preferências, paginação/Recentes, Inspector e seleção, feedback de falhas parciais, lifecycle/teclado, diagnóstico de serviços e cache LRU. Schemas, IDs, flags, formatos persistidos e regras do RPG permanecem preservados. A PR #125 foi integrada à main e a release 1.0.0.150 foi publicada; a validação funcional no Foundry VTT 14 build 360 permanece manual.

## Estado do código — 1.0.0.143 (publicada)

A main torna o cache IndexedDB lazy e adiciona game.nexus.getDiagnostics(), um snapshot somente leitura de versões, readiness e estados/dependências do registry. A consulta não resolve factories nem instancia serviços. Release v1.0.0.143, asset nexus.zip e manifesto estável foram confirmados; teste funcional no Foundry VTT 14 build 360 permanece manual.

## Estado do código — 1.0.0.142 (publicada)

A main adiciona accessors para resolução sob demanda de serviços puros sem alterar a forma de acesso da API pública `game.nexus.*`. Os serviços que instalam hooks, registram settings ou fornecem classes necessárias durante `init` permanecem eager. CI, pacote ZIP, release e manifesto foram confirmados pelo workflow 46099909950. Teste funcional no Foundry VTT 14 build 360 permanece manual.

## Estado do código — 1.0.0.141 (publicada)

A main fortalece o lifecycle do Service Registry: shutdown compartilhado entre chamadas concorrentes, espera por factories em andamento e cleanup assíncrono inverso. Testes de regressão, CI, pacote ZIP, release e manifesto foram confirmados pelo workflow 46099498524. Teste funcional no Foundry VTT 14 build 360 permanece manual.

## Estado do código — 1.0.0.140 (publicada)

A revisão integrada registra o mapa atual dos subsistemas e contratos em `ARCHITECTURE_MAP_2026-11-27.md`. O bootstrap delega defaults de Actor e sincronização de textura do Token de protótipo ao adaptador `scripts/core/actor-document-lifecycle.js`, com dependências explícitas e disposer idempotente. Foram adicionados testes de regressão e atualizados os contratos do pacote. CI, pacote ZIP, release e manifesto estável foram confirmados pelo workflow 46095904917; asset `nexus.zip` de 500.214 bytes. Teste funcional no Foundry VTT 14 build 360 permanece manual.

## Estado do código — 1.0.0.139 (publicada)

A revisão resolve temas pelo preset próprio, preserva tokens seguros de temas pessoais, inclui estilos de componentes e usa o mesmo modelo no Grid e Inspector. As amostras aplicam diretamente a família de fonte e isolam o CSS do tema global. CI, pacote, release, asset ZIP e manifesto estável foram confirmados pelo workflow. Teste visual no Foundry VTT 14 build 360 permanece manual.

## Estado do código — 1.0.0.136 (publicada)

A revisão do Inspector separa Padrão e Detalhes, coloca os tabs no topo, mantém nome/descrição/metadados resumidos na visualização padrão e move resumo técnico, fatos e tags para Detalhes. A prévia de fontes usa a família resolvida e uma amostra tipográfica; temas usam tokens hex dinâmicos e uma mini-interface com a paleta real. Cabeçalhos Nome/Categoria/Tipo ocupam a célula inteira, enquanto a Lista não usa bordas/outline de seleção. Selecionar recurso abre Padrão. CI, release, asset e manifesto foram aprovados/publicados; validação visual no Foundry VTT 14 build 360 também permanece necessária.

## Estado do código — 1.0.0.134

A revisão da Biblioteca Universal consolida o Grid em cartões determinados pelo conteúdo, com miniaturas efetivas de 32/64/128 CSS px, título de até três linhas e sem padding/bordas decorativas redundantes. Temas exibem amostras da própria paleta. O Inspector separa Prévia e Detalhes; fontes, fatos técnicos e metadados ficam na aba de detalhes. Pastas usam clique para seleção e duplo clique para navegação. O Estúdio de Aparência passa a fornecer opções ApplicationV2 mutáveis por instância e clonar opções recebidas do submenu. CI, regressões, empacotamento, release, asset `nexus.zip` e manifesto da 1.0.0.134 foram aprovados/publicados. A validação visual/funcional no Foundry VTT 14 build 360 continua pendente.

## Estado do código — 1.0.0.133

A 1.0.0.133 atualiza a Biblioteca Universal com Grid adaptativo, prévias redimensionadas proporcionalmente para 32/64/128 CSS px, fallback por ícone, cartões Grid separados das linhas Lista, pastas fora das facetas, espécime tipográfico compacto e favoritos reposicionados. Os workflows de regressão, validação e empacotamento foram aprovados no PR #117; a release, o ZIP e o manifesto também foram confirmados. A release 1.0.0.133, o ZIP e o manifesto foram publicados e sincronizados. Validação visual/funcional no Foundry VTT 14 build 360 pendente.

## Estado do código — 1.0.0.129

A 1.0.0.129 refina a Biblioteca após a captura do usuário: pesquisa em uma única superfície, breadcrumb com ícone alinhado, linha de lista com miniatura e nome agrupados, colunas corretas, redimensionamento de colunas, classificação completa, listas de sugestões para categoria/etiqueta e prévias de fontes e temas. Temas são apresentados como Coleções visuais; somente o nome da pasta padrão é migrado, sem alterar dados personalizados. O pacote candidato é 1.0.0.129; o manifesto estável permanece em 1.0.0.128 até a publicação e confirmação do ZIP. A validação visual/funcional no Foundry VTT 14 build 360 continua pendente.

## Estado do código — 1.0.0.126

A branch main integra a nova experiência da Biblioteca em janela: abas independentes, histórico, breadcrumb, pesquisa junto ao caminho, barra de comandos e painéis redimensionáveis. A versão está sendo preparada como pacote Foundry 1.0.0.126; a versão estável do manifesto permanece 1.0.0.125 até a validação do pacote e a publicação da release. A validação visual/funcional no Foundry VTT 14 build 360 continua pendente.

## Bootstrap orientado a serviços — 1.0.0.125

A inicialização dos serviços centrais passou a usar factories e dependências explícitas no `game.nexus.services`. Os serviços de Design, Biblioteca, Mídia, Recursos, Documentos e Lógica são resolvidos em ordem sem inicialização assíncrona durante o hook `init`; as APIs públicas existentes foram preservadas. Esta é uma migração real do bootstrap para DI, mas não representa ainda a extração completa da ficha, listeners, CSS e templates.

## Revisão arquitetural — 1.0.0.124 em preparação

A revisão estática de ponta a ponta da base 1.0.0.123 identificou concentração de responsabilidades na ficha principal (≈260 KB), CSS legado (≈601 KB), listeners, Explorer da Biblioteca e validador de pacote. A base já possui registries, stores, schemas e adapters, por isso a refatoração está sendo feita por contratos, preservando IDs e dados.

Nesta etapa foram adicionados `game.nexus.services` (registro de serviços com dependências, resolução sob demanda, detecção de ciclos e encerramento), contratos compartilhados de eventos da Lógica e testes de integridade do grafo de imports. Isso é a fundação, não uma migração completa de todos os subsistemas para DI. A sequência e os riscos estão em [Revisão arquitetural](ARCHITECTURE_REVIEW_2026-11-26.md).

## Estado do código — 1.0.0.123

A atualização da Biblioteca em preparação para a main adiciona taxonomia inicial por domínio, tags para classificação de atores, árvore hierárquica expandível, operações contextuais, criação universal (pastas, assets, atalhos, layouts e componentes) e previews quadrados com seleção por borda. Pastas-base são metadados do usuário, inicializados uma única vez; não limitam tipos de recurso e não apagam documentos nativos. A estrutura de Itens não inclui itens mágicos; os elementos de cena usam nomes em português. A validação automatizada deve ser concluída pelo workflow e a validação visual/funcional continua pendente no Foundry VTT 14 build 360.

## Estado do código — 1.0.0.122

A revisão atual acrescenta pesquisa estruturada à Biblioteca, indexa metadados adicionais de compêndios sob demanda, emite arraste nativo Foundry por UUID, permite inserir componentes pessoais no Canvas por arraste e mantém a janela da ficha fixa em 800 × 836 px. A validação visual/funcional no Foundry VTT 14 build 360 permanece pendente.

## Estado do código — 1.0.0.122

A revisão atual corrige fluxos de diálogo e apresentação da Biblioteca, adiciona miniaturas personalizadas seguras e aumenta a altura inicial da ficha para 836 px. CI e pacote precisam passar; a validação funcional/visual no Foundry VTT 14 build 360 permanece pendente.

## Estado candidato 1.0.0.119
A revisão sobre a .118 restaura a geometria da sidebar nativa do Foundry V14, corrige os seletores dos botões de navegação, elimina a coluna fantasma do Canvas e limpa o alvo do Inspector ao remover a seleção. CI e avaliação manual no Foundry 14 build 360 são gates; a publicação não substitui o teste funcional.

## 1.0.0.118 — correções estruturais em validação

A versão 1.0.0.118 consolida a navegação da sidebar nativa, normalização e resolução do foco do Inspector, abertura singleton do Estúdio, layout do Canvas no modo play e ajuste da altura padrão da ficha. CI automatizado deve ser concluído antes da distribuição; a validação funcional e visual no Foundry VTT 14 build 360 permanece pendente até o teste manual.

# Visão do projeto NEXUS

## Estado de referência

- Repositório: `yottastrofficial-boop/Nexus`
- Branch de referência: `main`
- Commit de referência: `HEAD da main`
- Manifesto original: fonte única de instalação/atualização; o workflow só o sincroniza depois de validar e publicar o ZIP correspondente.
- Versão estável publicada na `main` e no manifesto: `1.0.0.118` (rails flutuantes e alvo do inspetor corrigidos; validação funcional no Foundry pendente).
- Última versão estável anterior: `1.0.0.115`.
- Última versão estável anterior: `1.0.0.107` (release, ZIP e manifesto confirmados antes da publicação da .108).
- Commits de manutenção posteriores à release: `08f521ca03a998f6fcc623e9e0193cc1ba7da247` (diagnóstico Playwright) e `34c114539e04e67151dbcf806283503e91c3cdf0` (isolamento tipográfico do sidebar e remoção de regras duplicadas).
- A candidata .114 remove a navegação horizontal customizada e devolve a orientação vertical ao Foundry. A versão .113 foi instalada e o usuário relatou que os slots flexíveis continuavam visualmente comprimidos; a opção horizontal foi descartada.
- O histórico das versões .106–.113 registra tentativas de correção e compactação da sidebar. A candidata .114 remove os overrides de geometria, em vez de continuar acumulando regras para imitar a navegação nativa.
- Último checkpoint funcional confirmado dentro do Foundry: `1.0.0.70`.
- A base 1.0.0.104 remove o override global de Font Awesome que quebrava ícones nativos; a versão .101 refinou o Estúdio de Aparência; a validação funcional no Foundry VTT 14 build 360 continua pendente.
- Compatibilidade declarada: Foundry VTT 14, build 360
- Estado: projeto em desenvolvimento; a 1.0.0.118 está publicada, mas a validação funcional completa no Foundry ainda precisa ser confirmada.

Este documento descreve a implementação observada no repositório e separa recursos presentes, infraestrutura parcial e objetivos futuros. Não substitui os livros oficiais do NEXUS RPG.

## Estado da 1.0.0.116 — navegação flutuante e compatibilidade de ícones

A versão .116 mantém a sidebar vertical nativa e move os botões de layout da ficha para um grupo flutuante independente do painel lateral, preservando o acesso à Biblioteca. Os fundos externos redundantes atrás da action bar/10 slots da Hotbar e da lista de jogadores são transparentes; os slots e as entradas de jogadores permanecem. O seletor de tipografia foi corrigido para que todas as exclusões de ícones sejam aplicadas ao próprio elemento, evitando que a fonte personalizável substitua a família nativa do Foundry/Font Awesome. CI, pacote e release foram confirmados com 43/43 testes; a validação visual no Foundry VTT 14 build 360 permanece pendente.

## O que é o NEXUS

NEXUS reúne duas frentes relacionadas, mas distintas:

1. **Sistema de RPG de mesa:** regras, módulos e suplementos que definem como o jogo funciona.
2. **Implementação para Foundry VTT:** software que armazena os dados, apresenta fichas, organiza componentes e oferece ferramentas de automação.

Os documentos mecânicos oficiais do NEXUS RPG são a autoridade para regras de mesa. O código do Foundry não deve inventar nem alterar fórmulas, custos, progressão ou outros procedimentos mecânicos. Quando houver divergência entre código e livro, a divergência deve ser registrada e resolvida como decisão de projeto.

## Direção arquitetural

A implementação deve manter separadas estas responsabilidades:

- **Dados:** valores e estruturas persistidas em Actors, Items e na Biblioteca.
- **Regras:** interpretação mecânica definida pelos livros ou por módulos específicos.
- **Propriedades:** caminhos, metadados, valores e expressões vinculadas aos dados.
- **Componentes:** unidades reutilizáveis de apresentação e interação.
- **Instâncias:** cópias inseridas em uma ficha, com identidade e configurações próprias.
- **Canvas:** organização visual, posicionamento, seleção, camadas e grupos estruturais.
- **Biblioteca:** catálogo e armazenamento de definições reutilizáveis.
- **Lógica:** Propriedades, Regras, Comportamentos, Fluxos e Funções/Expressões, com contratos especializados.
- **Mídia:** identificação, capacidade do ambiente, processamento e armazenamento, sem executar conteúdo importado.

A arquitetura é modular por contrato, não apenas por aparência. Um grupo precisa representar uma relação estrutural real; uma definição salva não pode ser alterada acidentalmente por uma instância; e mudanças visuais não devem modificar os dados mecânicos.

## Histórico da 1.0.0.112 — chat lateral adaptativo

A atualização .112 complementa a correção de largura da .111 com espaçamento adaptativo baseado na largura real do contêiner, mídia limitada à área da mensagem e rolagem interna de tabelas extensas. A atualização .111 corrige o chat lateral a partir do DOM enviado: a sidebar tem 540 px, mas o histórico e o formulário estavam limitados a 300 px. O histórico real é OL.chat-log, sem o ID #chat-log visado por regras antigas; a PR #99 ajusta os seletores reais, expande o histórico/controles/compositor e compacta os cartões. CI e contratos passaram; a validação visual no Foundry VTT 14 build 360 continua pendente. A correção .110 da navegação e a preservação dos ícones nativos permanecem incluídas. A atualização .105 corrige os seletores e o layout do sidebar na estrutura ApplicationV2, preservando os elementos e handlers nativos. A atualização .102 remove a regra que forçava a família e o peso de todos os ícones Font Awesome, devolvendo ao Foundry a escolha correta dos glifos. O CI, o empacotamento, a release e a sincronização do manifesto foram concluídos; a validação visual no cliente Foundry 14 build 360 continua pendente.

A árvore atual contém, entre outros:

- Inicialização e registro de fichas em `scripts/nexus-v1.0.0.js`.
- Manifestos para Foundry VTT 14 e tipos de Actor/Item em `system.json`.
- Ficha Canvas e controladores em `scripts/sheets/`.
- Serviços compartilhados em `scripts/core/`, incluindo fórmulas, propriedades, migrações, grupos, Biblioteca, Lógica e Mídia.
- Templates Handlebars em `templates/`, estilos em `styles/` e tradução pt-BR em `lang/`.
- Testes automatizados de regressão e validação do pacote em `tests/`.
- Documentação de contratos e decisões em `docs/`.

### Recursos e infraestrutura observados

- Ficha Canvas modular, com componentes configuráveis e dados vinculados ao Actor; o editor usa trilhos flutuantes e ferramentas em janelas ApplicationV2 independentes, com ciclo de vida associado à ficha.
- Tipos de Actor `player-character`, `npc` e `character`.
- Token de protótipo vinculado ao Actor por padrão, preservando a possibilidade de desvincular depois.
- Grupos hierárquicos e composição visual com modos de organização.
- Biblioteca Explorer com visão universal de itens salvos, favoritos, recentes, pastas livres, etiquetas dinâmicas, cartões unificados, Inspector e CRUD seguro; definições e instâncias permanecem isoladas. O botão da ficha abre a mesma Biblioteca Universal com contexto de inserção. Perfis visuais completos usam a coleção canônica de temas.
- Estúdio de Aparência com abas internas e prévia de painéis, containers, botões, tipografia, inputs, seletores, áreas de texto e rolagem; o Design System aplica a tipografia do perfil às superfícies de texto, preserva as fontes nativas dos ícones e unifica as superfícies do Chat.
- Separação entre definições reutilizáveis e instâncias inseridas nas fichas.
- Motor de expressões seguro, sem execução arbitrária de JavaScript.
- Infraestrutura tipada de Lógica, persistência e runtime declarativo.
- Infraestrutura de Mídia com capacidades nativas, pipeline, contrato de Workers, upload pelo Foundry e cache local.

A presença de uma infraestrutura não significa que todos os seus editores, adaptadores ou executores estejam conectados à interface.

## Fundação e integração da Biblioteca universal — consolidada na main

A fundação foi desenvolvida em etapas nas PRs `#58`, `#59` e `#60` e consolidada na `main` pela PR `#61`. As branches originais são referências históricas, não linhas ativas de implementação:

- `scripts/core/foundry-document-bridge.js` consulta Actors, Items, Scenes, Journal Entries, Macros, Playlists, RollTables e Cards como referências UUID, com paginação e consulta opcional aos índices de compêndios.
- `scripts/core/resource-lifecycle.js` controla recursos transitórios em RAM por carregamento sob demanda, deduplicação de carregamentos, referências ativas, reservas de pré-carregamento, limite estimado e descarregamento de recursos ociosos.
- Os serviços são expostos em `game.nexus.documents` e `game.nexus.resources`; a inicialização não carrega listas, decoders ou mídia em massa.
- `scripts/core/library-resource-registry.js` agrega coleções pessoais NEXUS, ativos lógicos e documentos nativos por provedores extensíveis; `game.nexus.library` expõe `list`, `resolve`, `getActions`, `executeAction`, `registerProvider`, `getProviders` e `open`.
- A listagem constrói metadados leves, pagina cada provedor separadamente e resolve o conteúdo completo sob demanda. Módulos podem contribuir com conteúdo sem adicionar janelas ou botões independentes.
- Documentos nativos não são duplicados nem têm permissões contornadas. Macros continuam documentos Foundry; Propriedades, Regras, Comportamentos, Fluxos e Funções continuam tipos próprios do NEXUS.

A `main` contém `scripts/library/library-application.js` para a janela independente, `scripts/library/catalog-explorer.js` para a visão universal e `scripts/library/library-backup-service.js` para backup completo com prévia e importação confirmada. A Biblioteca oferece ações contextuais por provedor, filtros por origem/categoria/tipo/etiqueta, seleção explícita de compêndios visíveis, favoritos/recentes/pastas/coleções mistas por referência e metadados Foundry com cache invalidado por hooks. Ainda faltam adaptadores de importação de fontes externas e destinos especializados, editores completos de todos os tipos de Lógica e validação real no Foundry VTT 14 build 360. O fluxo inspirado no Plutonium está parcialmente atendido pelo backup; não se deve confundir backup com importação de fontes externas. Os limites de RAM são estimativas contábeis, não leitura exata do consumo do navegador.

## Limitações conhecidas e trabalho pendente

- A área Lógica já possui schemas e editores especializados integrados ao Inspector; o editor de Fluxos ainda é inicial, com conectores gráficos, arrastar/soltar, mais executores e testes ponta a ponta pendentes.
- O runtime não deve ser considerado um sistema de automação pronto enquanto os executores e permissões necessários não estiverem registrados e testados.
- Não há binários WASM FFmpeg/libjxl incluídos na base atual; decodificação especializada de AV1/JXL não deve ser anunciada como concluída.
- Nenhum backend externo de armazenamento compartilhado vem configurado por padrão.
- A classe principal da ficha e alguns controladores ainda são grandes e concentram responsabilidades; a extração deve ser incremental e guiada por dependências e testes.
- A validação automatizada e a geração do ZIP não substituem testes visuais e funcionais em uma instalação real do Foundry VTT 14 build 360.

## Integridade e compatibilidade de dados

- Identificadores internos e caminhos persistidos devem ser preservados sempre que possível.
- Mudanças de schema exigem versão explícita e migração idempotente.
- Migrações devem preservar dados desconhecidos, aliases, componentes, grupos e configurações não envolvidos na alteração.
- Uma versão antiga do sistema não pode rebaixar dados de Actor gravados por um schema mais novo.
- Valores zero, negativos e strings vazias precisam manter semântica distinta de dados ausentes.
- Fórmulas devem ser avaliadas pelo parser seguro e não por `eval` ou `Function`.
- Compatibilidade com flags legadas deve ser removida somente após mapear e testar todos os leitores e escritores.

## Fontes de referência

- **Regras de mesa:** livros e suplementos oficiais do NEXUS RPG.
- **Implementação:** branch `main` do repositório.
- **Arquitetura e contratos:** documentos em `docs/`.
- **Compatibilidade externa:** documentação oficial do Foundry VTT 14.

Em caso de divergência, registrar separadamente o que dizem os livros, o que especificam os documentos técnicos e o que o código efetivamente executa. Não presumir que uma proposta está implementada nem que uma implementação representa uma regra oficial.


## Design System e Inspector de Aparências — base 1.0.0.92

A `main` inclui o Design System global para Foundry VTT 14, com perfis versionados, tokens semânticos, temas de campanha e usuário, Estúdio de Aparência ApplicationV2 e prévia isolada de perfis no Inspector da Biblioteca. A aparência é aplicada por cliente e não é persistida em documentos de jogo. A aplicação à campanha exige permissão de GM e confirmação; a preferência pessoal respeita a política do mundo. A build 1.0.0.92 foi preparada para validação manual e não deve ser tratada como funcionalmente confirmada até a rodada em Foundry VTT 14 build 360.


## Refinamento de interface — base de desenvolvimento 1.0.0.93

A base expande o shell de aparência para todas as aplicações NEXUS ApplicationV2, mantendo aplicações de terceiros fora do escopo automático. Biblioteca independente e painel embutido passam a usar os tokens semânticos do Design System. Controles do Canvas, navegação, Hotbar e jogadores recebem apresentação de grupos flutuantes. Mensagens do Chat passam a usar cartões unificados, com mídia enriquecida nativa responsiva. A hierarquia dos trilhos flutuantes foi corrigida para que painéis inativos não cubram os controles da ficha. A implementação possui teste unitário de precedência de camadas, mas requer validação visual/funcional real no Foundry VTT 14 build 360.


## Revisão do sidebar após a 1.0.0.106

Commit de correção na `main`: `417acb4f663ba328e30f28db70ab976af0f18669`. A implementação separa os controles de navegação (`.item` dentro de `#sidebar-tabs`/ `.sidebar-tabs`) dos painéis de conteúdo (`.tab.sidebar-tab`), evitando aplicar dimensões de ícone aos painéis ApplicationV2. O layout da navegação é horizontal, permite quebra de linha e preserva a marcação e as fontes de ícones nativas. A validação será manual pelo usuário no Foundry VTT 14; não foi executado Playwright. A versão distribuída permanece `1.0.0.106` até o retorno do teste manual.


## Pacote 1.0.0.107 — validação manual do sidebar

A versão `1.0.0.107` foi publicada com CI e empacotamento aprovados, asset `nexus.zip` confirmado e manifesto sincronizado. O pacote destina-se ao teste manual no Foundry VTT 14 build 360: navegação horizontal, preservação dos ícones nativos, troca de abas e exibição dos painéis de conteúdo. A publicação não comprova funcionamento no cliente real; o último checkpoint funcional confirmado permanece `1.0.0.70` até o retorno do teste.


## Estado de interação centralizado — 1.0.0.120

A ficha delega seleção, grupo, alvo do Inspector e painel ativo a `sheet-interaction-state.js`. Accessors de compatibilidade mantêm fluxos legados conectados à mesma fonte. Janelas nativas de Configurações recebem escopo visual próprio e não herdam resets genéricos das aplicações NEXUS.


## Biblioteca e transferência nativa — 1.0.0.122

- A pesquisa aceita texto livre, frases, qualificadores e exclusões; consulta nome, subtipo, pasta, descrição e metadados indexados.
- O bridge pede campos adicionais por getIndex({ fields }), mantendo resultados leves e paginação. Documentos completos são resolvidos somente ao abrir/transferir.
- A lista respeita visibilidade e permissão OBSERVER; não consulta compêndios não selecionados.
- Cards Foundry emitem { type, uuid } no formato de arraste nativo. A criação/importação final permanece sob controle do handler do destino.
- Componentes pessoais salvos são inseridos no Canvas com posição convertida para coordenadas internas e snap opcional.
- A janela da ficha permanece fixa em 800 × 836 px; o Canvas mantém dimensões próprias.
- Ainda não existe adaptador de importação de fontes externas web nem mapeamento automático de conteúdos para propriedades mecânicas do NEXUS. Esse mapeamento depende dos schemas/regras oficiais e de confirmação do usuário.

- As inserções de componentes, grupos salvos e itens da Biblioteca usam uma única gravação e aguardam um único ciclo de renderização, evitando atualizações concorrentes da ficha.
