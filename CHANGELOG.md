## 1.0.0.210 — Candidato de validação do Canvas

- Isola os listeners do modo de uso e encerra gestos incompletos com rollback de geometria, seleção e histórico.
- Consolida a superfície compartilhada dos grupos e os realces de seleção sem reintroduzir bordas individuais.
- Mantém observadores geométricos sincronizados durante inserção, remoção e encerramento do Canvas.
- Preserva vínculos internos ao copiar, colar e duplicar composições completas.
- Amplia o Testing Bridge para cobrir histórico, undo/redo, molduras manuais, `layoutOrigin`, vínculos e reordenação de camadas.
- CI: 122/122 arquivos de teste e 110/110 scripts aprovados; ZIP candidato validado e anexado à execução do workflow.
- **Candidato não publicado.** A validação visual/funcional ainda precisa ser executada no Foundry VTT 14.360 em mundo descartável.

## 1.0.0.209 — Estabilização de grupos do Canvas

- Corrige a persistência das molduras manuais: salvar o Canvas usa o mapa canônico de molduras, preservando dimensões manuais e incluindo molduras manuais de subgrupos nos limites de grupos superiores automáticos.
- Impede mover ou redimensionar um grupo superior quando ele contém um subgrupo bloqueado, inclusive por teclado.
- Limpa o estado temporário de gesto quando uma ação não inicia arraste; cliques secundários não iniciam gestos de movimento.
- Distingue a seleção do grupo completo da seleção de um membro, preservando uma superfície visual contínua sem divisórias individuais entre os componentes do grupo.
- Mantém o modelo persistido `parentGroupId` + `componentIds`, sem migração de dados ou alteração dos documentos dos personagens.
- CI aprovada: 118/118 arquivos de teste e 110/110 scripts sem erros de sintaxe; pacote `nexus.zip` publicado na Release v1.0.0.209, asset confirmado e `manifest.json`/`system.json` sincronizados. A validação visual/funcional manual desta versão ainda está pendente no Foundry VTT 14.360; o último checkpoint funcional confirmado permanece em 1.0.0.192.

## 1.0.0.208 — Recuperação do Canvas e dos painéis

- Reconstrói a ficha a partir da base funcional 1.0.0.192, sem reverter indiscriminadamente os módulos atuais do sistema.
- Reintegra os painéis ApplicationV2 independentes, Inspector, navegação de ferramentas, seletor de propriedades e listeners especializados.
- Restaura o editor de Comportamento e seus renderizadores de fluxos, gatilhos, condições e ações.
- Mantém as melhorias de grupos e subgrupos que foram reaproveitadas e cobertas: hierarquia, molduras aninhadas/manuais, redimensionamento, bloqueios, seleção e persistência.
- Ajusta a edição do Canvas ao modo Aparência, que é o modo que ativa os listeners de edição nesta ficha recuperada.
- Restaura os cinco cenários Playwright de Canvas e mantém os dois cenários de painéis; a suíte automatizada de CI passou em 118/118 arquivos de teste.
- Atualiza a checklist de validação para Foundry VTT 14.360, incluindo painéis, Inspector, Comportamento e isolamento entre fichas.
- A validação visual/funcional manual desta versão ainda está pendente no Foundry VTT 14.360. A execução do Playwright em um mundo descartável e a inspeção visual continuam necessárias; CI e empacotamento não substituem essa etapa.
- A publicação estável e a sincronização do manifesto dependem da confirmação do pacote pela Release correspondente.

## 1.0.0.207 — Grupos e subgrupos do Canvas

- Unifica a resolução das molduras de grupos e subgrupos entre composição de layouts, renderização, alinhamento, arraste, redimensionamento e teclado.
- Faz a moldura automática do grupo superior considerar as molduras manuais visíveis dos subgrupos; subgrupos ocultos não ampliam os limites visíveis.
- Mantém as molduras manuais dos subgrupos sincronizadas ao mover o grupo superior, sem alterar a geometria interna dos componentes além do deslocamento correspondente.
- Impede que componentes bloqueados sejam deslocados indiretamente por seleção múltipla; a regra é consistente entre mouse e teclado.
- Preserva fundo, borda e raio personalizados dos componentes durante a seleção, que altera somente o contorno.
- Atualiza a especificação do Canvas e os cenários do harness Playwright para grupos aninhados, molduras manuais, bloqueios, ocultação e persistência.
- CI da PR #205: 109/109 arquivos de teste aprovados; validação automatizada do pacote e contratos de arquitetura aprovados na revisão.
- A validação visual/funcional manual desta versão ainda está pendente no Foundry VTT 14.360; a validação Playwright real exige um mundo descartável.
- Último checkpoint funcional confirmado: 1.0.0.192.

## 1.0.0.206 — Recuperação do Canvas e estabilização da navegação

- Restaura a folha de estilos do Canvas a partir da base publicada 1.0.0.204, reaplicando apenas os ajustes visuais necessários para seleção, grupos e alças.
- Recupera os trilhos laterais em um portal fixo no viewport, fora da área desenhável e dos limites de recorte da janela da ficha.
- Preserva os elementos originais movidos para o portal e restaura suas posições ao encerrar ou reconstruir a navegação.
- Corrige o ciclo de vida dos listeners de seleção e do portal, removendo eventos com a mesma referência e abortando listeners ao limpar a interface.
- Mantém seleção por contorno, sem recolorir fundos, textos ou ícones; grupos continuam com superfície compartilhada e sem divisórias internas.
- Mantém molduras independentes, hierarquia de grupos, subgrupos, movimentação e redimensionamento; as alças permanecem funcionais e discretas.
- Não altera schemas, IDs persistidos, dados de Actor, layouts ou mecânicas.
- CI Validate NEXUS e validação/empacotamento do pacote aprovados antes da integração.
- Validação visual/funcional manual no Foundry VTT 14.360 permanece pendente; a publicação não representa aprovação manual.
- Último checkpoint funcional confirmado: 1.0.0.192.

## 1.0.0.205 — Trilhos laterais, seleção e superfícies de grupos

- Reposiciona o portal dos controles laterais dentro da janela da ficha Foundry, com posicionamento relativo à própria aplicação.
- Preserva e restaura os nós originais dos controles movidos para os trilhos durante o ciclo de renderização e fechamento da ficha.
- Simplifica o destaque de seleção para contorno, distinguindo a seleção de um componente da seleção da superfície de um grupo.
- Unifica visualmente os membros de grupos, removendo bordas e fundos individuais para evitar divisórias internas.
- Amplia o cálculo de contatos geométricos para considerar componentes soltos e superfícies de grupos, inclusive grupos aninhados.
- Adiciona regressões para restauração dos nós de navegação, seleção, grupos e contatos de borda/canto.
- A validação automatizada e a construção do pacote desta versão são verificadas pelo workflow antes da integração e publicação.
- A validação visual/funcional manual ainda está pendente no Foundry VTT 14.360; a publicação não representa confirmação de estabilidade funcional.

## 1.0.0.204 — Correção da seleção nas ações do Canvas

- Corrige a limpeza prematura da seleção ao clicar nos controles flutuantes de Agrupar/Desagrupar da própria ficha.
- Associa o menu contextual à ficha que o abriu, preservando a seleção durante as ações de copiar, agrupar, desagrupar e demais comandos dependentes dos componentes selecionados.
- Mantém o comportamento de limpeza para cliques externos e para controles pertencentes a outras fichas.
- Corrige o alvo e o nome do evento usado para atualizar os contatos conectados após mudanças de seleção.
- Adiciona testes de regressão para os limites de interação, isolamento entre fichas e preservação da seleção.
- Não altera o modelo persistido de layouts, componentes, grupos ou dados do Actor.
- A validação visual/funcional manual desta versão ainda está pendente no Foundry VTT 14.360.

## 1.0.0.203 — Correções dos controles e contatos do Canvas

- Adiciona controles flutuantes de Agrupar e Desagrupar no modo Configuração, conectados às operações reais da ficha e sincronizados com a seleção.
- Corrige a resolução do contêiner usado para posicionar os controles flutuantes.
- Preserva as cores originais dos cards, ícones e textos durante a seleção, usando destaque estrutural discreto.
- Restaura o cálculo de contato entre cantos e bordas para componentes soltos, componentes do mesmo grupo direto e superfícies de grupos.
- Retifica somente os cantos que efetivamente tocam outro canto ou uma borda; contatos laterais são tratados separadamente.
- Reforça a precedência dos cantos conectados sobre os estados de hover e seleção.
- Documenta o comportamento e adiciona testes de regressão para contatos geométricos, isolamento entre grupos e estilos.
- CI, suíte automatizada e construção do pacote aprovadas. A validação visual/funcional manual ainda depende de teste no Foundry VTT 14.360.

## 1.0.0.202 — Correções do Canvas e dos grupos hierárquicos

- Restaura as ações completas do menu contextual universal do Canvas: recortar, copiar, colar, criar card, agrupar, criar vínculo, desagrupar, duplicar, ordenar camadas, bloquear/ocultar e excluir.
- Reforça o fluxo de grupos aninhados com o modelo canônico `parentGroupId` e `componentIds`, sem estrutura paralela de filhos.
- Agrupar uma seleção que contenha um subgrupo completo preserva esse subgrupo como filho do novo grupo.
- Desagrupar remove somente o nível selecionado e preserva componentes, subgrupos e relações restantes.
- Mantém movimento de grupo sobre todos os descendentes e redimensionamento independente da moldura.
- Mantém os modos Padrão e Configuração no menu nativo da ficha, grade e trilhos flutuantes na configuração e cards sem divisória no cabeçalho.
- Amplia os contratos automatizados para o menu contextual e o fluxo hierárquico.
- CI, testes de regressão, validação do pacote e construção do ZIP aprovados. A validação visual/funcional manual desta versão ainda está pendente no Foundry VTT 14.360.

## 1.0.0.201 — Revisão da hierarquia de grupos e refinamento dos cards

- Remove a divisória entre o título e o conteúdo dos cards.
- Alinha a edição do Canvas ao modo Configuração, corrigindo gestos, seleção, movimentação e redimensionamento de grupos.
- Unifica a renderização inicial e a renderização após gestos, preservando superfícies, alças, estados herdados e estilos de grupos aninhados.
- Reforça a validação de reparenting para impedir ciclos e preserva subárvores quando vários grupos são movidos em conjunto.
- Mantém a seleção dos componentes ao mover múltiplos grupos e normaliza vínculos de grupo inconsistentes sem alterar o formato persistido.
- Preserva molduras manuais e origens de layout ao mover, copiar, duplicar e reutilizar composições hierárquicas pela Biblioteca.
- Corrige a aplicação de layouts aninhados para que molduras manuais e origens dos subgrupos acompanhem o grupo que os contém.
- Amplia os testes de hierarquia, composição, renderização compartilhada, modos do Canvas e operações com múltiplos grupos.
- A validação visual/funcional manual desta versão ainda está pendente no Foundry VTT 14.360; a publicação não será tratada como validação manual.

## 1.0.0.200 — Workspace modular, navegação e refinamento visual da ficha

- Reorganiza a ficha em torno de um Canvas central sem controles de navegação sobre os componentes.
- Adiciona trilho esquerdo para Biblioteca Universal, Camadas e Configurações, com painel lateral próprio.
- Adiciona trilho direito para alternar entre layouts independentes.
- Permite criar layouts e usar o menu contextual para renomear, alterar ícone, editar propriedades, duplicar e excluir layouts; o layout Principal é protegido.
- A duplicação regenera IDs de layout, componentes e grupos e remapeia relações internas conhecidas.
- Remove a antiga área independente de Aparência; tema, cores e tipografia passam a integrar Configurações/Design System.
- Preserva o formato persistido de layouts, componentes e grupos e as interações centrais do Canvas.
- Testes automatizados, validação do pacote e construção do ZIP aprovados pelo workflow de CI.
- Publicação autorizada para instalação e validação prática no Foundry VTT 14.360; a validação visual/funcional manual permanece pendente e não deve ser presumida pela publicação.

## 1.0.0.198 — Molduras independentes de grupos no Canvas

- Adiciona geometria manual persistente para a moldura dos grupos, com oito alças de redimensionamento.
- Redimensionar a moldura não altera a posição nem as dimensões dos componentes internos.
- Grupos existentes continuam com limites automáticos até que sua moldura seja redimensionada explicitamente.
- Movimento, limites do Canvas e alinhamento inteligente consideram a moldura independente.
- Ao mover um grupo principal, as molduras manuais de subgrupos aninhados acompanham os componentes.
- A cópia e a duplicação preservam a geometria manual e deslocam a moldura junto com a composição.
- As alças respeitam seleção explícita, bloqueios do grupo, dos ancestrais e dos componentes; também oferecem controle pelo teclado.
- Não exige migração de layouts nem altera schemas de Actor, IDs, flags ou dados mecânicos.
- Adiciona testes unitários e contratos automatizados para limites, persistência, preservação dos componentes e duplicação.
- CI, validação do pacote e integridade do ZIP aprovados. A validação visual/funcional manual desta versão ainda está pendente no Foundry VTT 14.360.

## 1.0.0.197 — Estabilização das interações do Canvas

- Reestrutura a criação de grupos em uma operação testável e sem mutação parcial do layout; trata corretamente grupos completos, grupos parciais e seleção mista.
- Preserva a seleção explícita de grupos, inclusive em menus contextuais e grupos aninhados.
- Corrige o desagrupamento para remover apenas o grupo selecionado, sem apagar acidentalmente seus ancestrais.
- Corrige cópia, colagem e duplicação para remapear IDs de componentes, grupos e relações hierárquicas.
- Preserva grupos ancestrais que ainda possuem subgrupos após exclusões de componentes.
- Corrige o cálculo dos limites de redimensionamento, mantendo a borda oposta e impedindo que componentes ultrapassem a área lógica do Canvas.
- Mantém dimensões de componentes na unidade de 10 px mesmo com o snap de posição desativado.
- Evita que guias inteligentes usem o próprio grupo do componente como alvo de alinhamento.
- Evita prévias conflitantes durante arraste da paleta e de documentos/Biblioteca.
- Limpa ResizeObserver e MutationObserver ao fechar a ficha e reduz cálculos redundantes em grupos grandes.
- Adiciona testes específicos de composição, hierarquia, remapeamento e limites geométricos.
- A validação automatizada e a validação visual/funcional manual no Foundry VTT 14.360 devem ser confirmadas antes de considerar a área integralmente validada.

## 1.0.0.196 — Canvas simplificado com Inspetor funcional

- Introduz apresentação temporária Canvas-only, ocultando a navegação de ferramentas e páginas sem remover layouts ou dados persistidos.
- Mantém o Inspetor de Propriedades como painel essencial: pode ser aberto pelo menu contextual e por duplo clique, permanece disponível durante a edição e fecha ao sair do modo de aparência.
- Bloqueia os painéis administrativos não expostos nesta etapa, sem eliminar seus módulos ou serviços.
- Preserva seleção, movimentação, redimensionamento, agrupamento, atalhos e persistência do Canvas.
- Validação automatizada do pacote e regressões executada no CI. A validação visual/funcional manual desta versão ainda está pendente no Foundry VTT 14.360.

## 1.0.0.195 — Limpeza de código legado da ficha

- Remove seletores CSS sem markup correspondente da antiga navegação lateral e da antiga rail de aparência.
- Remove estilos residuais das sidebars antigas, da navegação embutida e de painéis que já não existem.
- Atualiza nomes internos de helpers de foco e posicionamento para refletir a toolbar horizontal e os controles flutuantes atuais.
- Remove imports e dependências comprovadamente não utilizados, preservando dependências ainda consumidas por listeners filhos.
- Preserva a toolbar horizontal, a navegação de páginas à direita, os painéis ApplicationV2, a Biblioteca Universal, IDs, schemas, flags, APIs, layouts e dados persistidos.
- Mantém rotinas de migração necessárias à compatibilidade com fichas existentes.
- Validação automatizada aprovada: 107/107 arquivos de teste; validação do pacote e integridade do ZIP aprovadas.
- Validação visual/funcional manual no Foundry VTT 14.360 ainda pendente.

## 1.0.0.194 — Reconstrução da navegação e menus da ficha

- Substitui a navegação lateral por uma barra horizontal no topo do Workspace, preservando os seis painéis ApplicationV2 independentes e a Biblioteca Universal separada.
- Padroniza o Canvas lógico em 800 × 800 px para todas as fichas; layouts antigos são normalizados e telas menores utilizam rolagem, sem redimensionar a área de trabalho.
- Reconstrói a apresentação do Inspector, com distinção entre componente em foco, grupo selecionado, grupos vazios, grupos unitários e multisseleção.
- Reconstrói a árvore de Camadas com seleção persistente, hierarquia aninhada, recolhimento sem remoção do DOM, visibilidade e bloqueio locais/herdados.
- Corrige a ordenação Z e a movimentação de grupos aninhados, preservando a composição hierárquica e a seleção.
- Mantém handlers, serviços, contratos, IDs, flags, APIs, schemas e persistência existentes.
- Validação automatizada aprovada: 107/107 arquivos de teste; validação do pacote e construção do ZIP aprovadas.
- Publicação autorizada explicitamente pelo responsável do projeto para instalação e validação prática no Foundry VTT 14.360. A validação visual/funcional manual desta versão ainda está pendente; a publicação não deve ser interpretada como aprovação manual.
- Release oficial publicada: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.194; pacote: https://github.com/yottastrofficial-boop/Nexus/releases/download/v1.0.0.194/nexus.zip.
- SHA-256 do asset `nexus.zip`: `84e77c09b526ca5c1a1487f4bcdfd265c47bc8d5460c43e5ecc8c3a75a0f85ca`.
- Workflow oficial Validate and Release: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47621277606; Validate NEXUS: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47621277614. Ambos concluídos com sucesso; manifesto e metadados do pacote sincronizados após a confirmação do asset.

## 1.0.0.192 — Navegação da ficha e projeções de contexto

- Reconstrói os sete acessos de ferramentas da ficha como botões flutuantes individuais, sem trilho visual contínuo.
- Preserva o trilho direito, as abas de layout, a criação de páginas, os seis painéis ApplicationV2 independentes e a Biblioteca Universal como aplicação separada.
- Mantém a abertura contextual da Biblioteca Universal vinculada ao Actor da ficha atual.
- Extrai projeções de aliases, propriedades nativas, camadas, grupos e apresentação visual de componentes para um módulo dedicado, mantendo regras de domínio e persistência na ficha.
- Corrige a permanência indevida do estado visual ativo no botão de ferramenta após o fechamento do painel.
- Preserva IDs, schemas, flags, caminhos, layouts, dados persistidos, permissões e APIs existentes.
- PR #182 integrada à main; sintaxe 107/107, suíte 105/105, build e integridade do pacote aprovados.
- A ficha e os menus foram testados e aprovados pelo responsável do projeto no Foundry VTT 14.360 em 2026-12-06. Este checkpoint promove a versão funcionalmente confirmada para 1.0.0.192.

## 1.0.0.191 — Redesign dos sete painéis da ficha

- Reconstrói a apresentação dos seis painéis de ferramentas: Aparência, Propriedades, Camadas, Estrutura de dados, Configurações e Comportamento.
- Padroniza hierarquia visual, descrições contextuais, campos, seções, botões, foco e estados, mantendo o conteúdo organizado dentro das janelas de 400 × 600 px.
- Corrige a geometria interna dos contêineres ApplicationV2 para que mínimos locais não sejam somados ao cabeçalho e ultrapassem as dimensões externas definidas no registro.
- Mantém a Biblioteca Universal como aplicação independente de 900 × 600 px e harmoniza sua apresentação sem comprimi-la ao tamanho dos painéis laterais.
- Preserva IDs, atributos data-*, chaves de painel, eventos, seleção canônica, serviços, dados e persistência existentes.
- A PR #178 foi integrada à main. Os workflows automatizados, contratos de teste, validação do pacote e construção do ZIP foram aprovados.
- Por decisão de escopo, Playwright não foi utilizado nesta atualização. A aprovação automatizada não representa teste visual ou funcional dentro de uma sessão real do Foundry VTT 14.360.
- A publicação autorizada não promove o checkpoint funcional, que permanece em 1.0.0.70.

## 1.0.0.190 — Painéis independentes e editor de Comportamento

- Restaura Propriedades, Camadas e Comportamento como janelas ApplicationV2 independentes, permitindo manter os três painéis abertos simultaneamente.
- Padroniza as janelas laterais em 400×600 px, preservando a Biblioteca Universal em sua geometria própria.
- Posiciona os editores lado a lado quando há espaço e utiliza disposição em cascata em telas menores.
- Mantém seleção e alvo de edição coerentes ao fechar painéis independentes.
- Corrige a resolução da raiz do editor de Comportamento após o reparenting, permitindo que o renderer atualize corretamente o fluxo.
- Reforça a legibilidade dos controles e rótulos e mantém a apresentação vinculada aos tokens dos temas.
- Amplia os testes automatizados para o ciclo de criação, edição, duplicação, exclusão e persistência de fluxos; acrescenta contratos de contraste WCAG AA para os 12 temas.
- Não altera schemas, flags, IDs persistidos, layouts de dados, permissões, dados de Actor ou API pública.
- CI, testes automatizados e empacotamento foram aprovados na PR #176; a construção e integridade do ZIP foram verificadas.
- Os cenários Playwright de interação real e propagação de temas ainda não foram executados em uma instância autenticada do Foundry VTT 14.360.
- Publicação autorizada pelo responsável do projeto com essa validação manual pendente. A release não equivale à aprovação funcional no cliente; o último checkpoint funcional confirmado permanece em 1.0.0.70.

## 1.0.0.189 — Modernização do Inspector, Canvas e Workspace

- Reúne Propriedades, Organização e Comportamento em uma única janela contextual do Inspector, com abas acessíveis por mouse e teclado.
- Extrai a renderização do Inspector para um módulo dedicado, preservando o estado canônico de seleção e o alvo de edição.
- Corrige interações do Canvas: arraste de grupos, aplicação da última coordenada do ponteiro, identificação de pointerId e finalização após perda de captura.
- Mantém estilos de grupos e grupos aninhados consistentes entre renderização inicial e atualização.
- Centraliza os sete destinos do trilho esquerdo em um registro único, preservando o trilho direito e a Biblioteca Universal independente.
- Serializa solicitações concorrentes de abertura de painéis por ficha, compartilha a renderização pendente e evita roubo de foco durante restauração.
- Adiciona testes automatizados para Inspector, registro do Workspace, ciclo de abertura e contratos de regressão; acrescenta cenários Playwright locais para uso em Foundry autenticado.
- Não altera schemas, flags, IDs persistidos, layouts, permissões, dados de Actor ou API pública.
- CI, validação do pacote, construção do ZIP, publicação da release `v1.0.0.189` e sincronização do manifesto estável foram concluídas pelo workflow oficial.
- A validação visual e funcional no Foundry VTT 14.360 permanece pendente; a publicação do pacote não representa aprovação manual. O último checkpoint funcional confirmado permanece em 1.0.0.70.

## 1.0.0.188 — Correção do Editor de Comportamentos

- Corrige a ligação dos comandos de interação nas janelas flutuantes de Comportamento e Propriedades, com foco na criação de fluxos.
- Vincula localmente as ações do editor e a navegação entre abas às raízes dos respectivos painéis.
- Adiciona limpeza dos listeners por ciclo de vida da ficha, evitando duplicações entre renderizações e mantendo o encerramento organizado.
- Preserva o modelo de dados, os identificadores e o formato de persistência dos fluxos.
- Amplia os testes de regressão e a validação do pacote para cobrir a ligação local dos comandos e das abas.
- CI, validação do pacote e construção do ZIP aprovados após a integração na `main`.
- A validação funcional no Foundry VTT 14.360 será realizada após a instalação desta versão; a aprovação automatizada não confirma, por si só, o funcionamento dentro do cliente.
- A publicação estável foi solicitada após a sincronização da documentação da versão; o workflow oficial executará novamente os testes, construirá o pacote e atualizará o manifesto somente após confirmar o ZIP.

## 1.0.0.187 — Remaster estrutural da ficha: lifecycle e renderização

- Remove a ativação duplicada do Canvas durante a renderização; `NexusActorSheet._onRender` passa a ser o único responsável por ativá-lo após a atualização de mídia e componentes vinculados.
- Adiciona controle de geração por instância para continuações assíncronas de renderização.
- Invalida renderizações obsoletas quando uma nova renderização começa e durante o fechamento, impedindo a instalação tardia de listeners, Hooks, inscrições e controles.
- Preserva os fluxos de migração e gravação já iniciados; não altera schemas, IDs, flags, destinos de persistência, API pública, layout ou dados existentes.
- Corrige a documentação do tratamento de erros de gravação e evita notificações/logs duplicados.
- Acrescenta testes de regressão para renderizações sobrepostas, fechamento, reabertura e associação do tratamento de rejeições ao fluxo serializado.
- CI e empacotamento aprovados antes da publicação pelo workflow oficial.
- A validação funcional no Foundry VTT 14.360 permanece pendente; o último checkpoint funcional confirmado continua em 1.0.0.70. A publicação não equivale à aprovação manual.

## 1.0.0.186 — Modernização arquitetural da ficha e API pública de propriedades

- Integra a fachada pública lazy `game.nexus.properties` para leitura, catálogo, descrição, resolução, gravação serializada, invalidação e assinatura de atualizações.
- Centraliza a leitura de propriedades no Actor Property Read Model e no resolver contextual, preservando os destinos físicos e os formatos legados.
- Encaminha gravações físicas por `Actor.update`, aliases personalizados por `nexus.customData` e fórmulas pelo fluxo serializado existente.
- Integra o seletor de propriedades e o Inspector à API pública, mantendo validações de tipo, fórmulas, mídia e cores.
- Conecta a reatividade da ficha às inscrições da API e remove inscrições no teardown.
- Adiciona testes de regressão para aliases, propriedades virtuais, percentuais derivados, gravações, expressões, notificações e lifecycle.
- Atualiza os contratos arquiteturais, a auditoria e o roadmap.
- CI, testes automatizados e empacotamento aprovados após a integração na `main`.
- A validação visual/funcional em sessão real do Foundry VTT 14.360 não foi executada nesta atualização; o último checkpoint funcional confirmado permanece em 1.0.0.70.

> Esta versão foi integrada e publicada por autorização explícita do responsável pelo projeto. A aprovação automatizada não deve ser interpretada como validação funcional no cliente Foundry.


- As inserções de componentes, grupos salvos e itens da Biblioteca usam uma única gravação e aguardam um único ciclo de renderização, evitando atualizações concorrentes da ficha.
