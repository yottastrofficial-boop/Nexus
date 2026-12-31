## Build 1.0.0.271 — Estúdio compacto e cascata global

A build 1.0.0.271 integra a PR #337. O Estúdio de Aparência passa a listar somente componentes na árvore e reúne família, componente e variantes num seletor segmentado junto à prévia. O painel de propriedades fica mais compacto, os indicadores de origem substituem textos repetitivos e a cascata System UI alcança botões, campos, seletores, painéis, menus e controles globais da barra lateral. A altura global de botões não foi adotada; será estudada separadamente para Button, Icon Button e controles especializados. A homologação visual e funcional manual no Foundry VTT 14.360 continua pendente.

## Build 1.0.0.270 — bancada do Estúdio de Aparência

A build 1.0.0.270 integra a PR #336: bancada central com abas contextuais, visualizador fixo, navegação por família/componente/variante, restauração de herança em todos os componentes, origem explícita das propriedades, prévias temporárias e geração HTML/CSS a partir da marcação real. Mantém os 26 componentes System UI e o schema 8. A homologação visual e funcional manual no Foundry VTT 14.360 continua pendente.
 
## Build 1.0.0.269 — integração E1–E7 e System UI

A build 1.0.0.269 integra as PRs #330–#335 à main. A sequência E1–E7 amplia o catálogo System UI para 26 componentes, incluindo Accordion, Chip, Avatar e Slider, e consolida `systemUI` como fonte visual e `systemComponentOptions` como configuração comportamental. O schema 8 migra os perfis anteriores e preserva os dados existentes. A validação pós-merge encontrou divergências documentais/metadados que estão sendo corrigidas; a homologação visual e funcional manual em Foundry VTT 14.360 continua pendente.

## Build 1.0.0.268 — refinamento e estabilização do Estúdio global

A build 1.0.0.268 integra as PRs #322–#329. O Estúdio consolida seu CSS e remove regras obsoletas, modulariza as prévias dos 22 componentes por família e mantém a edição contextual no painel direito. A navegação preserva busca e rolagem ao trocar de componente e restaura a seleção de componente/categoria ao reabrir durante a mesma sessão. Acessibilidade das categorias e painéis foi reforçada, com testes de HTML renderizado para sete categorias. As PRs foram integradas com CI aprovada; a homologação visual e funcional manual em Foundry VTT 14.360 continua pendente.

## Build 1.0.0.267 — personalização global e editor seguro da ficha

A build 1.0.0.267 integra as PRs #320 e #321. O Estúdio global possui catálogo independente com 22 componentes em oito famílias, temas e CSS validado, mantendo separado o domínio de personalização da ficha. As aplicações NEXUS recebem adaptadores visuais delimitados para controles e superfícies, sem transferir estados funcionais ou geometria gerenciada pelo Foundry. Os menus da ficha foram centralizados, o Inspector tornou-se contextual e o editor permite HTML/CSS seguro por instância, prévia isolada, desfazer/refazer e eventos declarativos associados ao motor de interações. Renderers legados preservam seus controles nativos; a tabela ainda não oferece edição HTML até existir um modelo persistido de linhas, colunas e células. As PRs passaram, respectivamente, com 190/190 e 195/195 arquivos de teste; a validação automatizada pós-merge está sendo executada para a publicação. A homologação visual e funcional manual em Foundry VTT 14.360 continua pendente.

## Build 1.0.0.266 — biblioteca de componentes e Estúdio de Aparência

A build 1.0.0.266 integra a biblioteca de componentes funcionais e o redesenho do Estúdio de Aparência em três painéis. O catálogo separa semântica, apresentação e tema, com 64 definições semânticas e 62 componentes atendidos pelo runtime independente; texto e tabela mantêm renderizadores especializados. A personalização abrange perfis, variantes, tamanhos, CSS por categoria, tipo e instância, com validação e escopo restrito. A CI da branch passou com 189/189 arquivos de teste e construiu o pacote. A homologação visual e funcional em Foundry VTT 14.360 continua pendente.

## Build 1.0.0.264 — ambiente desktop inspirado em Linux

A build 1.0.0.264 integra cinco perfis visuais (Plasma, GNOME, Cinnamon, XFCE e Tiling) às janelas flutuantes do Editor. Inclui preferências locais independentes nas configurações do Foundry, minimizar/restaurar sem destruir ApplicationV2, barra de tarefas, maximização, redimensionamento por bordas e cantos, foco/empilhamento e persistência de geometria por ficha. O perfil Tiling permite encaixe em metades e quadrantes, sem redistribuição automática de todas as janelas. A PR #317 passou com 181/181 arquivos de teste e validação de pacote; a homologação visual e funcional em Foundry VTT 14.360 continua pendente.

## Build 1.0.0.263 — padronização e reconstrução dos menus do Editor

A build candidata 1.0.0.263 integra a padronização de tokens, abas, campos, títulos, popups e estados interativos, além da reorganização estrutural dos painéis Organização, Configurações, Estrutura de Dados, Propriedades, Comportamento e Aparência Global. O seletor de propriedades foi consolidado e o bloco histórico do inspector foi movido para a fundação dos painéis; as camadas antigas restantes de Propriedades continuam documentadas para consolidação após validação visual. A branch reportou 179/179 arquivos de teste aprovados e `validate-package` com saída 0. A primeira CI pós-merge identificou referências antigas de versão no README, corrigidas nesta atualização. O pacote depende de nova validação e publicação oficial. A homologação manual no Foundry VTT 14.360 continua pendente.
## Build 1.0.0.261 — consolidação da Biblioteca em preparação

A build em preparação (`system.json` 1.0.0.261, não publicada) reúne a limpeza de CSS, a revisão funcional da Biblioteca com testes de comportamento e correções de integração (pastas, abas, backup, filtros). A 1.0.0.260 já está publicada; a homologação no Foundry VTT 14.360 continua pendente. Detalhes em `docs/NEXUS_LIBRARY_CONSOLIDATION_REPORT_2026-12-19.md`.

## Build 1.0.0.260 — preparação integrada para homologação

A build em preparação consolida as correções de Biblioteca, menus e layout da linha 1.0.0.259 e a correção de migração de perícias legadas integrada pela PR #311. A migração combina dados legados e canônicos, mantém a precedência dos campos canônicos e recupera campos ausentes no registro canônico, com teste de regressão dedicado. A CI da integração na main aprovou 151 de 152 arquivos de teste; o único arquivo pendente era a consistência documental, pois esta visão ainda não mencionava a versão atual. A preparação 1.0.0.260 atualiza a numeração para não reutilizar a referência versionada v1.0.0.259. O manifesto público permanece em 1.0.0.258 até publicação oficial e confirmação do pacote. A homologação visual e funcional manual no Foundry VTT 14.360 continua obrigatória.

## Build 1.0.0.258 — restauração das colunas da Biblioteca e correção dos painéis

A Biblioteca recupera a distribuição horizontal de desktop: navegação e Inspector possuem larguras independentes próximas de 200px, enquanto a área de recursos recebe o espaço restante. Os tokens históricos e atuais da navegação são sincronizados, dimensões persistidas fora dos limites são normalizadas e os divisores de redimensionamento são mantidos. Em janelas estreitas, o Inspector passa para uma faixa inferior. As janelas flutuantes voltam ao contrato fixo de 400 × 600 e suas opções são recriadas como objetos mutáveis antes da construção por ApplicationV2. CI e construção do pacote são gates automatizados; a homologação visual e funcional manual no Foundry VTT 14.360 ainda é necessária.

## Build 1.0.0.257 — correção de inicialização e interação da Biblioteca

A aplicação principal da Biblioteca agora clona profundamente os padrões de ApplicationV2 antes de mesclar suas opções, preservando a configuração imutável do Foundry. A barra de comandos deixa de usar rolagem horizontal que recortava menus suspensos; passa a permitir quebra de linha, mantém o overflow visível e recebe uma camada própria acima do Explorer. Foram adicionados contratos de regressão para a clonagem das opções e para a apresentação dos menus. A validação automatizada não substitui a homologação visual e funcional manual no Foundry VTT 14.360.

## Build 1.0.0.256 — restauração do Explorer e correção das janelas

A Biblioteca foi reestruturada com base no contrato do Explorer V2 presente no histórico estável da versão 1.0.0.176. O shell externo agora possui linhas próprias para abas, navegação, comandos, filtros e workspace; o corpo interno organiza navegação, conteúdo e Inspector em colunas separadas. Em janelas estreitas, a navegação se adapta e o Inspector passa para uma faixa inferior. A criação de janelas de painéis também foi corrigida: os padrões congelados de ApplicationV2 são clonados profundamente antes da mesclagem das dimensões. A validação automatizada cobre esses contratos; a homologação visual manual no Foundry 14.360 ainda é necessária.

## Build 1.0.0.255 — correção estrutural da Biblioteca e padronização dos menus

A build 1.0.0.255 corrige a regressão estrutural do Explorer da Biblioteca. O shell retorna a uma grade explícita, evitando a combinação conflitante entre um contêiner flexível vertical e posicionamentos de grid. Em larguras normais de desktop, a navegação, a área de recursos e o Inspector permanecem lado a lado; em viewports estreitas, o Inspector é movido para um painel inferior acessível. Os menus de criação e de ações recebem garantias de camada e interação, enquanto os menus flutuantes preservam grades e grupos de ações horizontais sem alterar a organização vertical intencional dos formulários. Foram adicionados contratos de regressão. A homologação manual no Foundry VTT 14.360 permanece necessária.

## Build 1.0.0.254 — modernização da ficha e consolidação arquitetural

A build 1.0.0.254 integra a modernização incremental dos menus e editores, com Inspector contextual, busca de hierarquia, propriedades e comportamentos, diagnósticos de configuração, sequência de ações, resumo estrutural e conflitos de atalhos. A reorganização arquitetural separa serviços da Biblioteca e propriedades do Actor, fortalece a serialização das gravações e o ciclo de vida da ficha, preservando a fachada pública `game.nexus.*`, IDs, aliases, caminhos e formatos persistidos. A edição de recursos do Inspector agora atualiza a prévia visual imediatamente, mantém a persistência serializada e descarrega edições pendentes no blur e no teardown. PRs #301 e #302 foram integradas à main. CI: 121/121 arquivos de sintaxe e 127/127 arquivos de teste aprovados; construção do pacote aprovada. A homologação manual no Foundry VTT 14.360 permanece necessária e não é declarada concluída.

## Build 1.0.0.253 — continuidade das bordas do Canvas

A build 1.0.0.253 refina a continuidade visual do Canvas por meio de intervalos geométricos exatos entre superfícies. Contatos parciais e junções em T mascaram somente os trechos compartilhados, mantendo intactas as partes externas das bordas. O contato entre membros e molduras de grupos é tratado separadamente, preservando a moldura do grupo como quadro externo. A apresentação das máscaras pertence ao CSS base e não depende da ativação do Design System. O formato persistido, as dimensões, as posições, os IDs e o hit-testing não são alterados. CI, regressões automatizadas e construção do pacote foram aprovadas; a homologação visual e funcional manual no Foundry VTT 14.360 continua necessária.

## Build 1.0.0.252 — padronização visual e comportamentos

A build 1.0.0.252 estabelece uma fundação visual compartilhada para os menus da ficha, Biblioteca e Estúdio de Aparência. Os controles comuns passam a compartilhar tokens de espaçamento, tipografia, superfícies, campos, abas, separadores e foco, sem impor o mesmo layout a ferramentas com funções diferentes. Botões compactos e controles acessíveis apenas por ícone são preservados. O construtor de comportamentos recebe melhorias na criação, no estado vazio e na inserção de comportamentos salvos, mantendo o motor e o formato persistido existentes. Não há alteração nas regras do NEXUS RPG. A CI e a construção do pacote foram aprovadas; a homologação manual no Foundry VTT 14.360 continua necessária antes de considerar a experiência integralmente confirmada.

## Build 1.0.0.251 — menus, comportamentos e acessibilidade

A build 1.0.0.251 reorganiza o editor de comportamentos em cartões expansíveis, mantendo o modelo e o motor de execução existentes. Os menus contextuais passam a usar o documento e a janela que originaram o evento, e os atalhos das janelas flutuantes são vinculados ao contexto de navegador correto. O Estúdio de Aparência recebe navegação por teclado nas abas, com setas e Home/End, foco móvel e sem alterar a estrutura visual existente. Os contratos automatizados foram ampliados. A build não altera regras de RPG nem o formato persistido dos personagens. A release estável v1.0.0.251 foi publicada, o asset nexus.zip foi confirmado e o manifesto estável foi sincronizado pelo workflow oficial. A homologação visual e funcional manual no Foundry VTT 14.360 permanece necessária antes de considerar a experiência integralmente confirmada.

## Build 1.0.0.250 — Canvas, menus minimalistas e abas da Biblioteca

A build 1.0.0.250 reúne três frentes integradas. No Canvas, refina a detecção de contatos geométricos, reduz falsos positivos, considera superfícies de grupos e diferencia contenção de adjacência; o highlight permanece restrito à cor da borda existente. Nas janelas de ferramentas, padroniza a dimensão-base em 400 × 600 px, com limites de viewport e sem redimensionamento manual, além de corrigir a rolagem. A Biblioteca recebe adaptação compacta e abas com navegação minimalista, sublinhado de estado ativo e foco visível. As alterações preservam serviços, persistência, dados dos personagens e regras de RPG. CI e construção do pacote são gates automatizados; a homologação visual e funcional manual no Foundry VTT 14.360 permanece necessária.

## Build 1.0.0.249 — cantos conectados e seleção sem contorno externo

A build 1.0.0.249 reforça o cálculo e a aplicação visual dos cantos retos em contatos de borda, junções em T e encontros canto-a-canto. A camada final de CSS assegura que os cantos detectados não voltem a ser arredondados por regras legadas. O highlight de seleção substitui somente a cor da borda normal, sem outline deslocado, halo, sombra externa ou alteração de espessura. Foram adicionados testes automatizados de geometria e do contrato visual. Não há alteração em dados persistidos ou estrutura dos grupos. A homologação manual no Foundry VTT 14.360 permanece necessária.

## Build 1.0.0.248 — grupos sem resize e menus padronizados

A build 1.0.0.248 remove as alças e os caminhos de redimensionamento de grupos por mouse e teclado. Grupos continuam selecionáveis e movimentáveis; o redimensionamento dos componentes permanece intacto. A barra lateral deixa de usar agrupadores e divisórias decorativas, e os menus contextuais adotam uma apresentação unificada. A geometria, a hierarquia e os dados persistidos dos grupos são preservados. A publicação depende da CI e da confirmação do pacote; a homologação manual no Foundry VTT 14.360 permanece pendente.

## Build 1.0.0.247 — navegação lateral do Canvas (publicada)

A build 1.0.0.247 reorganiza os sete destinos da barra lateral em três grupos semânticos, melhora dimensões, estados ativos, foco e acessibilidade dos botões, mantém a navegação de páginas/layouts na lateral direita e preserva a ficha como Canvas independente, sem menus gerais na sua superfície. Nenhum painel, chave, serviço ou dado persistido foi removido. A CI, a construção do pacote, a release `v1.0.0.247`, a confirmação do asset `nexus.zip` e a sincronização do manifesto estável foram concluídas pelo workflow oficial. A homologação visual e funcional manual no Foundry VTT 14.360 permanece pendente.

## Build 1.0.0.246 — integridade estrutural e gestos do Canvas (publicada)

A build 1.0.0.246 consolida a duplicação de hierarquias completas, a preservação de grupos vazios e o remapeamento de referências, além de corrigir a restauração da seleção estrutural no histórico. Os gestos do Canvas passam a pertencer ao ponteiro que os iniciou; o cancelamento restaura tanto a geometria dos cartões quanto os registros de grupos e quadros fixos alterados em memória, sem salvar estados parciais. A CI, a construção do pacote, a release `v1.0.0.246`, a confirmação do asset `nexus.zip` e a sincronização do manifesto estável foram concluídas pelo workflow oficial. A homologação manual no Foundry VTT 14.360 continua pendente.

## Build 1.0.0.245 — hierarquia visual e painel de camadas do Canvas

A build 1.0.0.245 estabelece `rootOrder` e `childOrder` como fonte da ordem visual do Canvas, preservando a leitura de layouts legados por `z` e `stackOrder`. A árvore de Organização permite reordenar componentes e grupos entre irmãos e mover subárvores por arrastar e soltar. Operações estruturais recusam identidades duplicadas, propriedade ambígua e ciclos. O painel distingue estados próprios de estados herdados e evita controles locais sem efeito; componentes agrupados herdam bordas do grupo quando não possuem personalização explícita. A CI, a construção do pacote, a release `v1.0.0.245`, a confirmação do asset `nexus.zip` e a sincronização do manifesto estável foram concluídas pelo workflow oficial. A homologação funcional e visual manual continua pendente no Foundry VTT 14.360.

## Build 1.0.0.244 — agrupamento hierárquico e menu Adicionar

A build 1.0.0.244 normaliza a seleção visual do Canvas em unidades estruturais. Quando todos os componentes descendentes de um grupo são selecionados, o grupo passa a ser reconhecido como unidade; quando dois grupos irmãos estão completamente selecionados, ambos podem ser reunidos sob um novo grupo-pai, preservando a hierarquia existente. Seleções parciais continuam movimentando somente os componentes escolhidos. O painel Organização também passa a oferecer **Adicionar card** e **Adicionar grupo**. A CI aprovou os testes automatizados e a construção do pacote; a homologação funcional e visual ainda depende de teste manual no Foundry VTT 14.360.

## Build 1.0.0.243 — preservação da seleção em painéis flutuantes

A 1.0.0.243 corrige a limpeza prematura da seleção do Canvas ao interagir com controles das janelas ApplicationV2 e dos menus de contexto portados para fora da raiz DOM da ficha. O listener global de `pointerdown` agora reconhece a identidade de proprietário das janelas (`data-nexus-floating-for`) e dos menus de contexto (`data-nexus-sheet-interaction-owner`), preservando a seleção somente para a ficha correspondente. Isso permite que o handler de comandos, como `Agrupar seleção`, leia os cartões e grupos selecionados antes de qualquer limpeza. Foi acrescentada uma regressão automatizada para esse contrato. A CI, os testes automatizados, a construção do pacote, a publicação da release v1.0.0.243, a confirmação do asset `nexus.zip` e a sincronização do manifesto foram concluídas. A homologação manual no Foundry VTT 14.360 permanece pendente.

## Build 1.0.0.242 — transações estruturais de movimentação e desagrupamento

A 1.0.0.242 elimina caminhos legados que alteravam apenas a propriedade dos nós sem reescrever a ordem mista persistida. A movimentação em lote agora usa uma transação única para grupos e componentes, atualizando os pais de origem, o destino, `rootOrder` e `childOrder`. O desagrupamento também passa a reconstruir a árvore preservando a posição dos filhos e tratando grupos selecionados dentro de níveis intermediários não selecionados. A validação automatizada, a construção do pacote, a publicação da release v1.0.0.242, a confirmação do asset `nexus.zip` e a sincronização do manifesto foram concluídas. A homologação manual no Foundry VTT 14.360 permanece pendente.

## Build 1.0.0.241 — seleção estrutural de grupos vazios e múltiplos

A 1.0.0.241 corrige uma lacuna da camada de interação que permanecia mesmo com a transação estrutural de agrupamento da 1.0.0.240: grupos vazios eram removidos da seleção por não possuírem descendentes, e o estado de interação armazenava somente um grupo selecionado. A nova seleção mantém um conjunto de identidades de grupos, permite selecionar grupos vazios e alternar múltiplos grupos na árvore e no Canvas. A operação de agrupamento existente recebe essas identidades sem alterar o modelo persistido. A CI, a construção do pacote, a release v1.0.0.241, a confirmação do asset `nexus.zip` e a sincronização do manifesto foram concluídas. A homologação manual no Foundry VTT 14.360 permanece pendente.

## Build 1.0.0.240 — integridade da criação de grupos do Canvas

A 1.0.0.240 corrige o agrupamento de seleções mistas de grupos e componentes. A transação estrutural preserva subárvores, normaliza seleções que incluem ancestrais e descendentes, transfere apenas componentes diretos e reescreve `rootOrder`/`childOrder` para remover referências obsoletas e manter a posição dos irmãos. Foram adicionadas regressões para grupo vazio com componente solto, agrupamento sob o mesmo pai, seleção redundante e preservação dos dados de origem. A primeira execução do workflow falhou nos contratos de sincronização de versão/manifesto antes da construção do pacote; a publicação 1.0.0.240 não foi confirmada. A homologação manual no Foundry VTT 14.360 continua pendente.

## Build 1.0.0.239 — correção da identificação do painel flutuante

A 1.0.0.239 corrige a causa do comando Novo grupo não responder quando o painel Organização é transferido para uma janela ApplicationV2 independente. A janela agora identifica no DOM a ficha proprietária, permitindo ao listener delegado reconhecer controles portados. A regressão automatizada verifica esse vínculo. A CI, a suíte de regressão e a construção do pacote foram aprovadas. A homologação manual no Foundry VTT 14.360 continua pendente.

## Build 1.0.0.238 — correção do comando Novo grupo

A 1.0.0.238 corrige o acionamento do controle de criação de grupos com listener delegado, para que a ação continue acessível quando o painel de organização estiver fora da raiz DOM original da ficha. A operação mantém o mesmo método transacional e o mesmo modelo de dados; falhas agora são registradas e comunicadas pela interface. Os testes automatizados e a construção do pacote passaram. A homologação visual e funcional dentro do Foundry VTT 14.360 permanece pendente.

## Build 1.0.0.237 — primeira etapa da nova hierarquia do Canvas

A versão estável 1.0.0.237 introduz uma árvore organizacional mista para grupos, subgrupos e componentes, incluindo ordenação persistida, criação de grupos vazios, drag-and-drop hierárquico, remapeamento de referências ao importar layouts e respeito à ordem mista nos layouts automáticos. A entrega é incremental: agrupamento/desagrupamento em lote, duplicação completa de subárvores, migração integral da Biblioteca, histórico estrutural e substituição do renderer ainda não foram concluídos. CI e homologação manual no Foundry VTT 14.360 são gates distintos; a validação visual no cliente permanece pendente.

## Build 1.0.0.236 — agrupamento e destaque de seleção do Canvas

A versão 1.0.0.236 integra a PR #266: a criação de grupos não infere a seleção de um grupo proprietário apenas porque todos os seus componentes foram selecionados; somente grupos explicitamente selecionados são promovidos como filhos estruturais. A borda dos componentes selecionados recebe destaque visível, inclusive dentro de grupos. CI, testes automatizados, construção do pacote, release, asset `nexus.zip` e sincronização do manifesto foram confirmados. A homologação funcional e visual no Foundry VTT 14.360 ainda precisa ser executada manualmente.

## Build 1.0.0.235 — estado herdado e interações de grupos

A build 1.0.0.235 acrescenta a resolução canônica de bloqueio/ocultação próprios e herdados para grupos e componentes, apresenta os estados efetivos na árvore de camadas, aplica a herança às superfícies de grupos aninhados e limpa o estado transitório do Canvas em caminhos de seleção sem gesto. O renderer de produção permanece plano e não há migração de dados persistidos. A CI, a construção do pacote, a release v1.0.0.235, o asset `nexus.zip` e a sincronização do manifesto foram confirmados. A homologação funcional e visual no Foundry VTT 14.360 continua obrigatória.

## Build 1.0.0.234 — modernização hierárquica do Canvas

A main integra as correções de integridade da hierarquia, interações, reparentamento em lote, ordenação estrutural/visual e histórico do Canvas. Operações de camada em componentes agrupados abrangem a subárvore do grupo proprietário; a mesclagem de snapshots preserva reordenações explícitas e o Undo/Redo é serializado diante de gravações pendentes. O renderer de produção permanece plano, sem reintroduzir containers DOM. A versão 1.0.0.234 foi publicada após aprovação da CI, construção do pacote e confirmação do asset. A build está disponível para homologação manual no Foundry VTT 14.360; a publicação não significa que os testes funcionais dentro do Foundry já foram concluídos.


## Atualização 1.0.0.232 — recuperação da renderização do Canvas

A tentativa de converter grupos em containers DOM na versão 1.0.0.231 foi revertida por causar desaparecimento e intermitência dos componentes. O renderer estável mantém cards como filhos diretos do Canvas e desenha as superfícies dos grupos separadamente. Não há migração dos dados dos personagens. Containers DOM reais continuam como objetivo futuro, condicionado a um modelo explícito de coordenadas, camadas, clipping e interação hierárquica.

## Versão 1.0.0.230 — Correções integradas dos grupos do Canvas

A 1.0.0.230 integra os guardas de interação nos modos efetivos, conecta o gesto de movimentação coletiva, unifica os renderizadores de grupos, calcula limites a partir da geometria atual sem mutar dados persistidos e preserva cores e bordas dos componentes agrupados. A versão está sendo preparada para instalação e homologação prática no Foundry VTT 14.360. CI e build automatizado são gates de publicação, não substituem o teste funcional manual. O checkpoint funcional confirmado permanece em 1.0.0.70.

## Versão 1.0.0.229 — Estabilidade dos grupos aninhados

A 1.0.0.229 amplia a correção dos grupos do Canvas: elimina o caminho que substituía o layout normalizado por dados brutos, preserva a primeira identidade em colisões de IDs, torna o empilhamento das superfícies independente do z-index dos componentes e corrige a seleção das raízes ao colar composições. Os workflows automatizados e a construção do pacote são gates obrigatórios. A homologação funcional no Foundry VTT 14.360 permanece pendente; o checkpoint funcional confirmado permanece em 1.0.0.70.

## Build em preparação — 1.0.0.227

A 1.0.0.227 corrige o menu contextual para preservar grupos e componentes avulsos já selecionados. A seleção só é substituída quando o alvo não pertence à seleção atual. Os testes automatizados cobrem a preservação da seleção, mas a homologação funcional no Foundry VTT 14.360 permanece pendente. O checkpoint funcional confirmado permanece em 1.0.0.70.

## Build em preparação — 1.0.0.226

A 1.0.0.226 corrige a perda da identidade dos grupos durante seleção múltipla por Ctrl/Cmd+clique, evitando que grupos selecionados sejam tratados como conjuntos de componentes avulsos ao executar agrupamento misto. CI, construção do pacote e publicação oficial são gates obrigatórios. A homologação visual e funcional no Foundry VTT 14.360 permanece pendente. O checkpoint funcional confirmado permanece em 1.0.0.70.

## Build em preparação — 1.0.0.225

A 1.0.0.225 prepara a hierarquia visual contextual de grupos aninhados: bordas internas ocultas por padrão, inspeção limitada aos componentes diretamente pertencentes ao grupo selecionado e preservação das superfícies próprias dos subgrupos. A CI, a construção do pacote e a publicação oficial são gates obrigatórios. A homologação visual e funcional no Foundry VTT 14.360 permanece pendente, especialmente para três níveis de grupos, seleção, agrupamento/desagrupamento e persistência. O checkpoint funcional confirmado permanece em 1.0.0.70.

## Build em preparação — 1.0.0.224

A 1.0.0.224 reúne correções de continuidade das bordas do Canvas sem ocultar os lados dos componentes em contato, preservação das cores configuradas durante a seleção e ajustes de disponibilidade e captura do alvo do comando Desagrupar para grupos aninhados. Também restaura o destaque de foco da busca da Biblioteca. A publicação depende da CI, da construção/verificação do pacote e do workflow oficial. A homologação visual e funcional no Foundry VTT 14.360 permanece pendente; o checkpoint funcional confirmado continua em 1.0.0.70.

## Versão em preparação — 1.0.0.223

A 1.0.0.223 reúne correções de divisórias internas dos grupos, reatividade do observador de bordas, normalização das relações pai/filho na renderização e aplicação do tema de containers às superfícies de grupos e membros. Os modos de organização já são aplicados durante a normalização dos layouts; esta revisão preserva esse fluxo. A homologação visual e funcional no Foundry VTT 14.360 permanece pendente.

## Versão publicada — 1.0.0.222

A 1.0.0.222 corrige a captura da seleção contextual e a composição de grupos, preserva subgrupos e ajusta os cantos de ambos os componentes de forma independente, incluindo contatos diagonais. A validação automatizada, a construção do pacote, a release oficial, o asset `nexus.zip` e a sincronização do manifesto estável foram confirmados pelo workflow 48393848191. A homologação visual e funcional no Foundry VTT 14.360 permanece pendente.

## Versão publicada — 1.0.0.220

A 1.0.0.220 amplia a revisão do Canvas: o cálculo atribui os ajustes de cantos ao componente receptor, contatos parciais são representados por segmentos, componentes independentes recebem destaque de seleção e a seleção de grupos é separada da seleção contextual de componentes. A borda compartilhada dos membros de grupos mantém o mesmo contrato em Padrão e Edição, com exceções para personalizações explícitas. A validação automatizada, a construção do pacote, a release `v1.0.0.220`, o asset `nexus.zip` e a sincronização do manifesto estável foram confirmados pelo workflow 48317384791. A homologação visual e funcional no Foundry VTT 14.360 permanece pendente.

## Versão em preparação — 1.0.0.218

A 1.0.0.218 prepara as correções da PR #230 para seleção explícita e múltipla de grupos, sincronização dos estados visuais do Canvas e cantos conectados em componentes agrupados. A seleção individual de todos os membros não promove automaticamente o grupo; referências de grupos que deixam de existir no layout ativo são descartadas. A validação automatizada, a suíte de regressão e a construção/verificação do pacote foram aprovadas após a integração na `main`, no workflow 48219337194. A homologação funcional no Foundry VTT 14.360 permanece pendente. O manifesto estável continua na 1.0.0.217 até que a release e o asset `nexus.zip` sejam confirmados pelo workflow oficial.

## Versão em preparação — 1.0.0.217

A 1.0.0.217 integra a estabilização do Canvas da PR #226: gestos passam a pertencer ao ponteiro que os iniciou, o desagrupamento respeita a seleção explícita e preserva subgrupos, e os contatos de bordas/cantos são atualizados durante movimentos por ponteiro e teclado. Foram adicionadas regressões para esses contratos. Os workflows automatizados e a construção/verificação do pacote passaram na candidata. A build é destinada à validação manual no Foundry VTT 14.360; os fluxos afetados ainda não estão homologados no cliente real. O manifesto estável permanece na última versão publicada até a confirmação do asset da nova release pelo workflow oficial.

## Versão atual do pacote — 1.0.0.216

A 1.0.0.216 revisa a seleção e a geometria do Canvas: superfícies de grupos também participam do cálculo de contatos; cantos não conectados permanecem arredondados em junções parciais; a seleção de um grupo não revela bordas individuais de todos os seus membros; e a seleção de um componente destaca o membro e os limites relacionados. A cascata CSS dos membros de grupo foi consolidada para remover regras duplicadas e conflitos de precedência. A CI, a suíte de regressão e a construção do pacote são gates obrigatórios; a validação visual e funcional no Foundry VTT 14.360 permanece pendente.

## Candidata — 1.0.0.185

A candidata corrige a área clicável das abas da Biblioteca e restringe os estados visuais genéricos de seleção aos controles interativos. Os testes automatizados e o empacotamento são gates de CI; a validação visual/funcional no Foundry VTT 14.360 continua obrigatória antes da publicação. A versão estável permanece 1.0.0.184 até a integração e a publicação oficial.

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


## Atualização da implementação — 1.0.0.231

O Canvas passou a representar grupos como containers DOM hierárquicos que abrigam componentes diretos e subgrupos. Para compatibilidade, os elementos continuam usando coordenadas do plano global do Canvas; coordenadas locais, clipping e quadros independentes permanecem etapas futuras. A validação no Foundry VTT real continua obrigatória.
