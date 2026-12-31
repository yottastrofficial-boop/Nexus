## 1.0.0.271 — Estúdio compacto e cascata global de personalização

- **Estúdio de Aparência:** simplifica a árvore para listar somente componentes; família, componente e variantes passam a ser escolhidos num seletor segmentado junto à prévia.
- **Painel de propriedades:** remove textos redundantes, representa a origem dos valores por indicadores compactos com descrição acessível e mantém a restauração de herança.
- **Layout:** reduz a largura do painel direito para 190–220px e remove o cabeçalho redundante da prévia do Button.
- **Personalização global:** conecta a cascata System UI aos botões, campos, seletores, painéis, menus e áreas NEXUS da barra lateral, preservando o fallback visual quando não há personalização.
- **Dimensões:** não aplica altura global aos botões; a altura será estudada separadamente para Button, Icon Button e controles especializados. O raio permanece personalizável.
- **Validação:** PR #337 integrada; os workflows da PR passaram. O workflow oficial valida a integração pós-merge, constrói o ZIP e publica a release antes de sincronizar o manifesto.
- **Contrato de publicação:** o README identifica explicitamente a versão estável anterior (1.0.0.270) enquanto a 1.0.0.271 permanece candidata; o manifesto só avança após o ZIP ser publicado e confirmado.
- **Homologação:** a inspeção visual e funcional em instalação real do Foundry VTT 14.360 continua pendente e não é substituída pela CI ou por renderizações locais.

## 1.0.0.270 — bancada do Estúdio de Aparência e consolidação do System UI

- **Design Studio:** integra a bancada central com abas contextuais, visualizador fixo e navegação por família, componente e variante.
- **Edição e cascata:** restauração de herança e de nível disponível para todos os componentes; origem de cada propriedade identificada na interface.
- **Prévia e exportação:** variantes temporárias não alteram o perfil salvo; geração HTML/CSS parte da marcação real da prévia e preserva atributos nativos e slots.
- **Catálogo:** consolida os 26 componentes, ajustes de estrutura, densidade, raio e controles de prévia.
- **Validação automatizada:** PR #336 integrada após os workflows do GitHub aprovados (213/213 testes informados no HEAD da PR; a validação pós-merge será executada nesta publicação).
- **Homologação:** a validação visual e funcional manual no Foundry VTT 14.360 continua pendente; CI e renderizações locais não substituem essa etapa.

## 1.0.0.269 — integração E1–E7 e expansão do System UI

- **Editor e Estúdio:** integra a sequência de PRs #330–#335, concluindo E1–E7 na linha principal.
- **Componentes System UI:** acrescenta Accordion, Chip, Avatar e Slider; o catálogo passa a reunir 26 componentes com prévias e exemplos.
- **Aparência e comportamento:** consolida a separação entre `systemUI` como fonte visual e `systemComponentOptions` como configuração comportamental, evitando duplicidade de fontes de aparência.
- **Compatibilidade:** aplica o schema 8, com migração dos perfis anteriores e preservação dos dados existentes da Biblioteca e das fichas.
- **Validação:** as PRs foram integradas após CI aprovada; os contratos de versão e a documentação foram alinhados após a primeira execução pós-merge; a nova CI valida a integração antes da montagem e publicação do pacote. A homologação visual e funcional manual no Foundry VTT 14.360 continua pendente.

## 1.0.0.268 — refinamento e estabilização do Estúdio global

- **CSS do Estúdio:** consolida a folha de estilos, remove seletores obsoletos comprovados e preserva as regras compartilhadas com componentes ativos.
- **Catálogo e prévias:** separa as prévias dos 22 componentes em templates especializados por família, mantendo seus contratos e renderizadores próprios.
- **Área de edição:** organiza a edição contextual no painel direito e preserva a composição em três áreas do Estúdio.
- **Estado de navegação:** mantém busca e rolagem do catálogo ao selecionar componentes e restaura a última seleção de componente/categoria ao reabrir o Estúdio na mesma sessão.
- **Acessibilidade:** nomeia controles icon-only, associa categorias aos painéis correspondentes e expõe estados selecionados e regiões de conteúdo de forma consistente.
- **Testes:** CI final aprovada nas PRs #322–#329; 197/197 arquivos de teste aprovados, validação do pacote e build Foundry concluídos.
- **Homologação:** a inspeção visual e funcional em instalação real do Foundry VTT 14.360 continua pendente; a aprovação automatizada não substitui essa etapa.

## 1.0.0.267 — personalização global e editor seguro da ficha

- **Estúdio global de personalização:** adiciona catálogo próprio com 22 componentes em oito famílias, temas, opções visuais e CSS validado, separado dos componentes e dados da ficha.
- **Integração com a interface NEXUS:** aplica propriedades visuais delimitadas a controles nativos e superfícies identificadas de aplicações NEXUS, preservando o gerenciamento de conteúdo, seleção, estado e geometria do Foundry.
- **Menus da ficha:** centraliza os sete menus, padroniza dimensões e melhora navegação por teclado, acessibilidade e organização do Inspector.
- **Inspector contextual:** apresenta propriedades relevantes por tipo, evita campos duplicados e preserva as propriedades existentes.
- **Editor HTML/CSS seguro:** permite estrutura HTML validada, CSS por instância, prévia isolada, desfazer/refazer e aplicação explícita. Scripts, handlers inline, URLs e bindings inseguros são rejeitados.
- **Eventos declarativos:** botões personalizados podem declarar eventos e associar fluxos de interação existentes sem executar JavaScript arbitrário.
- **Renderers legados:** o campo de texto mantém seu controle nativo e recebe placeholder, comprimento máximo e somente leitura. A tabela permanece no renderer original até existir um modelo persistido de linhas, colunas e células.
- **Compatibilidade:** mantém os dados de personalização dos componentes da ficha separados dos dados globais da interface e preserva o fallback dos renderers originais.
- **Validação automatizada:** PR #320 aprovada com 190/190 arquivos de teste; PR #321 aprovada com 195/195 arquivos de teste, validação do pacote e build Foundry.
- **Homologação:** a validação manual de aparência e funcionamento no Foundry VTT 14.360 continua pendente; os testes automatizados não substituem essa etapa.

## 1.0.0.266 — biblioteca de componentes funcionais e Estúdio de Aparência em três painéis

- **Estúdio de Aparência:** reorganiza a edição em três áreas persistentes: seleção de componentes, prévia/edição central e categorias de personalização. Remove a navegação por abas horizontais.
- **Biblioteca de componentes:** separa semântica, apresentação e tema; registra 64 definições semânticas, com 62 tipos atendidos pelo runtime independente. Campos de texto e tabelas preservam seus renderizadores especializados.
- **Personalização:** adiciona opções de variante e tamanho por tipo e por instância, CSS global por categoria, CSS por tipo e CSS individual escopado, com validação compartilhada.
- **Herança e compatibilidade:** migra os padrões históricos para herança do perfil, preserva escolhas explícitas e exibe os valores herdados no Inspetor.
- **Temas:** mantém presets, paleta, tipografia, densidade, raios, acessibilidade, perfis, importação/exportação e contratos NEXUS-DESIGN/5 e NEXUS-THEME/1.
- **Menus:** corrige métricas de controles compactos em Comportamento e itens de popup em Organização usando tokens compartilhados.
- **Validação automatizada:** CI aprovada com 189/189 arquivos de teste e pacote Foundry construído. A homologação visual e funcional em instalação real do Foundry VTT 14.360 continua necessária e não é substituída pelos testes automatizados.
- **Escopo:** não declara homologação visual concluída; Biblioteca, Propriedades, Estrutura de Dados, Comportamento, Organização e menus auxiliares ainda precisam de inspeção no Foundry.

## 1.0.0.265 — reversão do ambiente desktop e preparação da biblioteca de componentes

- **Reversão:** remove os perfis Plasma, GNOME, Cinnamon, XFCE e Tiling e o gerenciamento experimental de janelas introduzidos na 1.0.0.264.
- **Restauração:** recupera a integração anterior dos painéis ApplicationV2 do Editor, sem alterar os subsistemas de ficha, Canvas e Biblioteca além do necessário para retirar o experimento.
- **Base preservada:** mantém a reconstrução dos menus publicada na 1.0.0.263.
- **Próxima etapa:** iniciar uma biblioteca de componentes funcionais com apresentação desacoplada da lógica, temas por tokens e personalização por CSS escopado.
- **Validação:** CI e construção do pacote são gates obrigatórios; homologação visual e funcional no Foundry VTT 14.360 continua pendente.

## 1.0.0.264 — ambiente desktop inspirado em Linux

- **Perfis visuais:** adiciona cinco ambientes para as janelas do Editor: Plasma, GNOME, Cinnamon, XFCE e Tiling.
- **Personalização:** registra nas configurações nativas do Foundry preferências independentes de densidade, alinhamento dos títulos, lado dos controles, formato dos cantos, sombras e cor de destaque. As preferências são locais ao usuário e aplicadas imediatamente.
- **Gerenciamento de janelas:** adiciona minimizar/restaurar sem destruir a instância ApplicationV2, barra de tarefas para janelas minimizadas, maximização com retorno à geometria anterior, redimensionamento pelas laterais e cantos e foco/empilhamento integrados ao Workspace existente.
- **Persistência e Tiling:** salva posição, dimensões e estados das janelas por ficha/usuário; o perfil Tiling permite encaixe em metades e quadrantes próximos às bordas da tela.
- **Arquitetura:** reutiliza `workspace-manager.js` e `workspace-session-manager.js`; não cria um segundo gerenciador de janelas. A folha visual é restrita às janelas do Editor NEXUS.
- **Testes:** validação automatizada aprovada na PR #317 com 181/181 arquivos de teste e validação de pacote/ZIP. A homologação visual e funcional em instalação real do Foundry VTT 14.360 continua pendente.
- **Limitações conhecidas:** Tiling ainda não redistribui automaticamente todas as janelas; docking entre janelas, abas agrupadas, zonas personalizadas e temas/controles livres ficam para etapas posteriores.
- **Escopo:** não altera regras mecânicas nem formatos de dados de personagens.

## 1.0.0.263 — padronização e reconstrução dos menus do Editor

- **Padrão visual:** consolida tokens de cor, geometria e tipografia; padroniza abas, campos, botões, alturas e estados interativos nos menus do Editor e no Estúdio de Aparência.
- **Propriedades:** reúne o bloco histórico do inspector em uma única definição no CSS dos painéis e consolida o seletor de propriedades, removendo camadas duplicadas e regras antigas comprovadamente sobrescritas.
- **Painéis do Editor:** reorganiza Organização, Configurações, Estrutura de Dados, Comportamento e Aparência Global; reduz divisórias redundantes, corrige a hierarquia de títulos e melhora a distribuição dos controles e da grade de cores.
- **Popups e temas:** padroniza o popup Adicionar e os menus nativos do Foundry com tokens temáticos; preserva o menu universal compartilhado com Biblioteca e Canvas.
- **Testes e documentação:** amplia contratos de CSS e templates; README, roadmap, visão do projeto e política de estabilidade foram sincronizados com a build 1.0.0.263. A validação oficial pós-merge passou: testes de regressão, validação de pacote e construção do ZIP concluídos com sucesso. A publicação estável e a sincronização do manifesto são executadas pelo workflow oficial.
- **Escopo:** não foram intencionalmente alteradas regras mecânicas, scripts de runtime ou formatos de dados persistidos. As alterações no template da ficha limitam-se aos textos dos painéis do Editor.
- **Homologação pendente:** nenhuma composição visual foi homologada. A validação funcional e visual em instalação real do Foundry VTT 14.360 continua necessária, incluindo os seis painéis, popups, temas e a confirmação de que ficha, Canvas e Biblioteca permanecem inalterados.
 
## 1.0.0.262 — consolidação da ficha, Canvas, Biblioteca e histórico

- **Ficha e runtime:** corrige a atualização de componentes vinculados, a passagem de valores de prévia, a importação da geometria de grupos e problemas identificados na integração dos listeners.
- **Canvas e histórico:** fortalece a consistência de desfazer/refazer em gravações, retornos antecipados e falhas; corrige o tratamento de falhas em gestos, teclado e operações de soltar, com restauração visual e aviso ao usuário.
- **Colagem e Biblioteca:** alinha a disponibilidade da ação Colar com o conteúdo da área de transferência, inclusive grupos; trata falhas sem deixar entradas falsas no histórico e melhora a ordenação e a geometria dos painéis.
- **Chat:** corrige a atualização de referências da Biblioteca usando o documento proprietário do elemento.
- **Organização visual:** consolida tokens de espaçamento e menus suspensos, reduz regras CSS concorrentes e centraliza os estilos de popups sem remover a identidade dos temas.
- **Extrações e testes:** separa funções puras de geometria do Canvas e ordenação do catálogo, comparando o comportamento com as implementações anteriores. A branch foi entregue com 178/178 arquivos de teste aprovados e `validate-package` concluído; a validação da integração na `main` também passou.
- **Compatibilidade:** mantém o alvo Foundry VTT 14.360. Não foram intencionalmente alteradas regras mecânicas do NEXUS nem formatos de dados persistidos.
- **Homologação pendente:** testes automatizados usam mini-DOM e simulações de partes do Foundry. A validação visual e funcional em uma instalação real do Foundry VTT 14.360 continua necessária; esta publicação disponibiliza a consolidação para teste e não declara a homologação concluída.

## 1.0.0.261 — limpeza de CSS, revisão funcional da Biblioteca e correções de integração

- **Biblioteca (correções):** copiar uma pasta para dentro da própria hierarquia agora é recusado com mensagem clara; colar com a pasta de origem já excluída limpa a área de transferência em vez de travar o Colar; copiar um lote de recursos valida todos os itens antes de duplicar qualquer um; excluir uma pasta padrão preserva as subpastas do usuário e as abas que as mantêm abertas; a barra de abas movida para o cabeçalho nativo não é mais duplicada em novas renderizações; falhas ao atualizar após filtro/busca são avisadas ao usuário; favoritos e recentes têm uma única regra; listeners de arrasto/redimensionamento passam a ser descartados ao fechar a janela; importar código de backup sem o diálogo do Foundry avisa o erro.
- **Simplificação:** exclusão de pasta consolidada em uma única rota; removidos código morto (`getLibraryMenuFocusIndex`, `retainVisibleLibrarySelection`, `writeNexusLibraryStore`, `getLibraryFolderOptions`) e regras CSS exatamente duplicadas; CSS morto sem emissor, decorações sobrepostas e `!important` comprovadamente anulados removidos (4746 → 3782 ocorrências, com contrato de cascata); escala tipográfica mínima unificada.
- **Testes:** harness de DOM mínimo para testar a Biblioteca com o código real (explorer, janela, menus, pastas, abas, backup, redimensionadores) e testes de comportamento no lugar de contratos de texto do menu de contexto.
- Nenhuma regra mecânica do NEXUS e nenhum dado persistido foram alterados. `nexus-library-final-overrides.css` permanece idêntico.
- **Homologação:** a validação visual e funcional no Foundry VTT 14, build 360 (temas Padrão, Steam, Linux e Medieval) continua pendente e não é substituída pelos testes automatizados. **Publicação 1.0.0.261 autorizada pelo mantenedor em 2026-12-20**; o workflow oficial fará a validação, publicação do pacote e sincronização do manifesto somente após confirmar o asset `nexus.zip`.

## 1.0.0.260 — preparação para homologação no Foundry VTT 14.360

- Consolida as correções de Biblioteca, menus e layout preparadas na linha 1.0.0.259.
- Integra a PR #311: migração de perícias combina registros legados e canônicos, prioriza os campos canônicos e recupera campos ainda existentes apenas no registro legado.
- Adiciona teste de regressão para valor canônico, descrição, proficiência, valor escalar, fórmula e remoção das chaves antigas.
- A CI da integração na main passou e o workflow construiu o pacote `nexus-1.0.0.259`; esta preparação usa a versão 1.0.0.260 para não reutilizar a referência versionada v1.0.0.259.
- O manifesto público permanece em 1.0.0.258 até a homologação no Foundry, publicação oficial e confirmação do asset `nexus.zip`.
- **Pendente:** homologação visual e funcional no Foundry VTT 14, build 360, em mundo descartável. Nenhuma release 1.0.0.260 foi publicada.
- **Atualização (2026-12-19):** a 1.0.0.260 foi publicada em 2026-12-17 por autorização explícita e `manifest.json` aponta para `v1.0.0.260`; as frases acima sobre o manifesto em 1.0.0.258 e a ausência de release descrevem o momento da preparação. A homologação manual continua pendente.

## 1.0.0.259 — correções finais da Biblioteca e menus

- Integra as correções da PR #307 para a cascata final do layout da Biblioteca, estrutura do rodapé de operações, menus e posicionamento/interação.
- Suíte automatizada aprovada e pacote Foundry `nexus.zip` construído e validado pelo workflow oficial.
- Mantém a versão 1.0.0.259 como build em preparação na branch main; a publicação depende da validação automatizada, construção e confirmação do pacote nexus.zip.
- O manifesto de instalação permanece na última versão estável publicada, 1.0.0.258, até a confirmação do pacote 1.0.0.259 pelo workflow oficial.
- A homologação visual e funcional no Foundry VTT 14.360 continua necessária e não é substituída pela CI.

## 1.0.0.258 — restauração das colunas da Biblioteca e correção dos painéis

### Correções posteriores na main — ainda não publicadas em uma nova release

- Corrige a regressão da cascata CSS: o override anterior da 1.0.0.258 tinha especificidade menor que os seletores legados e, por isso, não controlava o layout efetivo.
- Reestabelece as três áreas do Explorer: navegação inicial de 200px, recursos no espaço restante e Inspector inicial de 200px, com redimensionamento preservado pelos tokens herdados da janela.
- Reorganiza a commandbar e padroniza os menus de criação, ações e contexto com dimensões, espaçamentos, estados de foco e camadas consistentes.
- Posiciona menus contextuais e submenus usando as dimensões reais renderizadas e os limites da viewport.
- Clona novamente as opções completas após o merge de ApplicationV2, antes da normalização interna que adiciona dimensões mínimas, e inclui teste que reproduz opções aninhadas congeladas.
- Adiciona contratos de regressão para especificidade CSS, proporções da Biblioteca, menus e construção de janelas.
- **Estas alterações ainda não estão incluídas no pacote estável v1.0.0.258.** A homologação visual e funcional no Foundry VTT 14.360 permanece pendente.

- Restaura a distribuição horizontal do Explorer em desktop: navegação em aproximadamente 200px, Inspector em aproximadamente 200px e área de recursos ocupando o espaço restante.
- Sincroniza os tokens históricos e atuais de largura da navegação e normaliza larguras persistidas fora dos limites suportados.
- Restaura os divisores redimensionáveis entre navegação, recursos e Inspector; em janelas estreitas, o Inspector passa para baixo.
- Corrige as opções de NexusPanelWindow: reconstrói os padrões congelados de ApplicationV2 como objetos mutáveis e mantém o contrato estável de 400 × 600 sem redimensionamento.
- Acrescenta regressões para a distribuição das colunas e a construção dos painéis.
- CI e construção do pacote são gates obrigatórios; homologação visual e funcional manual no Foundry VTT 14.360 ainda necessária.

## 1.0.0.257 — correção de inicialização e interação da Biblioteca

- Corrige a inicialização da aplicação principal da Biblioteca: os padrões congelados de ApplicationV2 são clonados profundamente antes da mesclagem.
- Preserva os padrões originais do Foundry e evita referências aninhadas congeladas compartilhadas entre opções.
- Reorganiza a barra de comandos para permitir quebra de linha sem recortar os menus suspensos de criação e ações.
- Mantém a barra de comandos e seus menus acima do corpo do Explorer.
- Adiciona testes de regressão para padrões congelados e menus que não podem ser recortados.
- CI e construção do pacote são gates obrigatórios; homologação funcional manual no Foundry VTT 14.360 ainda necessária.

## 1.0.0.256 — restauração do Explorer e correção das janelas ApplicationV2

- Integração na `main`; CI, contratos de regressão e construção do pacote Foundry aprovados. Publicação estável executada pelo workflow oficial.

- Restaura a composição da Biblioteca com base no Explorer V2 estável da versão 1.0.0.176, conferindo cinco áreas independentes no shell e grades internas para navegação, recursos e Inspector.
- Corrige o posicionamento dos elementos: abas, navegação, barra de comandos, filtros e área de trabalho não disputam as mesmas linhas.
- Mantém navegação lateral, lista de recursos e Inspector em colunas adjacentes em desktop; o Inspector passa para baixo somente em janelas estreitas.
- Corrige a criação das janelas de painéis: os padrões congelados de ApplicationV2 são profundamente clonados antes de receber opções específicas.
- Mantém os handlers de menus da Biblioteca e adiciona contratos de regressão para o layout e para as opções de janelas.
- Homologação visual e funcional manual no Foundry VTT 14.360 ainda necessária.

## 1.0.0.255 — correção estrutural da Biblioteca e padronização dos menus

- Integração na `main`; CI de validação e regressão e construção do pacote Foundry aprovadas. Publicação estável executada pelo workflow oficial.

- Corrige a causa estrutural da disposição vertical indevida na Biblioteca: o shell volta a usar uma grade explícita, compatível com os posicionamentos de navegação, conteúdo e Inspector.
- Mantém navegação lateral, lista de recursos e Inspector em colunas adjacentes em larguras normais de desktop; o Inspector só passa para baixo em viewports estreitas.
- Reforça os estados de abertura, camada visual e área clicável dos menus de criação e de ações da Biblioteca.
- Consolida grupos horizontais e grades de controles nos menus flutuantes sem alterar o fluxo vertical intencional dos formulários.
- Acrescenta contrato de regressão para layout horizontal, Inspector, menus e botões de abertura.
- A homologação visual e funcional manual no Foundry VTT 14.360 ainda precisa ser realizada.

## 1.0.0.254 — modernização da ficha e consolidação arquitetural

- Moderniza os menus e editores com Inspector contextual, busca hierárquica, busca de propriedades e comportamentos e diagnósticos de configuração.
- Torna a sequência de ações explícita e acrescenta resumos estruturais, diagnóstico de conflitos de atalhos e estados de integridade dos comportamentos.
- Consolida fronteiras arquiteturais da Biblioteca, serviços de propriedades, runtime de leitura, coordenação de gravações e ciclo de vida da ficha.
- Preserva a fachada pública `game.nexus.*`, identificadores, caminhos canônicos, formatos persistidos e compatibilidade dos layouts.
- Corrige a edição de valores atuais/máximos do Inspector: prévia visual imediata, persistência serializada, flush ao perder foco e no teardown e recuperação visual em caso de falha.
- Acrescenta testes para o coordenador de edição de recursos, concorrência, aliases, lifecycle, Biblioteca e integração de propriedades.
- PRs #301 e #302 integradas à main após validação automatizada.
- CI: 121/121 arquivos de sintaxe aprovados; 127/127 arquivos de teste aprovados; construção do pacote Foundry aprovada.
- Release estável `v1.0.0.254` publicada; asset `nexus.zip` confirmado e `manifest.json`/`system.json` sincronizados pelo workflow oficial.
- A homologação manual visual e funcional no Foundry VTT 14.360 permanece necessária e não é declarada concluída.

## 1.0.0.253 — continuidade das bordas do Canvas

- Calcula intervalos exatos de contato entre superfícies, incluindo contatos parciais e junções em T.
- Mascara somente os segmentos compartilhados, preservando o restante das bordas.
- Trata separadamente o contato de membros com a moldura do grupo, mantendo o grupo como proprietário do quadro externo.
- Mantém a camada visual no CSS base, sem depender da ativação opcional do Design System.
- Evita ciclos de MutationObserver causados pelas próprias variáveis CSS das máscaras.
- Adiciona regressões para contatos parciais horizontais/verticais, junções em T, contato com moldura, cantos isolados, lacunas e remoção de máscaras.
- CI, testes de regressão e construção do pacote aprovados; homologação visual e funcional manual no Foundry VTT 14.360 permanece necessária.

## 1.0.0.252 — padronização visual e comportamentos

- Introduz uma fundação visual compartilhada para menus de ficha, Biblioteca e Estúdio de Aparência, com tokens comuns de espaçamento, tipografia, superfícies, campos, abas e foco.
- Preserva as estruturas específicas de cada ferramenta, evitando impor o mesmo layout a editores com funções diferentes.
- Mantém botões compactos e controles acessíveis apenas por ícone fora da regra geral de altura dos botões textuais.
- Aprimora a criação de comportamentos com ação explícita, orientação inicial acionável e texto mais claro para inserir comportamentos salvos.
- Mantém o motor de interações e o formato persistido existentes; não altera regras do RPG nem introduz execução arbitrária de JavaScript.
- Atualiza contratos automatizados e validação do pacote Foundry.
- CI e construção do pacote aprovadas; a homologação manual no Foundry VTT 14.360 continua necessária.

## 1.0.0.251 — menus, comportamentos e acessibilidade

- Reorganiza o editor de comportamentos em cartões expansíveis, com regras por propriedade, comparação e valor editáveis diretamente.
- Corrige a origem do documento e da janela dos menus contextuais para funcionar também em janelas destacadas do Foundry.
- Remove o controle global redundante de menus da Biblioteca; a exclusividade passa a respeitar cada documento/janela.
- Vincula os atalhos de teclado das janelas flutuantes ao contexto de navegador que realmente hospeda a janela, evitando referências cruzadas entre janelas.
- Implementa navegação por teclado nas abas do Estúdio de Aparência, com setas, Home/End e foco móvel conforme o padrão de tabs.
- Expande os contratos automatizados para comportamentos, menus contextuais, janelas flutuantes e acessibilidade do Estúdio.
- Não altera o modelo persistido dos personagens, o motor de execução de interações ou as regras do NEXUS RPG.
- Release estável v1.0.0.251 publicada; o workflow confirmou o asset nexus.zip e sincronizou manifest.json e system.json. A homologação manual no Foundry VTT 14.360 permanece necessária.

## 1.0.0.250 — Canvas, menus minimalistas e abas da Biblioteca

- Refina o cálculo de contatos geométricos do Canvas: reduz a tolerância para evitar falsos contatos, inclui superfícies de grupos e distingue contenção hierárquica de adjacência.
- Mantém os cantos dos quadros ancestrais quando um membro encosta no próprio quadro e aplica o ajuste local ao membro.
- Consolida o highlight para alterar somente a cor da borda existente, sem outline, halo ou sombra externa.
- Padroniza as sete janelas de ferramentas em uma dimensão-base de 400 × 600 px, respeitando os limites da viewport e sem redimensionamento manual.
- Corrige a rolagem e adapta a Biblioteca à largura compacta, preservando busca, filtros, abas, ações, persistência e serviços.
- Aplica às abas independentes da Biblioteca o mesmo tratamento minimalista: navegação horizontal, indicação ativa por sublinhado, títulos truncados e foco visível.
- Amplia os contratos automatizados para geometria, CSS, menus, Biblioteca e acessibilidade de teclado.
- Não altera regras de RPG, documentos persistidos ou a estrutura dos dados dos personagens.

## 1.0.0.249 — cantos conectados e seleção sem contorno externo

- Reforça a aplicação dos cantos retos nos quatro vértices dos componentes que efetivamente encostam em bordas ou cantos de outros componentes no Canvas, incluindo junções em T e encontros canto-a-canto.
- Consolida as regras de raio no final da folha de estilos para que regras legadas não voltem a arredondar os cantos conectados.
- A seleção passa a alterar somente a cor da borda normal para a cor de highlight, mantendo a espessura de 1px.
- Remove outline deslocado, halo e sombra externa dos componentes selecionados/inspecionados.
- Adiciona testes de geometria para junções e contrato CSS para cantos e seleção.
- Não altera grupos persistidos, dimensões, hierarquia ou comportamento de resize individual.

## 1.0.0.248 — grupos sem resize e menus padronizados

- Remove do renderizador a criação dos oito `nexus-group-resize-handle`; nenhum controle de tamanho é exibido nos grupos.
- Remove do controlador do Canvas os gestos de redimensionamento por ponteiro e os atalhos de resize por teclado.
- Mantém seleção e movimentação de grupos, quadros fixos, hierarquia e geometria derivada; o redimensionamento individual dos componentes permanece inalterado.
- Remove os agrupamentos e divisórias decorativas da barra lateral; os sete destinos são apresentados em uma sequência uniforme.
- Menus contextuais deixam de renderizar separadores e passam a compartilhar superfície, borda, tipografia, dimensões, estados de foco/hover e aparência de submenus.
- Atualiza os contratos automatizados para garantir a ausência permanente das alças e dos caminhos de resize de grupos.

> CI, validação de regressões, construção do pacote, publicação da release `v1.0.0.248`, confirmação do asset `nexus.zip` e sincronização do manifesto estável são gates do workflow oficial. A homologação visual e funcional manual no Foundry VTT 14.360 permanece necessária.

## 1.0.0.247 — navegação lateral do Canvas e acessibilidade

- Reorganiza os sete destinos da barra lateral esquerda em três grupos semânticos: Editor e aparência; Estrutura e comportamento; Biblioteca.
- Mantém a ficha como superfície Canvas independente, sem barra superior de menus gerais.
- Preserva a navegação de páginas/layouts na lateral direita.
- Melhora dimensões, hierarquia visual, separadores, estados ativos, foco visível e respeito à preferência por movimento reduzido.
- Expõe o estado ativo dos controles por `aria-pressed`.
- Preserva chaves, painéis, serviços, seleção, dados persistidos e fluxos de edição existentes.
- Acrescenta contrato automatizado para a estrutura dos controles laterais.

> CI, validação do pacote, construção do ZIP, publicação da release `v1.0.0.247`, confirmação do asset `nexus.zip` e sincronização do manifesto estável foram concluídas pelo workflow oficial. A homologação visual e funcional manual no Foundry VTT 14.360 permanece necessária; esta publicação não declara os controles homologados no cliente.

## 1.0.0.246 — integridade de grupos, duplicação e gestos do Canvas

- Implementa snapshots hierárquicos para copiar, colar e duplicar grupos completos, incluindo subgrupos e grupos fixos vazios.
- Remapeia IDs de cartões e grupos, vínculos de parentesco e referências mistas de ordenação, sem manter referências a ancestrais que não fazem parte da seleção.
- Aplica um deslocamento comum e limitado aos cartões, quadros fixos e origens de layout ao colar ou duplicar.
- Corrige a restauração da seleção estrutural ao desfazer e refazer, adiando a renderização até a limpeza do estado transitório.
- Vincula gestos de seleção, movimentação e redimensionamento ao ponteiro que os iniciou; eventos de outros ponteiros não interferem no gesto ativo.
- Diferencia conclusão normal e cancelamento: cancelamentos restauram a geometria visual dos cartões e os registros originais dos grupos, sem salvar alterações nem criar entradas de histórico.
- Acrescenta regressões para clipboard hierárquico, grupos vazios, remapeamento, limites do Canvas, histórico e rollback de movimentos/redimensionamentos cancelados.

> CI, construção do pacote, release `v1.0.0.246`, asset `nexus.zip` e sincronização do manifesto estável foram confirmados pelo workflow oficial. A homologação funcional e visual no Foundry VTT 14.360 permanece pendente; não considerar a ficha homologada sem teste manual.
## 1.0.0.245 — hierarquia visual e painel de camadas do Canvas

- Torna `rootOrder` e `childOrder` a fonte de verdade da ordem visual, mantendo `z` e `stackOrder` para compatibilidade com layouts antigos.
- Reconstrói a ordem de layouts legados a partir dos valores numéricos existentes, preservando o padrão zero quando componentes não possuem `z` ou `stackOrder`.
- Adiciona reordenação contextual entre irmãos e movimentação estrutural de grupos/componentes por arrastar e soltar.
- Impede operações estruturais em layouts com identidades duplicadas, componentes atribuídos a mais de um grupo ou ciclos na hierarquia.
- Persiste a ordem mista da raiz e dos filhos sem reconstruir a hierarquia a partir de uma pilha global.
- Refina o painel Organização com controles de ordenação, ícones consistentes, estados herdados e atributos de acessibilidade.
- Desabilita controles de visibilidade/bloqueio quando o estado é exclusivamente herdado de um grupo ancestral, evitando ações locais sem efeito.
- Mantém bordas dos componentes agrupados herdadas do grupo, respeitando personalizações individuais explícitas.
- Acrescenta regressões para ordem legada, reordenação hierárquica, movimentação entre grupos, ciclos, propriedade ambígua e estados herdados.

> CI e construção do pacote aprovadas; release `v1.0.0.245`, asset `nexus.zip` e sincronização do manifesto estável confirmados pelo workflow oficial. A homologação funcional e visual dentro do Foundry VTT 14.360 ainda depende de teste manual.

## 1.0.0.244 — agrupamento hierárquico e menu Adicionar do Canvas

- Extrai a normalização da seleção estrutural para `normalizeGroupSelection()`, no módulo canônico de hierarquia.
- Ao selecionar todos os componentes descendentes de um grupo, a seleção reconhece o grupo como unidade estrutural; ao selecionar dois grupos completos, ambos podem ser agrupados como subgrupos de um novo grupo-pai.
- Quando ancestrais e descendentes são reconhecidos simultaneamente, somente o nó estrutural mais alto é enviado ao agrupamento, evitando reparentamento duplicado.
- Seleções parciais continuam tratando componentes individualmente; grupos vazios continuam exigindo seleção explícita.
- O painel Organização passa a oferecer **Adicionar card** (Card personalizado) e **Adicionar grupo** em um menu unificado.
- O menu fecha após a inserção.
- Acrescenta testes unitários para seleção completa de grupos irmãos, seleção parcial, hierarquia aninhada e grupos vazios.

> CI, testes automatizados (93/93 arquivos de teste), validação do pacote e construção do ZIP aprovados. Esta é uma build de teste: a homologação funcional e visual no Foundry VTT 14.360 depende de validação manual pelo usuário.
 
## 1.0.0.243 — preservação da seleção em painéis flutuantes

- Impede que o listener global de `pointerdown` limpe a seleção do Canvas quando o clique ocorre dentro de uma janela ApplicationV2 ou menu de contexto pertencente à mesma ficha.
- O menu contextual do Canvas recebe uma identidade explícita de proprietário, apesar de ser anexado diretamente ao `document.body`.
- Mantém a seleção de cartões e grupos disponível até que o handler do controle flutuante ou contextual execute ações como `Agrupar seleção`.
- Acrescenta regressão para a interação entre a seleção do Canvas e controles portados para fora da raiz DOM da ficha.

> CI, testes automatizados, construção do pacote, publicação da release v1.0.0.243, confirmação do asset `nexus.zip` e sincronização do manifesto foram concluídas. A homologação manual no Foundry VTT 14.360 permanece pendente.

## 1.0.0.242 — transações estruturais de movimentação e desagrupamento

- Substitui o caminho legado de movimentação em lote por uma transação estrutural única para grupos e componentes.
- Atualiza `rootOrder`, `childOrder`, `parentGroupId` e `componentIds` de forma coerente ao mover seleções mistas, sem deixar referências antigas nos pais de origem.
- Substitui o desagrupamento manual por uma transação que promove filhos na ordem original, inclusive quando um grupo selecionado está dentro de um grupo intermediário não selecionado.
- Acrescenta regressões para movimentação mista, prevenção de ciclos, desagrupamento aninhado e preservação da ordem.

> Suíte automatizada, validação do pacote, construção do ZIP, publicação da release v1.0.0.242, confirmação do asset `nexus.zip` e sincronização do manifesto concluídas. A homologação manual no Foundry VTT 14.360 continua pendente.

## 1.0.0.241 — seleção estrutural de grupos vazios e múltiplos

- Preserva a identidade de grupos vazios na seleção da árvore, mesmo sem componentes descendentes.
- Permite seleção aditiva e alternância de vários grupos com Ctrl/Cmd na árvore e nas superfícies de grupos do Canvas.
- Mantém a seleção de grupos como conjunto canônico, sem reduzir seleções múltiplas a um único ID.
- Mantém a transação estrutural de agrupamento da 1.0.0.240 e conecta corretamente as identidades selecionadas à operação.
- Acrescenta regressões para grupos vazios e seleção múltipla.

> CI, testes automatizados, construção do pacote, publicação da release v1.0.0.241, confirmação do asset `nexus.zip` e sincronização do manifesto foram concluídas. A homologação funcional e visual no Foundry VTT 14.360 ainda requer teste manual.

## 1.0.0.240 — integridade da criação de grupos do Canvas

- Corrige a criação de grupos a partir de seleções mistas de grupos e componentes, incluindo grupo vazio + componente.
- Introduz uma transação estrutural única que preserva subárvores e evita reparentar descendentes duas vezes.
- Atualiza `rootOrder` e `childOrder` dos níveis afetados, removendo referências obsoletas e preservando a posição dos irmãos quando compartilham o mesmo pai.
- Acrescenta testes de regressão para agrupamento misto, grupos vazios, ordenação, preservação de subgrupos e seleção redundante de pai/descendente.

> A execução do workflow da candidata 1.0.0.240 falhou nos contratos de sincronização de versão/manifesto antes da construção do pacote. Portanto, a release 1.0.0.240 não foi confirmada; a candidata 1.0.0.241 reúne a correção de seleção e a sincronização documental. A homologação funcional e visual no Foundry VTT 14.360 ainda requer teste manual.

## 1.0.0.239 — correção da identificação de painéis flutuantes

- Corrige a causa do comando **Novo grupo** não responder: o painel Organização é movido para uma janela ApplicationV2 independente, que não identificava no DOM a ficha proprietária.
- A janela flutuante agora expõe a identidade da ficha por `data-nexus-floating-for`, permitindo que o listener delegado reconheça o botão portado e execute a criação.
- Acrescenta regressão automatizada para garantir que a janela independente registre a ficha proprietária.
- Mantém a operação transacional, a hierarquia persistida e a compatibilidade dos layouts existentes.

> A suíte automatizada e a construção do pacote foram aprovadas. A homologação funcional no Foundry VTT 14.360 requer teste manual no cliente.

## 1.0.0.238 — Correção do acionamento de criação de grupos no Canvas

- Corrige a ativação do comando **Novo grupo** com listener delegado, inclusive quando o painel de organização é renderizado fora da raiz original da ficha.
- Evita acionamentos simultâneos e apresenta uma notificação quando a criação falha, com detalhes técnicos no console.
- Atualiza os testes de regressão para validar o caminho delegado de criação.
- Mantém o modelo de dados, a hierarquia persistida e a compatibilidade dos layouts existentes.

> A CI, a suíte de regressão e a construção do pacote foram aprovadas. A confirmação visual e funcional no Foundry VTT 14.360 ainda depende de teste manual no cliente.

## 1.0.0.237 — Reconstrução inicial da hierarquia organizacional do Canvas

- Introduz uma árvore estrutural mista para grupos, subgrupos e componentes, mantendo componentes soltos na raiz.
- Adiciona ordenação persistente entre componentes e grupos irmãos por `rootOrder` e `childOrder`, com leitura compatível com layouts legados.
- Permite criar grupos vazios e subgrupos, além de mover nós por drag-and-drop antes, depois ou para dentro de grupos.
- Faz layouts automáticos respeitarem a ordem mista de seus filhos e remapeia as referências estruturais ao importar layouts.
- Preserva a versão estável anterior sem migração destrutiva dos dados existentes.
- Acrescenta testes de regressão para hierarquia, movimentação, importação estrutural e ordenação de layouts.

> Esta versão entrega a primeira etapa da nova arquitetura organizacional. Os módulos antigos ainda são usados por operações que não foram migradas; a substituição integral do subsistema e a homologação visual/funcional manual no Foundry VTT permanecem pendentes.

## 1.0.0.236 — Correção de agrupamento e destaque de seleção do Canvas

- Corrige a criação de grupos a partir de componentes selecionados, inclusive quando todos pertencem a um grupo existente, sem promover implicitamente o grupo proprietário.
- Mantém grupos existentes como filhos estruturais somente quando sua seleção é explícita.
- Restaura o destaque visível da borda dos componentes selecionados no modo de edição, incluindo membros de grupos.
- Acrescenta verificações automatizadas de regressão para agrupamento aninhado e realce de seleção.

> Build de homologação para Foundry VTT 14.360. A CI validou os contratos automatizados e a construção do pacote; a validação funcional e visual ainda deve ser realizada no cliente Foundry antes de considerar o comportamento aprovado.

## 1.0.0.235 — Estado herdado e estabilidade das interações de grupos

- Unifica a resolução do estado efetivo de bloqueio e ocultação para componentes, grupos aninhados e ancestrais.
- Faz a árvore de camadas distinguir o estado próprio do estado herdado, sem alterar a ação dos controles locais.
- Aplica o estado efetivo às superfícies de grupos aninhados.
- Corrige a limpeza do estado transitório do Canvas em caminhos de seleção que não iniciam gestos.
- Amplia os testes de regressão para estados próprios/herdados e caminhos de interação sem movimento.
- Mantém o renderer de produção plano, os componentes como filhos diretos do Canvas e os dados persistidos sem migração.

> Build destinada à homologação no Foundry VTT 14.360. A CI e a construção do pacote validam contratos automatizados, mas não substituem os testes funcionais e visuais no cliente Foundry real. A compatibilidade declarada permanece em 14.360 até homologação específica de outra build.

## 1.0.0.234 — Hierarquia, interação e ordenação do Canvas

- Consolida a integridade da hierarquia de grupos, impedindo identidades duplicadas e relações pai-filho ambíguas.
- Corrige as interações de teclado e seleção para respeitar bloqueio e visibilidade efetivos.
- Preserva subgrupos ao desagrupar e torna o reparentamento em lote transacional, movendo somente as raízes selecionadas.
- Alinha a ordenação dos grupos irmãos, a sequência dos membros diretos e o empilhamento visual dos componentes.
- Expande operações de camada para a subárvore do grupo proprietário, mantendo componentes soltos como operações individuais.
- Preserva reordenações explícitas durante a mesclagem de snapshots e serializa Undo/Redo diante de gravações pendentes.
- Normaliza `stackOrder` sem introduzir novos campos persistidos nem reintroduzir containers DOM no renderer de produção.

> Build destinada à homologação manual no Foundry VTT 14.360. A CI e a construção do pacote são gates automatizados, não substituem a validação visual e funcional dentro do Foundry.

## 1.0.0.233 — Protótipo isolado de containers DOM para homologação

- Integra o protótipo reversível da Fase 3 para testar containers DOM hierárquicos no Foundry VTT.
- Mantém o protótipo fora do fluxo de renderização da ficha de produção; o renderer estável da 1.0.0.232 continua ativo.
- Inclui plano de árvore DOM, wrappers no plano global do Canvas e funções de flatten/restore.
- Corrige a ordenação dos filhos para manter componentes diretos antes dos subgrupos, independentemente da ordem do array persistido.
- Não altera dados persistidos nem executa migrações.

> Build destinada à homologação manual. A CI e o pacote oficial são gates de publicação; o manifesto só será sincronizado após a confirmação do asset `nexus.zip`. A integração definitiva do renderer DOM permanece condicionada aos testes reais no Foundry VTT 14.360.

## 1.0.0.232 — Hotfix de renderização do Canvas

- Reverte a reparentagem dos componentes para containers DOM aninhados, que causou desaparecimento/intermitência dos cards na ficha.
- Restaura o contrato anterior: componentes permanecem filhos diretos do Canvas e as superfícies dos grupos são renderizadas separadamente.
- Remove a folha de estilos experimental dos containers do manifesto do sistema.
- Acrescenta regressão automatizada para impedir que o renderer de grupos mova componentes na árvore DOM.
- Mantém os dados e layouts persistidos intactos; nenhuma migração é executada.

> Esta versão prioriza recuperar a ficha funcional. Containers DOM reais continuam sendo uma evolução futura e exigem uma arquitetura de coordenadas, camadas e interação testada antes de voltar ao renderer principal.

## 1.0.0.231 — Containers hierárquicos para grupos do Canvas

- Materializa a hierarquia persistida em containers DOM aninhados: cada grupo abriga seus componentes diretos e os subgrupos correspondentes.
- Mantém os cards como nós DOM existentes durante a reconciliação, preservando listeners, estado de campos e identidade dos componentes.
- Mantém os wrappers no mesmo plano de coordenadas do Canvas; layouts antigos não precisam converter posições nem alterar dimensões.
- Preserva a superfície visual compartilhada, a seleção, o movimento coletivo e a renderização entre os modos de edição e jogo.
- Adiciona estilos específicos para containers e testes de regressão para hierarquia, propriedade direta e nesting.
- Não ativa clipping nem migra coordenadas para espaços locais nesta etapa; essas capacidades permanecem separadas para implementação e validação próprias.

> A validação automatizada e a geração do pacote Foundry são gates do workflow. A homologação visual e funcional dentro do Foundry VTT 14.360 ainda precisa ser executada; não declarar o comportamento integralmente homologado antes desse teste.

## 1.0.0.230 — Correções integradas dos grupos do Canvas

- Normaliza os guardas de interação do Canvas para os modos efetivos `edit` e `play`, removendo verificações do modo legado.
- Conecta o gesto de movimentação coletiva à interação com a superfície do grupo.
- Unifica a renderização das superfícies de grupo entre edição e jogo por meio de um renderizador canônico.
- Mantém os limites geométricos derivados fora dos dados persistidos e calcula alinhamentos com base na posição atual dos membros.
- Preserva as cores configuradas de fundo e borda dos grupos e o fundo herdado por seus componentes.
- Inclui componentes agrupados no cálculo geométrico de contatos e cantos, preservando bordas e divisórias individuais.
- Acrescenta regressões automatizadas para os contratos de interação, renderização, estilo e geometria.

> Validação automatizada e build do pacote Foundry aprovados na branch de correção. A homologação funcional e visual manual dentro do Foundry VTT 14.360 ainda precisa ser realizada; esta publicação disponibiliza a versão para teste e não representa confirmação de que todos os fluxos estejam homologados.

## 1.0.0.229 — Estabilidade da hierarquia e renderização dos grupos do Canvas

- Remove o caminho de inicialização que lia diretamente os layouts persistidos e substituía o layout já normalizado da ficha, evitando reintroduzir IDs duplicados, pais inválidos e quadros obsoletos.
- Faz a construção da hierarquia preservar a primeira ocorrência de IDs duplicados, em conformidade com a normalização persistida e sem redirecionar os filhos existentes.
- Mantém todas as superfícies de grupo na mesma camada de fundo e determina a ordem pai-filho pela hierarquia do DOM, sem deixar o z-index dos componentes diretos sobrepor subgrupos.
- Centraliza a identificação das raízes de composições para duplicação, colagem e inserção da Biblioteca; a seleção não depende mais da posição do grupo no array.
- Acrescenta testes de regressão para IDs duplicados, raízes fora de ordem, empilhamento visual e uso exclusivo do layout normalizado.

> Validação automatizada: workflows `Validate NEXUS` e `Validate and Release` aprovados, incluindo regressões e build do pacote. A homologação visual e funcional manual no Foundry VTT 14.360 continua necessária antes de considerar o comportamento validado na aplicação real.

## 1.0.0.228 — Integridade estrutural dos grupos do Canvas

- Centraliza a seleção estrutural de grupos e componentes independentes, preservando a identidade de grupos em seleções múltiplas.
- Corrige a seleção aditiva na árvore de camadas e o comando de reparentamento para mover unidades estruturais sem achatar subárvores.
- Valida ciclos em todas as formas de reordenação e corrige o desagrupamento simultâneo de grupos-pai e subgrupos.
- Preserva todas as raízes ao duplicar ou inserir composições da Biblioteca.
- Separa membros estruturais de membros visíveis; movimentos incluem conteúdo oculto e os limites visuais respeitam ocultação herdada.
- Aplica bloqueio herdado a movimentos, reparentamentos e reordenações, incluindo atalhos de teclado.
- Repara IDs duplicados/ausentes, pais inválidos e ciclos persistidos de forma determinística e idempotente.
- Restringe ações estruturais contextuais ao modo de edição e protege temporizadores de interação do modo de jogo.
- Acrescenta testes de regressão para seleção estrutural, normalização de hierarquia e geometria com visibilidade herdada.
- A publicação estável é executada pelo workflow oficial somente após validar o pacote e confirmar o asset nexus.zip.

> CI, testes automatizados e geração do pacote aprovados. A homologação manual no Foundry VTT 14.360 permanece pendente; esta publicação não deve ser interpretada como confirmação de validação funcional no Foundry real.

## 1.0.0.227 — Preservação da seleção múltipla no menu contextual de grupos

- Corrige o menu contextual para preservar grupos explicitamente selecionados quando o clique direito ocorre sobre um deles.
- Mantém na seleção os demais grupos completos e componentes avulsos selecionados, evitando que a operação de agrupamento receba apenas o grupo sob o ponteiro.
- Substitui a seleção somente quando o alvo do menu contextual ainda não fazia parte da seleção atual.
- Descarta grupos explicitamente selecionados que tenham perdido algum descendente da seleção.
- Adiciona testes comportamentais para preservação, substituição, seleção incompleta e alvo inválido.

> Correção estrutural. A CI e a geração do pacote não substituem a homologação manual no Foundry VTT 14.360. O checkpoint funcional permanece em 1.0.0.70 até a validação prática de seleção, agrupamento, desagrupamento, persistência e reconstrução de grupos aninhados.

## 1.0.0.226 — Preservação da hierarquia em agrupamento misto

- Corrige a seleção múltipla por Ctrl/Cmd+clique para preservar a identidade dos grupos explicitamente selecionados ao adicionar ou remover componentes.
- Descarta a seleção explícita de um grupo somente quando a seleção deixa de conter todos os seus descendentes.
- Evita que o agrupamento misto trate os descendentes de um grupo selecionado como componentes avulsos, preservando os contêineres originais como unidades hierárquicas.
- Adiciona contrato automatizado para proteger a preservação da seleção de grupos.

> Correção estrutural. A validação automatizada e a publicação do pacote não substituem a homologação manual no Foundry VTT 14.360. O checkpoint funcional permanece em 1.0.0.70 até a validação de agrupamento, desagrupamento, seleção hierárquica e persistência.

## 1.0.0.225 — Hierarquia visual e inspeção contextual de grupos aninhados

- Oculta por padrão as bordas internas dos componentes membros de grupos, mantendo a superfície externa de cada grupo visível.
- Ao selecionar um componente, revela apenas as bordas dos componentes diretamente pertencentes ao mesmo grupo; a inspeção não atravessa limites de subgrupos.
- Ao selecionar um grupo, destaca somente seus componentes diretos, preservando subgrupos como superfícies independentes.
- Mantém fundos e bordas próprios das superfícies de grupos aninhados.
- Preserva bordas individuais explicitamente configuradas e evita alterar dimensões dos componentes ao tornar suas bordas contextuais.
- Amplia os testes da hierarquia para cobrir o escopo direto da inspeção em grupos aninhados.

> Distribuição candidata à validação automatizada e homologação. A aprovação da CI e a publicação do pacote não substituem a homologação manual no Foundry VTT 14.360. O checkpoint funcional permanece em 1.0.0.70 até a conclusão dos testes de grupos aninhados, divisórias, seleção, agrupamento, desagrupamento e persistência.

## 1.0.0.224 — Correções de bordas e operações de grupos do Canvas

- Remove a supressão de segmentos de borda nos contatos entre componentes e superfícies, mantendo as bordas próprias de ambos os elementos e evitando cortes ou reconstruções por gradiente.
- Preserva as cores de borda configuradas para componentes e grupos durante os estados de seleção.
- Ajusta a disponibilidade do comando Desagrupar para considerar descendentes de grupos aninhados e exigir uma composição válida ao inferir o grupo pela seleção completa.
- Captura explicitamente a seleção usada pelo menu contextual, evitando que alterações posteriores no estado da interface mudem o alvo da operação.
- Restaura o destaque de foco da busca da Biblioteca, preservando o comportamento visual fora do Canvas.
- Amplia e atualiza os contratos automatizados de geometria, bordas, seleção e desagrupamento.

> Distribuição candidata à validação automatizada e homologação. A aprovação da CI e a publicação do pacote não substituem a homologação manual no Foundry VTT 14.360. O checkpoint funcional permanece em 1.0.0.70 até a conclusão dos testes de agrupamento, desagrupamento, grupos aninhados, bordas e persistência.

## 1.0.0.223 — Revisão estrutural do Canvas: grupos, divisórias, bordas e temas

- Preserva divisórias internas entre componentes agrupados, desenhando uma única borda por junção e mantendo os contatos parciais.
- Impede ciclos de atualização causados pelo observador de estilos das bordas conectadas, ignorando mutações internas do próprio cálculo.
- Usa a hierarquia normalizada para identificar o grupo-pai das superfícies renderizadas.
- Estende a personalização de containers do Design System às molduras de grupos e aos componentes internos, respeitando overrides individuais dos componentes.
- Mantém a aplicação dos modos Livre, Horizontal, Vertical e Grade no fluxo de normalização do layout; esta revisão não reimplementa esse motor.
- Inclui os ajustes de seleção contextual, agrupamento e desagrupamento com validação da hierarquia.

> Build candidata para validação automatizada e homologação. A publicação depende da aprovação do workflow oficial. A homologação visual e funcional no Foundry VTT 14.360 permanece obrigatória; não promover o checkpoint funcional com base apenas na CI.

## 1.0.0.222 — Correções de agrupamento e contatos simétricos do Canvas

- Corrige a captura da seleção no menu contextual para encaminhar ao agrupamento os componentes e grupos efetivamente selecionados.
- Inclui os descendentes dos grupos na seleção contextual, preservando a composição mesmo quando integrantes estão ocultos.
- Valida a hierarquia proposta antes de registrar o histórico e persistir a criação do grupo.
- Preserva subgrupos, normaliza referências de grupos-pai e cria uma moldura persistente ao redor da composição.
- Avalia os cantos de ambos os componentes de forma independente e simétrica, cobrindo contatos cardinais, parciais e diagonais sem alterar cantos não envolvidos.
- Amplia os testes de regressão para seleção de grupos, hierarquia, histórico e as quatro diagonais.

> Release publicada após aprovação das validações automatizadas e construção do pacote. A homologação manual do agrupamento, movimentação, redimensionamento, desagrupamento e persistência no Foundry VTT 14.360 ainda é necessária; esta versão é destinada a teste e não é declarada funcionalmente estável.

## 1.0.0.221 — Correções de precedência visual e bordas do Canvas

- Corrige a precedência da personalização CSS global de containers sobre as regras temáticas dos componentes comuns do Canvas.
- Preserva as configurações individuais de fundo, cor de borda e raio dos componentes.
- Mantém estados de seleção e realce sob responsabilidade da categoria de highlights.
- Reaplica a transparência das bordas compartilhadas e dos cortes parciais após a personalização de bordas.
- Sincroniza a cor de borda personalizada com o token usado pelos traços de contato parcial.
- Preserva cantos conectados de componentes e superfícies de grupo, independentemente da presença de uma cor de borda individual.
- Remove uma regra legada de superfície que já era integralmente substituída, preservando a opacidade individual.
- Atualiza testes de regressão para containers, variáveis individuais, seleção, cantos conectados e bordas compartilhadas.

> Release `v1.0.0.221` publicada após aprovação da CI, construção do pacote e confirmação do asset `nexus.zip` pelo workflow 48349730928. O manifesto estável foi sincronizado. A homologação visual e funcional manual no Foundry VTT 14.360 permanece pendente; a publicação não promove automaticamente o checkpoint funcional, que continua em 1.0.0.70.

## 1.0.0.220 — Estabilização estrutural do Canvas: contatos, seleção e grupos

- Corrige a direção dos contatos: o componente receptor ajusta seus cantos, enquanto o componente de referência preserva os cantos externos.
- Calcula intervalos parciais nas bordas receptoras e desenha apenas os segmentos expostos, sem remover trechos externos da borda.
- Unifica o contrato de borda compartilhada dos membros de grupos nos modos Padrão e Edição, preservando personalizações explícitas.
- Reforça o destaque de seleção de componentes independentes e a precedência das regras no Design System.
- Preserva a seleção múltipla ao abrir o menu contextual sobre um componente já selecionado.
- Impede que o grupo proprietário de um componente seja tratado como grupo selecionado apenas por abrir o menu contextual desse componente.
- Amplia os testes de geometria, contatos parciais, seleção, menu contextual e consistência entre modos.

> Release `v1.0.0.220` publicada após aprovação da CI, construção do pacote e confirmação do asset `nexus.zip` pelo workflow 48317384791. A homologação manual visual e funcional permanece pendente; esta versão é destinada a teste e não é declarada funcionalmente estável.

## 1.0.0.219 — Modo Edição unificado e correções de seleção/bordas do Canvas

- Unifica as antigas ferramentas de Configuração e Aparência no modo **Edição**, mantendo apenas Padrão e Edição na interface.
- Normaliza os valores legados `config` e `appearance` para Edição durante a transição, preservando compatibilidade com estados anteriores.
- Habilita seleção, agrupamento, movimentação, redimensionamento, atalhos e menus contextuais no modo Edição, incluindo componentes independentes e superfícies de grupos.
- Corrige o destaque de seleção dos componentes independentes e mantém o tratamento visual dos membros de grupos.
- Aplica contatos laterais completos entre componentes e superfícies de grupos em todo o Canvas; contatos parciais ajustam apenas os cantos envolvidos, sem ocultar bordas expostas.
- Mantém as regras de bordas conectadas compatíveis com o Design System.
- Amplia os testes automatizados de migração de modos, seleção, contatos completos/parciais e precedência CSS.

> Release publicada após aprovação da CI, construção do pacote e confirmação do asset `nexus.zip`. A homologação visual e funcional manual no Foundry VTT 14.360 permanece pendente; esta versão não é declarada funcionalmente estável.

## 1.0.0.218 — Correções de seleção, agrupamentos e cantos conectados do Canvas

- Centraliza o estado de seleção explícita de grupos e mantém suporte à seleção múltipla.
- Diferencia a seleção explícita de um grupo da seleção individual de todos os seus componentes, evitando promover automaticamente o grupo.
- Descarta referências de grupos selecionados que deixaram de existir no layout ativo e sincroniza a seleção com mudanças de layout e restauração de histórico.
- Ajusta a interação do Canvas para preservar a seleção ao clicar em uma área vazia, limpar a seleção de grupos quando começa uma seleção por área e atualizar a apresentação visual nos casos necessários.
- Reforça a especificidade dos seletores CSS responsáveis pelos cantos quadrados de componentes agrupados com bordas personalizadas.
- Amplia os testes de regressão para seleção explícita e múltipla, grupos obsoletos, seleção por área e precedência CSS.

> Build candidata para teste. CI e construção do pacote precisam ser aprovados após a integração; a homologação funcional no Foundry VTT 14.360 permanece pendente. O manifesto estável continua na 1.0.0.217 até a publicação e confirmação do pacote.

## 1.0.0.217 — Estabilização de seleção, grupos e geometria do Canvas

- Vincula cada gesto ao ponteiro que o iniciou, impedindo que eventos de outros ponteiros interfiram na operação.
- Restringe o início de gestos ao botão primário e ao ponteiro principal.
- Aplica a coordenada final de `pointerup` antes de concluir a operação e restaura o estado quando a captura do ponteiro é perdida inesperadamente.
- Corrige o desagrupamento de composições aninhadas: a operação respeita o grupo explicitamente selecionado e preserva subgrupos quando a seleção abrange a composição externa.
- Atualiza os contatos de bordas e cantos durante movimentos por ponteiro e teclado, mantendo o recálculo limitado a um quadro por vez.
- Adiciona testes de regressão para identidade do ponteiro, hierarquia de desagrupamento e atualização/remoção de classes de contato.

> CI, suíte de regressão e construção/verificação do pacote foram aprovados. Build destinada à validação manual no Foundry VTT 14.360; seleção, grupos, gestos e geometria ainda não estão homologados no cliente real.

## 1.0.0.216 — Revisão integral de seleção e geometria do Canvas

- Inclui componentes e superfícies de grupos no mesmo cálculo espacial de contato, permitindo ajustar os cantos de ambos os tipos de superfície.
- Corrige o achatamento indevido dos dois cantos de uma lateral quando apenas um trecho da borda está em contato.
- Diferencia seleção de grupo da seleção individual: selecionar um grupo destaca seu quadro, sem revelar as bordas de todos os componentes internos.
- Oculta as bordas dos membros de grupo sem contexto de seleção; ao selecionar um componente, destaca esse membro e revela discretamente os limites dos irmãos relacionados.
- Mantém a espessura reservada da borda e preserva os overrides de fundo, raio e cor quando aplicáveis.
- Consolida as regras de borda e canto que estavam duplicadas e em conflito na cascata CSS.
- Amplia os testes para contatos entre cards e quadros de grupo, contatos parciais, seleção de grupo e bordas de membros.

> A validação automatizada e a construção do pacote são gates obrigatórios do workflow. A validação visual e funcional no Foundry VTT 14.360 permanece manual; esta publicação não altera o último checkpoint funcional confirmado.

## 1.0.0.215 — Estabilidade de renderização e interação no Canvas

- Reutiliza as superfícies dos grupos durante atualizações, evitando remover e recriar toda a camada visual.
- Preserva nós e conteúdo de cards quando expressões, mídias e prévias de recursos não mudaram, reduzindo flicker e recargas desnecessárias.
- Resolve a seleção do card pela posição real do ponteiro quando um overlay ou superfície de grupo recebe o evento.
- Inclui componentes membros de grupos no cálculo de contato entre bordas e cantos, permitindo o ajuste correto dos raios.
- Mantém as bordas individuais dos componentes dentro de grupos, com espessura reservada antes e durante a seleção.
- Adiciona contratos de regressão para renderização estável, hit-test, cantos conectados e bordas dos membros de grupos.

> CI e validação automatizada aprovados; pacote Foundry construído. A validação visual e funcional no Foundry VTT 14.360 ainda precisa ser realizada com cards agrupados e não agrupados.

## 1.0.0.214 — Seleção sem alteração da geometria

- Corrige a mudança de dimensão interna observada ao selecionar e desselecionar componentes membros de grupos.
- Reserva uma borda de 1px nos membros de grupo também no estado não selecionado, mantendo-a transparente quando não há destaque.
- Faz a seleção alterar somente a cor da borda, sem introduzir uma nova largura, outline externo ou halo.
- Preserva bordas e preenchimentos individuais configurados nos componentes.
- Mantém `box-sizing: border-box` e adiciona um teste de contrato para impedir regressões de geometria.

> Build publicada após aprovação da suíte de regressão, validação do pacote e confirmação do ZIP `nexus.zip`. A validação visual no Foundry VTT 14.360 permanece necessária para confirmar a correspondência 1:1 entre estados e prévias.

## 1.0.0.213 — Build de teste: Canvas, grupos, seleção e temas

- Integra a revisão estrutural da PR #217, com renderização compartilhada das superfícies de grupo e normalização dos wrappers legados.
- Corrige o redimensionamento pelas bordas e cantos reais dos grupos, sem escalar seus componentes internos.
- Diferencia seleção explícita de grupos e seleção individual de componentes; preserva a criação de subgrupos e os quadros manuais.
- Faz o cancelamento de gestos reverter geometria e estado de histórico, evitando persistir interações incompletas.
- Unifica a herança visual de cards e grupos com os tokens do tema, preservando overrides individuais e componentes especiais.
- Ajusta o destaque de seleção para usar a borda real, sem recolorir o fundo ou criar contornos externos.

> Build publicada após aprovação da CI, validação dos contratos e confirmação do ZIP `nexus.zip` na release. A homologação funcional e visual no Foundry VTT 14.360 permanece pendente.

## 1.0.0.212 — Build de teste: ficha Canvas, grupos e persistência

- Integra a atualização de geometria e hierarquia dos grupos do Canvas, incluindo superfícies independentes, movimento e redimensionamento pelas oito alças.
- Inclui composição e transferência entre Biblioteca e ficha, com remapeamento das referências dos componentes e grupos.
- Reforça a persistência serializada das propriedades do Actor e a sincronização dos dados da ficha.
- Corrige limites do Canvas, seleção, sincronização de quadros e finalização dos gestos do ponteiro.
- Preserva dimensões inteiras dos componentes e restringe o snap da grade ao posicionamento.
- Acrescenta regressões automatizadas para geometria, hierarquia, composição, transferência e gravação de propriedades.

> Build destinada à validação funcional e visual no Foundry VTT 14.360. O CI automatizado foi aprovado; a homologação manual ainda precisa ser realizada. Esta publicação é uma build de teste, não uma declaração de conclusão da modernização.

## 1.0.0.211 — Reinício da linha de desenvolvimento sobre a base 1.0.0.185

- Restaura integralmente a árvore de arquivos da versão 1.0.0.185 como ponto de partida da nova linha.
- Atualiza a identificação do pacote e do manifesto para 1.0.0.211, sem incorporar as alterações estruturais posteriores.
- Esta versão estabelece uma base limpa para retomar o desenvolvimento e a homologação no Foundry VTT 14.360.

> A validação automatizada e a instalação no Foundry VTT devem ser confirmadas para esta nova versão. A restauração da árvore 1.0.0.185 não representa, por si só, uma homologação funcional da versão 1.0.0.211.

## 1.0.0.185 — Correções de interação e estados visuais

- A área livre do cabeçalho de cada aba da Biblioteca agora encaminha o clique para a seleção da aba, mantendo os botões de selecionar e fechar independentes.
- O estilo genérico de estado selecionado do Design System passa a atingir controles interativos explícitos, evitando aplicar automaticamente destaque de botão a qualquer contêiner com classes genéricas como `.active` ou `.is-selected`.
- Adicionados contratos de regressão para a área clicável das abas e o escopo dos estados selecionados.

> A validação automatizada do pacote foi aprovada no CI. A validação visual e funcional dentro do Foundry VTT 14.360 continua sendo um gate obrigatório antes da publicação estável.

## 1.0.0.184 — Estabilização estrutural da Biblioteca e do Editor de Fichas

- Corrige a recuperação da Biblioteca após o fechamento da última aba, recriando uma aba válida antes da próxima renderização.
- Remove registros de janelas destacadas vazias durante a restauração de sessões.
- Serializa a reabertura da mesma janela enquanto a limpeza do Workspace e o fechamento real da ApplicationV2 ainda estão em andamento.
- Expande a superfície de seleção das abas para ocupar toda a área disponível, mantendo o botão circular de fechamento independente.
- Reorganiza visualmente os menus Geral e Propriedades com estados de foco delimitados e controles consistentes.
- Padroniza o botão de criação de fluxo de comportamento e sua área de interação.
- Adiciona testes de regressão para recuperação de abas, janelas vazias, fechamento concorrente e contratos visuais.
- Em validação na branch de atualização. O manifesto estável permanece na 1.0.0.183 até a integração na main, CI, empacotamento e publicação oficial.

## 1.0.0.183 — Estabilização da Biblioteca, fluxos e Canvas

- Normaliza o estado das visualizações da Biblioteca e protege filtros de compêndios contra estado ausente ou inválido.
- Unifica a abertura da Biblioteca para reutilizar a mesma instância ApplicationV2 durante a renderização inicial.
- Evita que controles internos das abas iniciem arraste acidental e preserva os comandos de criação/fechamento.
- Reforça o contraste de componentes e grupos selecionados no Canvas usando os tokens do tema.
- Amplia o menu contextual da ficha para oferecer acesso ao layout e à aparência no Canvas.
- Adiciona tratamento visível de falhas na edição de fluxos e testes de regressão para criação de fluxos novos e existentes.
- Registra a direção e os critérios para a futura consolidação dos sete menus flutuantes em Workspace e Inspector contextual, sem remover os painéis atuais.
- CI, pacote, release oficial e manifesto estável 1.0.0.183 confirmados pelo workflow. A verificação visual e funcional no Foundry VTT 14.360 permanece manual e ainda precisa ser realizada.
- Release: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.183.

## 1.0.0.182 — Refatoração visual dos painéis flutuantes da ficha

- Habilita redimensionamento nativo dos painéis ApplicationV2, preservando os módulos de conteúdo e seus listeners.
- Adiciona uma camada visual compartilhada para superfícies, cabeçalhos, conteúdo, tipografia, foco visível e adaptação a janelas menores.
- Mantém o Design System como última folha de estilos, preservando o contrato de precedência visual.
- Aplica limites mínimos de dimensão via CSS, sem depender de opções de posição não confirmadas do ApplicationV2.
- Testes automatizados e pacote são gates de integração/publicação. A validação visual e funcional no Foundry VTT 14.360 permanece manual.

## 1.0.0.181 — Estabilização da ficha, Biblioteca e Workspace

- Serializa a criação, renderização e fechamento de janelas do Workspace para impedir instâncias concorrentes e eventos tardios sobre aplicações substitutas.
- Reutiliza adaptadores por janela lógica e protege a limpeza do runtime pela identidade da aplicação proprietária.
- Serializa a abertura pública da Biblioteca e evita reutilizar instâncias fechadas.
- Evita destacamento acidental de abas quando o arraste é cancelado; somente um drop intencional fora da aplicação solicita destacamento.
- Corrige a resolução do alvo do Inspector: operações de edição não escolhem arbitrariamente o primeiro componente de uma seleção múltipla.
- Valida o alvo de persistência dos fluxos de interação e informa quando o componente ou comando não pode ser aplicado.
- Preserva o alvo persistente do Inspector somente enquanto o componente ainda existe no layout ativo.
- Ajusta as superfícies dos inspetores para integrar Propriedades e Comportamento ao Design System.
- Adiciona regressões automatizadas para concorrência, identidade de janelas, fechamento, transferência de abas e estado do Inspector.
- CI e pacote validados. A inspeção visual e os testes interativos no Foundry VTT 14.360 continuam pendentes e não são inferidos a partir dos testes automatizados.

## 1.0.0.180 — Correções do Inspector e Biblioteca

- Mantém o alvo do Inspector ao interagir com áreas externas à seleção visual, sem apagar o componente atualmente inspecionado.
- Calcula a camada dos controles flutuantes usando apenas o painel focado e aplica tokens de tema aos painéis portaled.
- Fecha a Biblioteca ao encerrar sua última guia e encerra a janela de origem ao transferir/destacar a última guia.
- Remove os botões de reticências individuais das guias; ações de guia permanecem no menu contextual por clique direito.
- Expande a área clicável da guia, mantém o X separado e move a pesquisa para a commandbar.
- Isola os eventos de arraste das guias do arraste nativo do cabeçalho Foundry e atualiza contratos de regressão.
- CI automatizada e pacote precisam concluir com sucesso antes da publicação. Testes visuais/interativos no Foundry VTT 14.360 permanecem pendentes.

## 1.0.0.179 — Ficha: inspetores, Design System e Biblioteca Universal

- Preserva o alvo dos inspetores de Propriedades e Comportamento quando a seleção visual do Canvas é limpa, sem manter uma seleção visual falsa.
- Faz os editores de valores, redefinição de propriedades e atualização de definições usarem o alvo persistente do inspetor.
- Substitui o catálogo fixo de temas antigos pelas opções atuais do Design System e pelos perfis salvos da Biblioteca.
- Mantém dados de temas legados, mas evita que identificadores aposentados imponham paletas obsoletas sobre o tema global.
- Sincroniza o tema efetivo no wrapper, na ficha, nos painéis e na barra flutuante.
- Direciona o botão Biblioteca da ficha para a Biblioteca Universal, preservando o contexto de inserção.
- Testes automatizados e validação do pacote aprovados; validação visual/interativa no Foundry VTT 14.360 permanece pendente.

## 1.0.0.178 — Ciclo de vida unificado da Biblioteca

- Define Modelo Base, Modelo Compartilhado, Referência, Instância e Derivação Independente com IDs estáveis e proveniência.
- Atualiza o Library Store para schema 4 com migração compatível e preservação das coleções anteriores.
- Atualiza backups para NEXUS-LIBRARY/4, mantendo importação de versões 1, 2 e 3 e remapeando identidades na importação.
- Oferece importação Foundry como Modelo Base, Modelo Compartilhado ou Referência; atalhos preservam a identidade e o modo do recurso.
- Adiciona criação de Actor jogável independente a partir de um modelo, com proveniência e API de atualização seletiva de campos descritivos.
- Mantém a navegação da Biblioteca identificando Base/Compartilhado/Referência, com breadcrumbs completos e Pop-Out explícito.
- CI automatizada: 84/84 arquivos de teste aprovados; pacote nexus.zip construído, verificado e enviado.
- Release oficial: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.178; system.json e manifest.json sincronizados para 1.0.0.178.
- A validação manual de importação, permissões, compêndios, criação/atualização de Actors e comportamento de janelas no Foundry VTT 14 continua pendente.

## 1.0.0.177 — Biblioteca Explorer: layout, árvore e janelas

- Separa Pop-Out da janela (menu de três pontos) de Detach por arraste de guia para fora.
- Reorganiza a área de operação da Biblioteca: rodapé inferior comum, sem resumo nem botão Nova pasta, com Cancelar antes da ação principal.
- Ajusta a árvore para alinhamento consistente dos toggles, indentação mais econômica e nomes de pastas alinhados à esquerda.
- Ajusta a geometria do Grid para evitar sobreposição de cartões ao reduzir a altura da janela e manter espécimes de fonte dentro do cartão.
- CI: suíte automatizada aprovada; pacote nexus.zip construído e asset verificado pelo workflow oficial.
- Release oficial: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.177; manifest.json e system.json sincronizados para 1.0.0.177.
- A validação visual/funcional no Foundry VTT 14.360 permanece manual e não é declarada concluída nesta publicação.

## 1.0.0.176 — Biblioteca Explorer V2 e Workspace multi-janela

- Extrai Tree Model e renderer acessível com navegação por teclado, foco e rolagem preservados.
- Isola a seleção múltipla por chaves estáveis e mantém seleção/expansão/histórico no estado individual de cada guia.
- Introduz Workspace Core reutilizável para guias, janelas, grupos, fixação, transferência, duplicação, junção e snapshots.
- Integra a Biblioteca a múltiplas instâncias ApplicationV2, com destaque/reanexação, movimentação entre janelas e recuperação de guias ao fechar uma janela.
- Persiste sessões por usuário Foundry, com gravações serializadas e restauração validada; sessões com propriedade/ordem inconsistente agora são rejeitadas atomicamente.
- Preserva Store, Preferences, IDs, referências e espelhos de compatibilidade legados; não remove flags antigas nem reescreve a cascata CSS histórica.
- CI: 297 testes aprovados, 0 falhas, 77/77 arquivos de teste e 90/90 arquivos JavaScript verificados; pacote construído, release publicada e manifesto sincronizado.
- Release oficial: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.176.
- Drag-out, detach/attach, fechamento de janelas e restauração após reload ainda exigem validação manual no Foundry VTT 14 build 360.
## 1.0.0.175 — Correções de prévia e geometria do Canvas

- Substitui dimensões fixas de 100 × 100 px pelas dimensões canônicas de cada tipo de componente ao inserir no Canvas.
- Unifica o cálculo de posição, snapping e limites entre a prévia de arraste e a inserção definitiva.
- Adiciona uma prévia visual tipada durante o arraste, incluindo representações específicas para barras, anéis de recurso e Custom Cards.
- Mantém Custom Cards vazios visíveis como prévia de edição e apresenta seus rótulos/conteúdos no Inspector da Biblioteca.
- Remove blur, backdrop-filter e sombra do painel flutuante esquerdo, preservando o painel direito e os demais elementos.
- A importação de Actors permanece em diagnóstico até confirmar se a falha ocorre em Foundry → Biblioteca, Biblioteca → Foundry ou em ambos.
- CI e validação do pacote são gates obrigatórios. A inspeção visual/funcional no Foundry VTT 14.360 permanece manual.

## 1.0.0.174 — Auditoria e estabilização da Biblioteca

- Usa como base funcional exata a versão restaurada 1.0.0.171; as releases históricas 1.0.0.172 e 1.0.0.173 não são reutilizadas.
- Corrige a compressão vertical de linhas e ícones na navegação da Biblioteca e preserva rolagem/foco ao reconstruir a árvore.
- Corrige a geometria dos controles de abas no cabeçalho, adiciona navegação por teclado e reordenação por arrastar/soltar.
- Vincula listeners ao ciclo de renderização e cancela montagens assíncronas substituídas.
- Endurece a validação do armazenamento e das preferências contra estruturas inválidas e schemas futuros.
- Revalida dependências e obtém o snapshot mais recente nas operações concorrentes de duplicação e exclusão.
- Adiciona testes de regressão e roteiro manual para o Foundry VTT 14 build 360.
- CI e validação de pacote são gates obrigatórios. A inspeção visual/funcional no Foundry real permanece manual e não é inferida a partir do CI.

## 1.0.0.171 — Biblioteca integrada, aparência e precisão do Canvas

- Unifica o navegador de destino e o salvamento na Biblioteca original: a operação passa a aparecer em um rodapé integrado, mantendo a mesma árvore, grid/lista, pesquisa, Inspector e navegação.
- Corrige a seleção de destino por pasta e cria novas subpastas no destino selecionado; salvar/mover utiliza o identificador de pasta selecionado.
- Permite excluir pastas padrão e pessoais pelo Grid/Lista e adiciona uma ação explícita para restaurar pastas padrão ausentes, preservando pastas pessoais.
- Adiciona menu contextual de pasta no Grid/Lista, sincroniza a seleção de pasta com a barra de comandos e corrige a hierarquia da árvore lateral.
- Comprime breadcrumbs ancestrais em “…” e mantém os segmentos próximos com nomes completos; remove bordas concorrentes da pesquisa.
- Abre fluxos de importação/novo recurso em novas abas da Biblioteca e permite agrupar abas arrastando uma sobre a outra; Shift+arraste desagrupa.
- Move as preferências de aparência individual para o Estúdio de Aparência, adiciona a seção Preferências e ajusta a janela inicial para 900 × 600 px.
- Mantém o Canvas com área útil mínima de 800 × 800 px, remove padding de viewport, evita redução automática em janelas menores e arredonda geometria persistida para pixels inteiros.
- Adiciona contratos de regressão para exclusão/restauração de pastas, abas agrupadas, preferências do Estúdio e geometria.
- CI e validação automatizada são gates de publicação; teste funcional e visual no Foundry VTT 14.360 permanece manual.

## 1.0.0.170 — Correção do navegador de destino da Biblioteca

- Atualiza o caminho exibido no Inspector ao selecionar outra pasta no navegador de destino.
- Aplica o estilo dedicado ao formulário de criação de pasta.
- Adiciona contratos de regressão para o caminho selecionado e o formulário.

## 1.0.0.169 — Canvas fixo e Biblioteca visual

- Fixa o Canvas em 800 × 800 px e aplica 8 px de margem em todos os modos; viewports menores usam rolagem, sem reduzir a escala do conteúdo.
- Fixa a janela da ficha em 816 × 874 px, contabilizando separadamente o cabeçalho e a área útil do Canvas.
- Define a janela inicial da Biblioteca em 900 × 600 px e painéis laterais de 200 px.
- Integra salvamento e escolha de destino em um navegador visual de pastas dentro da própria Biblioteca, com árvore, breadcrumbs, tiles, nome, tipo e ações de confirmar/cancelar.
- Padroniza o foco da Biblioteca com ApplicationV2#bringToFront().
- Testes automatizados atualizados para as novas dimensões e o fluxo de salvamento.

## 1.0.0.168 — Biblioteca, menus contextuais e recursos da ficha

- Unifica os menus contextuais da Biblioteca, do Canvas e dos componentes em um único renderizador adaptável ao contexto, com suporte a submenus e navegação por teclado.
- Adiciona ações contextuais para pastas vazias, incluindo criação de pastas/cards e acesso às propriedades.
- Expõe seleção programática de recursos na Biblioteca e ajusta o menu de multisseleção para a ação **Compactar**, que cria conjuntos sem duplicar os recursos de origem.
- Corrige a inserção de assets nativos da Biblioteca no Canvas para instanciar o componente real, em vez de criar um cartão genérico.
- Melhora a transferência e a apresentação das barras de recurso, preservando vínculos de propriedades, rótulos, ícones, valores, cores e orientação.
- Amplia o recebimento de documentos compatíveis na ficha para incluir Items.
- CI e testes automatizados aprovados. A validação funcional no Foundry VTT 14.360 — especialmente drag-and-drop, exclusão/restauração e persistência — continua manual; o checkpoint funcional não é promovido por CI.

## 1.0.0.167 — Biblioteca: integridade e organização

- Permite remover da Biblioteca itens externos sem apagar o documento original; itens ocultos podem ser restaurados pela verificação de integridade.
- A verificação de integridade identifica pastas padrão ausentes e conteúdos padrão ocultados, permitindo restaurar itens selecionados ou todos sem sobrescrever conteúdo pessoal.
- Corrige a movimentação para a raiz para funcionar como movimento real, em vez de criar atalhos.
- Melhora a prévia de recursos com miniaturas de imagem e fallback de ícone.
- Validação automatizada em andamento. A publicação está condicionada à aprovação da CI e à confirmação do asset `nexus.zip`; teste funcional no Foundry VTT 14.360 continua manual.

## 1.0.0.166 — Biblioteca: importação inteligente e composições

- Adiciona importação em lote de pastas do mundo e compêndios, com prévia de conteúdo e destino antes da confirmação.
- Separa explicitamente cópia independente e referência UUID; cópias ficam em compêndios gerenciados pelo NEXUS e referências preservam o documento original.
- Organiza os conteúdos pela taxonomia da Biblioteca e preserva subpastas relevantes da origem.
- Introduz Composições de Conteúdo como coleção própria, distinta dos Grupos do Canvas, com criação a partir de recursos selecionados e suporte a pacotes/backups.
- Substitui a alça de arraste da ficha por **Salvar na Biblioteca**, com escolha de pasta e prévia.
- Otimiza a transferência da ficha para a Biblioteca com gravação em lote; adiciona prévia visual da posição de inserção no Canvas e loteia a inserção de cartões universais.
- CI e testes automatizados aprovados. A validação funcional no Foundry VTT 14.360 permanece manual; o checkpoint funcional continua em 1.0.0.70.

## 1.0.0.165 — Actors, Items e Cartões Universais

- Integra documentos Actor e Item entre Biblioteca, ficha e sidebar por adaptadores tipados.
- Usa uma representação universal de cartão para referências de documentos e recursos sem inserção nativa.
- Preserva UUIDs, subtipos e metadados; cópias de documentos do mundo recebem novos IDs, enquanto compêndios usam a API nativa do Foundry.
- Adiciona testes de regressão para cópia/importação de Items, cartões tipados e rejeição de destinos incompatíveis.
- `system.json` declara 1.0.0.165; `manifest.json` permanece na versão estável 1.0.0.164 até a publicação oficial.
- A validação funcional no Foundry VTT 14.360 permanece obrigatória.
- Workflow oficial `46337017585` concluiu com sucesso: pacote construído, release `v1.0.0.165` publicada, asset `nexus.zip` confirmado (542.026 bytes) e manifesto sincronizado.

## 1.0.0.164 — Atualização de metadados do pacote

- Atualiza a versão do pacote Foundry para 1.0.0.164, preservando a base funcional atual; não declara novos recursos.
- A validação automatizada e os contratos de consistência passaram após a correção documental; o workflow oficial publicará a release e sincronizará o manifesto somente após confirmar o `nexus.zip`.

## 1.0.0.163 — Atualização de metadados do pacote

- Atualiza a versão declarada do pacote Foundry para 1.0.0.163.
- Preserva o código funcional e os recursos já distribuídos na 1.0.0.162; esta publicação não declara funcionalidades novas.
- O workflow validou a suíte, construiu o pacote, publicou a release `v1.0.0.163`, confirmou o asset `nexus.zip` e sincronizou `manifest.json` e `system.json`.
- Compatibilidade declarada: Foundry VTT 14, build 360. A validação funcional foi confirmada pelo responsável do projeto; o último checkpoint funcional registrado permanece em 1.0.0.70.

## 1.0.0.162 — Biblioteca modular e transferência bidirecional (candidata)

- Introduz registro público de módulos em `game.nexus.library`, com IDs namespaced, tipos de cards versionados, providers e adaptadores de origem/destino.
- Cria pastas de módulos sob **Sistema**, incluindo subpastas declaradas e pastas por tipo de card; a preparação é idempotente.
- Mantém cards de módulos como JSON inerte, com validação, limites de tamanho/profundidade e rejeição de chaves perigosas.
- Integra atalhos ao catálogo como cards comuns na raiz ou em pastas, preservando o recurso original.
- Permite arrastar componentes, grupos e seleções da Biblioteca para a ficha, com remapeamento de IDs e posicionamento.
- Permite salvar componentes e grupos da ficha na Biblioteca por uma alça dedicada, sem interferir no arrasto normal do Canvas.
- Adiciona testes de contrato e documentação para registro modular e transferências bidirecionais.
- `system.json` declara 1.0.0.162; `manifest.json` permanece em 1.0.0.161 até a publicação e confirmação do ZIP pelo workflow.
- CI e empacotamento precisam ser aprovados. A validação visual/funcional no Foundry VTT 14.360 permanece manual; esta candidata não promove o checkpoint funcional, que continua em 1.0.0.70.

## 1.0.0.161 — Correção da Biblioteca e do Estúdio (regressão)

- Copia os resultados imutáveis do registro antes de aplicar filtros e atribuições de pasta, evitando a falha ao modificar `items` e restaurando a consulta das pastas.
- Simplifica as opções do Estúdio para não declarar `minWidth/minHeight` nem reutilizar opções herdadas congeladas no submenu do Foundry V14.
- Reduz a identificação de atalhos a um único ícone de vínculo no canto inferior direito, no estilo do Explorador do Windows.
- Mantém a remoção de atalhos no menu de contexto e no comando Excluir, sempre preservando o recurso original.

## 1.0.0.160 — Correção de localização da Biblioteca e Estúdio

- Corrige a abertura do Estúdio pelo menu do Foundry: opções de janela injetadas pelo submenu são descartadas, e o Estúdio usa geometria própria mutável.
- Atribui destinos canônicos a temas (Sistema/Aparência/Temas), fontes (Sistema/Aparência/Fontes) e estilos visuais.
- Corrige o catálogo por pasta para incluir recursos com destino padrão, mesmo sem atalhos ou atribuições pessoais.
- A atribuição pessoal prevalece sobre o destino padrão; mover entre pastas substitui a localização anterior.
- Remove filtros rígidos de tipo das pastas para permitir organizar qualquer recurso suportado.
- Atalhos passam a ser visualmente identificados e podem ser removidos diretamente sem excluir o recurso original.
- Arrastar atalhos preserva sua identidade; soltar um recurso na raiz cria um atalho visível.
- Impede que a inicialização da Biblioteca apague temas salvos ou fontes personalizadas.

## 1.0.0.159 — Biblioteca como espaço de trabalho

- Mantém somente Campanha e Sistema como pastas raiz; Sistema + deixa de ser semeada como pasta real e Recursos visuais sai de Atores.
- A raiz da Biblioteca exibe as pastas iniciais e atalhos de raiz, sem listar todos os recursos do catálogo; a busca global continua disponível.
- Migra a taxonomia v4→v5, redireciona atribuições antigas e preserva pastas pessoais, favoritos, recentes, Conjuntos e atalhos.
- Protege pastas padrão contra renomeação, movimentação e exclusão; permite operações de Explorer sobre pastas pessoais.
- Implementa recortar, copiar, colar, mover e excluir para seleção múltipla; recursos NEXUS pessoais são duplicados, referências externas viram atalhos.
- Limpa atribuições, favoritos, recentes, Conjuntos e atalhos quando um recurso pessoal é excluído.
- Define `libraryFolderId` como contrato de roteamento para provedores de módulos; recursos podem ser apresentados em classes, itens e outras pastas canônicas sem uma raiz Sistema +.
- Classifica Actors mundiais recém-criados: `player-character` em Player Characters e `npc` em Non-Player Characters, nas preferências pessoais do criador, sem alterar a pasta nativa do Foundry.
- Corrige o input `nexus-library-search` para preencher a largura disponível do grid, em vez de colapsar para zero.
- Amplia a clonagem das opções do Estúdio para incluir propriedades enumeráveis herdadas de protótipos congelados e adiciona teste de regressão.

## 1.0.0.158 — Biblioteca organizada por domínio

- Substitui a taxonomia rasa por três raízes: Campanha, Sistema e Sistema +; Favoritos e Recentes permanecem como visões.
- Organiza Atores, Itens, Registros, Mídias e Outros sob Campanha, incluindo categorias previstas para Animações e Efeitos.
- Move Temas e Fontes para Sistema/Aparência, mantendo seus identificadores e redirecionando atribuições antigas sem duplicar recursos.
- Mantém Componentes, Composições, Layouts, Modelos e Lógica sob Sistema; cria a área inicial de Módulos em Sistema +.
- Amplia a migração versionada para v4, preservando favoritos, recentes, Conjuntos, atalhos e pastas pessoais.
- Corrige a clonagem de opções do Estúdio para normalizar objetos congelados mesmo quando possuem protótipos personalizados; amplia o teste de regressão.

## 1.0.0.157 — Biblioteca mais próxima de um explorador de arquivos

- Corrige a taxonomia inicial e migração de pastas: Assets globais, Fontes, Temas e subpastas iniciais de Macros.
- Pastas exibem somente recursos atribuídos diretamente; itens de subpastas deixam de aparecer repetidos nos ancestrais.
- Arrastar uma seleção múltipla move todos os recursos selecionados para a pasta de destino em uma única atualização.
- Inspector mostra a localização pessoal real da Biblioteca com caminho hierárquico, separada da pasta de origem.
- Pastas iniciam recolhidas; removidos os controles globais de expandir/recolher.
- Pesquisa mantém apenas a borda do contêiner; input sem borda ou painel interno.
- Adiciona testes de regressão para migração v2→v3, caminhos de pasta e payload de arrasto múltiplo.

## 1.0.0.156 — Biblioteca reorganizada e correção do Estúdio

- Mantém nomes familiares do Foundry para as categorias principais, incluindo Atores, Itens, Cenas, Diários, Baralhos, Tabelas de Rolagem, Playlists, Compêndios e Macros.
- Simplifica a taxonomia inicial e migra a árvore padrão de forma versionada e idempotente, preservando pastas pessoais, atribuições e referências existentes.
- Adiciona personalização de cor e ícone para pastas, restauração do padrão e persistência da expansão/recolhimento.
- Apresenta agrupamentos multi-recurso como Conjuntos na interface, preservando o armazenamento legado e sem implementar carregamento automático de conjuntos.
- Corrige a clonagem das opções do Estúdio de Aparência para lidar com objetos de configuração congelados pelo Foundry VTT 14.
- CI e pacote em validação/publicação pelo workflow oficial. Teste visual e funcional no Foundry VTT 14 permanece manual.

## 1.0.0.155 — Reconstrução dos temas e fontes

- Substitui os presets visuais antigos por um padrão NEXUS, sete temas cromáticos e quatro temas de estilo.
- Cria Fantasia Medieval, Horror Cósmico, Herói e Cyberpunk com assinaturas tipográficas, geométricas e de superfície próprias, preservando a estrutura dos componentes.
- Reduz a biblioteca de fontes às pilhas padrão NEXUS: Inter, System UI, serifada e monoespaçada.
- Migra perfis ativos antigos para o padrão NEXUS ao normalizar o schema 4; na primeira abertura da Biblioteca, remove os perfis salvos antigos e fontes importadas da biblioteca pessoal de cada usuário, preservando estilos que não sejam fontes.
- Adiciona uma amostra CSS derivada da paleta no Inspector e mantém o editor avançado escopado no Estúdio de Aparência.
- Remove o botão de favorito dos cards em grade; a ação permanece disponível na Lista, no Inspector e na visão Favoritos.
- Preserva regras, fórmulas, schemas de documentos, IDs de recursos e conteúdo importado inerte.

## 1.0.0.154 — Isolamento dos renderizadores da Biblioteca

- Dá ao palco escalonado de temas uma classe própria, sem herdar dimensões e regras legadas de `.nexus-library-preview-stage`.
- Corrige a cascata tipográfica global para preservar as famílias declaradas pelos espécimes de fontes e pelos previews de temas.
- Unifica a resolução de famílias entre Grid e Inspector.
- Diferencia fontes registradas no Foundry, carregadas pelo Foundry, faces CSS carregadas, famílias genéricas e estados não verificáveis.
- Não declara a família efetivamente usada por glifo quando o navegador não expõe essa informação; fallback incerto permanece identificado como possível.
- Adiciona testes de geometria do palco e contratos de regressão; preserva dados persistidos e conteúdo importado inerte.

## 1.0.0.153 — Correções dos renderizadores da Biblioteca

- Aumenta os glifos da Lista para 22px, dentro de uma área de prévia de 32px; imagens e SVG usam até 28px.
- Conecta a classificação de recursos tipados à prévia semântica inerte nos cartões.
- Consulta a lista pública de fontes carregadas pelo Foundry e registra o resultado do carregamento assíncrono de cada espécime.
- Reassocia o tratamento de erro e fallback à imagem clonada na Lista.
- Acrescenta contratos de regressão para renderizadores tipados, fontes, dimensionamento e fallback.
- Não adiciona dependências externas nem altera regras, fórmulas, schemas, IDs ou dados persistidos.

## 1.0.0.152 — Pré-visualizações adaptativas da Biblioteca

- Renderiza espécimes tipográficos diretamente na área disponível, evitando reduzir um palco HTML de 320 × 280 px para miniaturas pequenas.
- Adapta amostras de fontes aos tamanhos Pequeno/Médio/Grande; simplifica a amostra em Lista para preservar legibilidade.
- Identifica explicitamente miniaturas raster e ícones para aplicar dimensionamento específico por família.
- Amplia ícones vetoriais e glifos na grade, preservando proporções de imagens e SVG.
- Mantém a prévia de tema em janela abstrata e seu renderizador proporcional dedicado.
- Preserva conteúdo importado inerte, sem captura HTML, dependências de terceiros ou cache persistente.
- Adiciona contratos de regressão para as estratégias de miniatura.
- Não altera regras, fórmulas, schemas, IDs ou formatos persistidos.
## 1.0.0.151 — Pré-visualização universal da Biblioteca

- Corrige a referência ausente de preferências no Inspector.
- Introduz Preview Renderer compartilhado para miniaturas em escala, raster e representações tipadas.
- Simplifica temas para janela abstrata sem textos ou dados de exemplo.
- Redimensiona espécimes tipográficos como conjunto, evitando cortes em fontes largas e altas.
- Mantém imagens proporcionais e conteúdo importado inerte.
- Adiciona testes de escala, seleção de renderizador e contrato do Inspector.
- Não altera fórmulas, regras, schemas, IDs ou formatos persistidos.

## 1.0.0.150 — Estabilização da Biblioteca e infraestrutura

- Unifica a pesquisa estruturada entre os provedores NEXUS e os documentos nativos do Foundry, com qualificadores, exclusões, frases e normalização consistentes.
- Serializa alterações concorrentes nas preferências da Biblioteca, preservando mutações sucessivas do mesmo usuário.
- Corrige contagens e paginação das visões inteligentes, ordem cronológica de Recentes e invalidação de operações obsoletas do Inspector.
- Mantém a seleção múltipla coerente com os recursos atualmente visíveis e sinaliza falhas parciais de provedores.
- Fortalece o ciclo de vida da Biblioteca: descarte de listeners, menus contextuais e navegação por teclado.
- Mantém falhas de inicialização de serviços visíveis nos diagnósticos.
- Corrige o cache de mídia para rejeitar substituições excessivas sem conservar dados obsoletos e aplicar eviction LRU por último acesso.
- Adiciona regressões automatizadas e roteiro manual de estabilidade para Foundry VTT 14 build 360.
- Preserva schemas, IDs, flags, formatos persistidos e regras do RPG. A validação funcional no cliente Foundry permanece pendente.

## 1.0.0.143 — Diagnóstico do sistema e cache de mídia sob demanda

- Move a criação do objeto de cache IndexedDB para o primeiro acesso a `game.nexus.media.cache`; o bootstrap mantém a compatibilidade da fachada e não instancia o cache durante `init`.
- Adiciona `game.nexus.getDiagnostics()`, snapshot somente leitura de versão NEXUS/Foundry, readiness e estados/dependências dos serviços.
- O snapshot usa somente `serviceRegistry.list()`; consultar diagnóstico não resolve nem instancia serviços lazy.
- Adiciona testes unitários para contagem de estados, imutabilidade, validação e ausência de efeitos de resolução.
- Expande o contrato de bootstrap para garantir cache e diagnóstico lazy.
- Suíte de regressão e validação do pacote passaram na main; o workflow de release confirmará e publicará o ZIP antes de sincronizar o manifesto. Teste funcional no Foundry VTT 14 build 360 permanece manual.

## 1.0.0.142 — Serviços sob demanda e fachada pública estável

- Introduz `defineAccessor()` no Service Registry para expor serviços como propriedades de objeto sem instanciá-los até o primeiro acesso.
- Mantém a fachada pública `game.nexus.*` e permite substituir uma factory por uma instância antes da primeira resolução; após inicialização, substituição continua protegida.
- Defer os serviços sem side effects de `resources`, transferências/backup da Biblioteca, registries/capabilities/pipeline/storage de mídia e registry/runtime de lógica.
- Mantém eager os serviços necessários durante `init`, incluindo Design System, catálogo da Biblioteca e classes ApplicationV2.
- Adiciona contrato de regressão para a classificação eager/lazy do bootstrap.
- CI, suíte de regressão, pacote ZIP, release v1.0.0.142, asset `nexus.zip` (501.325 bytes) e manifesto estável foram confirmados pelo workflow 46099909950. Teste funcional no Foundry VTT 14 build 360 permanece manual.

## 1.0.0.141 — Lifecycle seguro do Service Registry

- Corrige o encerramento concorrente do registro de serviços: todas as chamadas simultâneas a `dispose()` compartilham a mesma Promise.
- Bloqueia novos registros e resoluções assim que o registry entra em encerramento.
- Aguarda factories já iniciadas terminarem antes de descartar as instâncias prontas.
- Executa o cleanup em ordem inversa de criação e aguarda também os cleanups assíncronos.
- Adiciona testes de regressão para factory em andamento, chamadas concorrentes, bloqueio durante encerramento e cleanup assíncrono.
- CI passou; pacote, release e manifesto serão confirmados pelo workflow oficial. Validação funcional no Foundry VTT 14 build 360 permanece manual.

## 1.0.0.140 — Revisão arquitetural inicial e lifecycle de Actor

- Registra o mapa integrado dos subsistemas, contratos de comunicação, hotspots, etapas de refatoração e ferramentas de validação em `docs/ARCHITECTURE_MAP_2026-11-27.md`.
- Atualiza o plano estrutural para uma revisão por domínios, preservando dados, IDs, APIs e ownership.
- Extrai defaults de Actor e sincronização de textura do Token de protótipo do bootstrap para `scripts/core/actor-document-lifecycle.js`, com dependências Foundry injetadas e disposer idempotente.
- Adiciona testes unitários para defaults, preservação de textura personalizada, atualização de retrato e remoção de hooks.
- Atualiza os contratos de validação do pacote para refletir a nova fronteira de lifecycle.
- CI, pacote, release v1.0.0.140, asset `nexus.zip` (500.214 bytes) e manifesto estável foram confirmados pelo workflow 46095904917. Teste visual/funcional no Foundry VTT 14 build 360 permanece manual.

## 1.0.0.139 — Prévia fiel de temas e fontes

- Resolve o preset e o perfil visual do próprio tema selecionado, em vez de normalizar temas legados como o preset global NEXUS Escuro.
- Preserva metadados visuais seguros de temas pessoais para o grid: paleta semântica, tipografia, layout e estilos por categoria de componente; custom CSS importado permanece excluído da prévia.
- Usa um modelo de perfil compartilhado no grid e no Inspector, incluindo 18 tokens de paleta e configurações de botões, painéis, containers, destaques e campos.
- Reescreve a mini-interface temática conforme o protótipo v6, com cabeçalho, navegação, painel, cartão, destaque, barra de recurso, campo e botões; o CSS da amostra fica isolado do tema global do Foundry/NEXUS.
- Aplica a família tipográfica escolhida diretamente aos espécimes Aa, Lorem Epsum e 12345 !@#$%, e reforça o escopo para impedir que regras globais sobrescrevam a amostra.
- Adiciona regressões para tema Medieval/Georgia, paleta personalizada, estilos de componentes e metadados seguros.
- CI, pacote e publicação estável foram confirmados pelo workflow 46075237452; asset `nexus.zip` publicado (499.335 bytes) e manifesto sincronizado em 1.0.0.139. Teste visual no Foundry VTT 14 build 360 permanece manual.

## 1.0.0.138 — Biblioteca: contrato visual unificado e prévias reais

- Remove as regras concorrentes antigas da barra de pesquisa em CSS legado e substitui por um único contrato responsivo com ícone, campo e botão de limpar.
- Reutiliza um renderizador de prévia temática em grade e Inspector, usando tokens semânticos por chave canônica; aplica paleta, tipografia, geometria e controles do tema.
- Reordena a aba Padrão para mostrar identidade, metadados resumidos e a prévia; descrição, etiquetas, resumo/tipo/dimensões e fatos ficam em Detalhes.
- Move a paleta para um dropdown abaixo da amostra do tema e garante que a amostra inclua uma barra de recurso visível.
- Adiciona prévia de barra/medidor de recurso aos cartões da Biblioteca e documenta o padrão compartilhado para futuros recursos.
- CI, validação do pacote, release v1.0.0.138, asset `nexus.zip` (496.309 bytes) e manifesto estável foram confirmados pelo workflow. Teste visual real no Foundry VTT 14 build 360 continua sendo um passo manual.

## 1.0.0.137 — Correções visuais e prévias da Biblioteca
- Reescreve a prévia de fontes sem o bloco de specimen legado; a amostra mostra Aa, Lorem Epsum e 12345 !@#$% com a família real aplicada.
- Expande a prévia de tema com navegação, painel, destaque, barras e ações; move a paleta para um dropdown.
- Consolida a grade em previews 64×64, títulos limitados a três linhas, favoritos em estrela e regras finais de estilo para neutralizar a cascata antiga.
- Coloca nome e metadados resumidos dentro da aba Padrão; mantém tags, resumo e dados complementares em Detalhes.
- CI, regressões, pacote, release v1.0.0.137, asset `nexus.zip` (494.905 bytes) e manifesto sincronizado foram confirmados. A validação visual/funcional no Foundry VTT 14 build 360 ainda é necessária.

## 1.0.0.136 — Backup da Biblioteca e API de transferência

- Expõe operações públicas de backup da Biblioteca em `game.nexus.library`: exportação, preparação de importação, confirmação e importação direta.
- Mantém o fluxo de importação separado em validação/prévia e confirmação, preservando conflitos e recusando prévias desatualizadas.
- Atualiza a versão do sistema Foundry para 1.0.0.136 e o endereço do pacote da release.
- Importação/exportação é para backups de recursos da Biblioteca NEXUS; não representa transferência direta de Actors ou inventários entre fichas.
- A validação automatizada e a publicação do ZIP serão confirmadas pelo workflow de release. A validação visual/funcional no Foundry VTT 14 build 360 permanece necessária.

## 1.0.0.135 — Prévia Padrão, Inspector refinado e controles de Lista

- Renomeia a aba principal do Inspector para **Padrão** e melhora os tab buttons em um controle segmentado acessível, com estado ativo claro.
- Move as abas para o topo do Inspector; nome, descrição e metadados resumidos permanecem na aba Padrão.
- Move resumo técnico, fatos, etiquetas (incluindo tags como `style-font-core`) e metadados para Detalhes.
- Remove o título redundante da prévia de recurso e evita que o resumo de tipo/dimensões ocupe a área visual.
- Restaura a prévia tipográfica no Inspector usando a família resolvida, com espécime Aa e amostra de texto.
- Expande a leitura de paletas de tema para aceitar tokens hex personalizados e cria uma amostra de interface com as cores reais do perfil/tema.
- Faz os cabeçalhos Nome, Categoria e Tipo ocuparem toda a célula como controles funcionais; os separadores de redimensionamento permanecem independentes.
- Remove highlights de borda/outline no modo Lista; seleção fica indicada por uma superfície discreta.
- Selecionar um recurso abre o Inspector diretamente na aba Padrão.
- Adiciona contratos para organização das abas, tags, resumo técnico, fontes, temas e cabeçalhos de Lista.
- CI, regressões, pacote, release, asset `nexus.zip` (492.313 bytes) e manifesto 1.0.0.135 foram confirmados; a validação visual/funcional no Foundry VTT 14 build 360 ainda deve ser realizada após a instalação.

## 1.0.0.134 — Biblioteca compacta, Inspector separado e correção do Estúdio

- Corrige a cascata de CSS que sobrescrevia o tamanho configurado das miniaturas e impedia o Grid de aproveitar os 64 × 64 px disponíveis.
- Reorganiza os cartões para usar miniatura de 64 × 64 px, título abaixo com até três linhas e altura determinada pelo conteúdo, sem espaço vazio artificial.
- Remove padding e contornos redundantes dos cartões; mantém realce discreto para seleção e favorito compacto.
- Mostra paletas reais nos cartões de temas, em vez de um ícone genérico quando as cores estão disponíveis.
- Separa a prévia visual da aba Detalhes no Inspector; metadados, fatos técnicos, ações e atribuição de pasta ficam fora da prévia.
- Remove espécimes tipográficos e listas de fatos do bloco principal de prévia; informações da fonte ficam na aba de detalhes.
- Pastas passam a ser selecionadas com um clique e abertas com duplo clique; Enter também abre a pasta selecionada.
- Faz o Estúdio de Aparência fornecer opções ApplicationV2 mutáveis por instância e clonar profundamente as opções recebidas do submenu.
- Adiciona regressões para opções congeladas, seleção/abertura de pastas, dimensões do Grid e separação entre prévia e detalhes.
- CI, regressões, pacote, release, asset `nexus.zip` e manifesto da 1.0.0.134 foram aprovados/publicados. A validação visual/funcional no Foundry VTT 14 build 360 continua pendente.

## 1.0.0.133 — Biblioteca: Grid adaptativo e prévias proporcionais

- Isola o Grid da Biblioteca Universal das regras legadas de `nexus-library-assets`.
- Reconstrói a grade com colunas adaptativas que ocupam a largura disponível, sem impor largura máxima fixa aos cartões.
- Faz Pequeno/Médio/Grande controlar a dimensão de exibição das prévias (32/64/128 CSS px), sem exigir que os arquivos originais tenham essas dimensões.
- Redimensiona imagens preservando proporção e sem recorte; quando a miniatura não existe ou falha, apresenta um ícone representativo do recurso.
- Separa a estrutura dos cartões Grid e das linhas Lista; o Grid mostra miniatura e nome, sem rótulos de categoria/tipo.
- Trata pastas como elementos de navegação, sem tipo/categoria e sem participação nas facetas.
- Mostra “Aa” na prévia de fontes e reduz o espécime do Inspector para “Aa” + “Lorem ipsum dolor sit amet.”.
- Reposiciona o favorito no canto superior direito dos cartões.
- Atualiza os contratos de regressão para o novo comportamento.
- CI, validação automatizada e geração do pacote aprovadas; validação visual/funcional no Foundry VTT 14 build 360 ainda pendente.

## 1.0.0.132 — Biblioteca: lista, previews e organização de mídia

- Corrige a tabela da Biblioteca para usar exatamente as colunas Nome, Categoria e Tipo; pastas mantêm o nome na primeira coluna e são identificadas como pasta na coluna Tipo.
- Nome passa a alternar a ordenação A–Z/Z–A ao clicar no cabeçalho; a ordenação de pastas acompanha a direção selecionada.
- Fontes e temas usam somente ícone e nome no grid, mantendo prévias detalhadas no Inspector.
- Descrição do recurso passa a aparecer abaixo da prévia no Inspector.
- Ícone da Biblioteca fica no cabeçalho nativo da janela; breadcrumb mantém apenas o caminho e os separadores.
- Documenta a movimentação lógica de recursos entre pastas e a limitação da API pública FilePicker V14 para movimentação física.
- Define o armazenamento canônico de configurações pequenas como registros JSON no libraryStore, evitando arquivos minúsculos separados.
- Mantém a correção de opções mutáveis da ApplicationV2 no Estúdio de Aparência; não reintroduz objetos congelados.

## 1.0.0.131 — Prévias de temas e fontes, filtros de lista

- Expande a prévia de temas em grade com título, subtítulo, texto normal, bold/italic, highlight, barras de progresso, botões primário/secundário, campo e paleta de cores derivada do próprio tema.
- Na lista, temas usam um marcador compacto com fundo, cor de destaque e borda correspondentes ao tema.
- Fontes passam a mostrar Aa em destaque e Lorem ipsum com amostras bold/italic; o Inspector mostra espécime completo com a família tipográfica resolvida.
- Amplia o catálogo de fontes de sistema com pilhas distintas para Roboto, Impact/display, Segoe Script/cursiva, Georgia/serifada e Monospace, sempre com fallback local.
- Lista simplificada para Nome, Categoria e Tipo; remove Tamanho, Modificado e Etiquetas das colunas.
- Categoria e Tipo abrem filtros pesquisáveis diretamente nos cabeçalhos da lista; as opções disponíveis são sugeridas pelo catálogo. Etiquetas permanecem nos detalhes e podem ser encontradas pela busca global.
- Mantém pastas primeiro em ordem alfabética e recursos depois em ordem alfabética; remove qualquer seletor redundante de ordenação de pastas.
- Breadcrumb passa a usar separadores /, mantendo a navegação de caminho.
- Atualiza contratos de regressão para fontes, miniaturas de tema, filtros, cabeçalhos e colunas redimensionáveis.
- A validação automatizada e a publicação do pacote serão confirmadas pelo workflow. A validação visual/funcional manual permanece necessária no Foundry VTT 14 build 360.
## 1.0.0.130 — Navegação real de pastas e prévias visuais ampliadas

- A Biblioteca agora mostra as pastas filhas diretamente no conteúdo, como o Explorador de Arquivos; abrir uma pasta altera o caminho e permite navegar de volta/subir.
- Corrige Assets globais para atuar como pasta-pai e exibir Fontes, Imagens, Ícones, Texturas e Outros arquivos, em vez de filtrar apenas recursos do tipo asset.
- Mantém a estrutura de pastas ao navegar e mostra itens correspondentes às pastas de categoria; as fontes nativas continuam classificadas em Assets globais → Fontes.
- Amostras de fonte aplicam explicitamente a família CSS resolvida em cada elemento; a pilha Monospace usa uma fonte monoespaçada tanto no Aa quanto na amostra maior.
- Prévia de tema em grade agora ocupa aproximadamente 84% da área útil do cartão e mostra painel, hierarquia de texto, botão e campo em tamanho legível.
- Prévia de fontes em grade ampliada e com família tipográfica real; a lista permanece compacta.
- A janela padrão da ficha de personagem foi ampliada para 1100 × 920 e agora pode ser redimensionada, permitindo que o Canvas padrão de 800 × 800 apareça mais próximo do tamanho configurado.
- Adiciona contratos de regressão para navegação de pastas, classificação de fontes, amostras tipográficas, mockup de temas e tamanho inicial da ficha.

## 1.0.0.129 — Biblioteca: pesquisa única, lista alinhada e prévias reais

- Corrige a barra de pesquisa para ter uma única borda externa; input, ícone e botão de limpar permanecem sem molduras internas ou focus ring duplicado.
- Reposiciona o breadcrumb com alinhamento vertical, ícones de contexto (Biblioteca, Favoritos, Recentes, Coleção, Atalho e Pasta) e rótulo truncado corretamente.
- Reconstrói as linhas de lista com uma célula Nome composta por miniatura + texto, alinhada com os cabeçalhos; ícones não invadem nem deslocam o nome.
- Mostra categoria, tamanho, modificação e etiquetas nas colunas correspondentes; metadados ausentes permanecem como —.
- Implementa redimensionamento individual das colunas Nome, Categoria, Tamanho e Modificado por arraste e teclado, com largura mínima e persistência durante re-renderização da janela.
- Corrige o contrato de classificação da barra: A–Z/Z–A, categoria, origem, tamanho, modificação e etiqueta agora aceitam todos os modos ascendentes e descendentes, sem voltar silenciosamente para Nome A–Z.
- Categoria e etiqueta têm listas de sugestões pesquisáveis por datalist, usando categorias e etiquetas existentes no catálogo.
- Fontes nativas exibem uma amostra tipográfica (Aa, Lorem ipsum e caracteres acentuados) com a família resolvida.
- Temas/perfis visuais exibem miniatura de painel, botão e campo; o Inspector mostra a prévia do perfil com sua tipografia, paleta e geometria.
- Categoriza os temas como **Coleções visuais** na Biblioteca e migra apenas o nome da pasta padrão “Temas” para “Coleções visuais”, sem alterar pastas personalizadas nem os dados dos perfis.
- Mantém as fontes em Assets globais → Fontes e os temas em NEXUS → Coleções visuais, preservando referências e ações de aplicação.
- Adiciona contratos de regressão para pesquisa, breadcrumb, lista, colunas redimensionáveis, opções de ordenação e prévias de fonte/tema.

## 1.0.0.128 — Biblioteca: Explorer limpo, pastas reais e lista compacta

- Remove o item pseudo-pasta "Todas as pastas"; o texto passa a ser o cabeçalho da árvore e a Biblioteca abre os recursos no painel principal.
- Mantém a árvore hierárquica e faz pastas pai incluir recursos atribuídos às subpastas.
- Mapeia pastas padrão para o conteúdo correspondente do catálogo: documentos Foundry, assets, fontes, temas, componentes, layouts, templates e lógica.
- Adiciona ao catálogo as pilhas de fontes nativas usadas pelo NEXUS (Inter, System UI, Arial e Monospace), com metadados e resolução para prévia/inspeção.
- Esconde a seção Coleções quando não há coleções; criação de coleção passa a ser uma ação contextual após seleção múltipla e clique direito.
- Adiciona seleção múltipla com Ctrl/Cmd e Shift; o menu contextual cria uma coleção com as referências selecionadas sem duplicar documentos.
- Reconstrói a visualização em lista como linhas compactas com ícone adaptativo e colunas Nome, Categoria, Tamanho, Modificado e Etiquetas.
- Adiciona classificação por tamanho, data de modificação e etiqueta, além de nome, categoria e origem; sugere etiquetas disponíveis no filtro.
- Preserva o tamanho e a data de modificação quando o provedor os fornece; documentos do mundo Foundry expõem o timestamp real de modificação. Valores ausentes são exibidos como —, sem inventar metadados.
- Implementa redimensionamento funcional da navegação e do Inspector por alças de 6 px sem moldura permanente, com mouse/touch e teclado; largura limitada para manter o conteúdo utilizável.
- Remove bordas duplicadas de botões de expandir pasta, breadcrumbs, navegação, pesquisa e comandos; bordas de highlight aparecem apenas em hover, foco ou seleção.
- Atualiza contratos de regressão para árvore, lista, fontes, seleção múltipla, coleções contextuais e redimensionamento.
- CI e pacote de validação aprovados; teste visual/funcional no Foundry VTT 14 build 360 ainda depende do usuário.

## 1.0.0.127 — Biblioteca: janela nativa e interface compacta

- Move as abas para o cabeçalho nativo da janela ApplicationV2, removendo o título duplicado e a sensação de uma janela interna.
- Remove a moldura externa de painel da Biblioteca e elimina os divisores/botões aparentes de redimensionamento; mantém a organização em navegação, conteúdo e Inspector sem caixas redundantes.
- Reorganiza a navegação em uma única barra plana com voltar, avançar, subir nível, breadcrumb e um único campo de pesquisa.
- Consolida Novo, Recortar, Copiar, Colar, Renomear, Excluir, Atualizar, Classificar, Visualizar, Filtros e opções adicionais em uma única barra de comandos.
- Converte os comandos principais em ícones com rótulos acessíveis e tooltips, sem texto repetido nos botões.
- Move o menu Novo para junto do botão na barra de comandos, abrindo o menu ancorado ao botão em vez de exibi-lo no rodapé da árvore.
- Reduz densidade visual e dimensões da navegação, das visões inteligentes, pastas e cartões; remove bordas, fundos e superfícies internas redundantes.
- Adiciona classificação por nome crescente/decrescente, tipo e origem, preservando o estado independente por aba.
- Preserva catálogo universal, preferências, IDs, referências e operações de recursos já existentes.
- Testes automatizados e pacote Foundry aprovados; validação visual/funcional no Foundry VTT 14 build 360 ainda necessária.

## 1.0.0.126 — Biblioteca em janela com abas e comandos

- Converte a experiência da Biblioteca em uma janela de navegação com abas independentes e estado próprio por aba.
- Adiciona histórico Voltar/Avançar, navegação por breadcrumb, retorno ao nível superior e pesquisa posicionada junto ao caminho.
- Adiciona barra de comandos para Novo, Atualizar, Recortar, Copiar, Colar, Renomear e Excluir, conectada às operações existentes.
- Permite redimensionar a árvore de navegação e o Inspector, com persistência das dimensões e controles acessíveis.
- Compacta os controles e recuos da árvore hierárquica e elimina indicadores de expansão duplicados.
- Reconcilia o estado e o histórico das abas quando pastas são excluídas.
- Reutiliza o catálogo, as preferências e os serviços existentes da Biblioteca; não cria um armazenamento paralelo.
- Inclui contratos automatizados para abas, histórico, comandos, separadores e hierarquia.
- Validação visual e funcional no Foundry VTT 14 build 360 necessária após instalação; CI e empacotamento não substituem o teste no cliente real.

## 1.0.0.125 — bootstrap orientado a dependências

- Adiciona `resolveSync` e `initializeSync` ao registro de serviços para construção síncrona e ordenada durante o hook `init` do Foundry.
- Migra Design System, biblioteca de perfis, Estúdio, recursos, bridge de documentos, Registry/Transfer/Backup/Aplicação da Biblioteca, serviços de Mídia e Registry/Runtime/integração da Lógica para factories com dependências explícitas.
- Mantém as fachadas públicas `game.nexus.*` e a ordem de inicialização compatível com o Foundry.
- Adiciona testes de resolução síncrona, dependências, lazy creation e rejeição explícita de factories assíncronas no caminho síncrono.
- CI: sintaxe, grafo de módulos e regressões passaram; validação do pacote aprovada.
- A extração da ficha, listeners, CSS, templates e validador segue planejada por domínio; teste visual/funcional no Foundry VTT 14 continua pendente.

## 1.0.0.124 — revisão arquitetural e contratos de serviço

- Adiciona registro de serviços NEXUS com factories, dependências explícitas, resolução sob demanda, compartilhamento de instâncias, detecção de dependências circulares, diagnóstico e encerramento reverso.
- Publica os serviços centrais existentes em `game.nexus.services`, mantendo as APIs `game.nexus.*` para compatibilidade.
- Extrai os contratos de eventos de interação e Foundry para `scripts/core/logic-events.js`; schemas deixam de depender dos módulos de engine/integração.
- Adiciona testes do registro de serviços e do grafo de imports para caminhos locais quebrados e ciclos estáticos.
- Adiciona revisão arquitetural de ponta a ponta e plano incremental, com hotspots, ownership, riscos e etapas de modernização.
- Corrige o estado e a formatação do README.
- CI validou 70/70 scripts/assets por sintaxe e 50/50 arquivos de teste; validação do pacote aprovada.
- A migração completa do bootstrap para DI, extração da ficha/CSS/templates e teste visual no Foundry VTT 14 permanecem etapas futuras.

## 1.0.0.123 — Biblioteca: taxonomia, hierarquia e criação universal

- Inicializa uma estrutura de pastas por domínio (Atores, Itens, Cenas, Documentos, Baralhos, Tabelas de rolagem, Áudio, Compêndios, Macros, Assets globais e NEXUS) apenas uma vez, preservando pastas existentes.
- A estrutura de Atores usa tags para classificar Player/NPC/criatura; não cria subpastas rígidas por tipo de ator.
- Organiza Itens em Classes, Origens, Legados, Ações e Itens, com subpastas de equipamentos, armas, armaduras, consumíveis e contêineres; não adiciona categoria de itens mágicos.
- Localiza os tipos de elementos de cena e mantém a taxonomia livre e reorganizável.
- Adiciona árvore hierárquica com expandir/recolher, recorte, cópia organizacional, colagem, movimentação, renomeação e exclusão segura por menu contextual.
- Adiciona ação universal Novo: pasta, importação de asset por FilePicker do Foundry, atalho por UUID/referência, layout e componente.
- Importação de mídia cria metadados na Biblioteca pessoal; os arquivos são enviados para a pasta de dados NEXUS pelo serviço nativo do Foundry.
- Padroniza previews quadrados e sem moldura interna; seleção de recurso destaca apenas a borda, sem painel preenchido.
- Adiciona testes de migração, taxonomia, atalhos, duplicação de árvore e contratos visuais/contextuais.
- A validação visual/funcional no Foundry VTT 14 build 360 permanece necessária.

## 1.0.0.122 — Biblioteca: pesquisa estruturada e transferência nativa

- Adiciona consulta avançada com termos combinados, frases entre aspas, qualificadores type:, source:, folder:, tag:, name: e exclusão por -termo.
- Amplia o índice de compêndios com campos de metadados e descrição, usando CompendiumCollection.getIndex({ fields }) sem carregar documentos completos em massa.
- A pesquisa considera nome, subtipo, pasta, descrição, identificador e metadados indexados; mantém carregamento paginado e verificação de permissões.
- Cards de documentos Foundry emitem o formato nativo de arraste por UUID, permitindo que diretórios, Canvas e fichas compatíveis executem seus próprios fluxos de drop.
- Componentes pessoais salvos podem ser arrastados diretamente para o Canvas da ficha; a posição respeita escala, limites e snap da grade ativa.
- A janela da ficha passa a permanecer fixa em 800 × 836 px; as dimensões internas do Canvas continuam independentes.
- Adiciona testes de consulta, metadados indexados, contratos de arraste, inserção no Canvas e geometria fixa.
- A validação visual e funcional no Foundry VTT 14 build 360 permanece pendente.
## 1.0.0.121 — Biblioteca NEXUS e refinamento da ficha

- Corrige a chamada dos métodos estáticos de DialogV2 na Biblioteca e no adaptador de temas, preservando o contexto da classe; isso corrige o caminho que podia causar o erro de leitura de `prompt` ao gerenciar pastas e coleções.
- Reorganiza os filtros como popover compacto sobre a área de trabalho, sem reservar uma linha alta no layout.
- Corrige a pesquisa para ter uma única superfície visual: o contêiner mantém borda/fundo e o input interno fica transparente e sem borda própria.
- Padroniza a área de miniatura dos cards e apresenta paletas de temas em prévias compactas.
- Permite definir/remover miniaturas personalizadas por URL HTTP(S) ou caminho relativo seguro, com validação no Core.
- Aumenta a altura inicial da ficha de 800 para 836 px, mantendo largura 800 px e redimensionamento.
- Amplia contratos automatizados para os fluxos alterados. Validação visual e funcional no Foundry VTT 14 build 360 permanece pendente.

## 1.0.0.119 — sidebar nativa e workspace sem colunas fantasmas

- Remove o override que reconstruía a geometria da sidebar do Foundry e aplicava dimensões aos painéis em vez dos controles de navegação.
- Estiliza os botões V14 pela estrutura real documentada no projeto: #sidebar-tabs > menu > li > button[role=tab], preservando a geometria e o controlador nativos.
- Corrige o workspace para ocupar uma única coluna útil; os rails flutuantes não deixam 72 px reservados no Canvas.
- Ao limpar a seleção, invalida o alvo retido do Inspector; seleção singular continua sendo autoritativa e a seleção múltipla não aponta para um componente arbitrário.
- Adiciona contratos de regressão para a estrutura de sidebar, geometria do workspace e limpeza de foco.
- CI, pacote e release devem ser confirmados pelo workflow; teste visual/funcional no Foundry VTT 14 build 360 permanece necessário.

## 1.0.0.118 — sidebar nativa, foco inteligente e Canvas

- Preserva a estrutura e a geometria nativas da sidebar do Foundry, apresentando os tab buttons como controles individuais no rail, sem convertê-los em conteúdo do painel.
- Centraliza normalização da seleção e resolução do alvo do Inspector; IDs inválidos e referências obsoletas não alimentam mais os editores.
- Faz o Estúdio de Aparência usar a mesma classe ApplicationV2 no menu de Configurações e na abertura direta, com referência singleton limpa no fechamento.
- Corrige a composição de colunas do modo padrão/play para que o Canvas ocupe o workspace, sem colunas editoriais ocultas.
- Aumenta a altura inicial da ficha de 850 para 900 px e normaliza o dimensionamento interno para reduzir cortes.
- Adiciona contratos de regressão para foco, sidebar, modo play e abertura do Estúdio.

## 1.0.0.117 — rails independentes e seleção contextual do inspetor

- Corrige a especificidade do CSS legado que reaplicava superfície de painel ao rail direito; o contêiner agora é explicitamente transparente e somente os botões individuais recebem fundo, borda e sombra.
- Unifica a apresentação de Biblioteca, layouts e adicionar página no mesmo padrão de botões independentes do rail esquerdo.
- Invalida o alvo do inspetor ao mudar para seleção múltipla e sincroniza/limpa os atributos de destino dos campos, impedindo que propriedades antigas continuem apontando para outro componente.
- Faz o duplo clique no Canvas abrir a janela flutuante ApplicationV2 de Propriedades, eliminando o caminho legado de edição inline.
- Testes de contrato adicionados para portal flutuante, estilos independentes, seleção e abertura do inspetor.
- **Validação no Foundry VTT 14 build 360 pendente:** testar visualmente o rail direito e o fluxo completo de seleção/edição após instalar o pacote.

## 1.0.0.116 — navegação flutuante, chrome limpo e compatibilidade de ícones

- Remove o contêiner de sidebar direita da ficha; os botões de layout e o acesso à Biblioteca são portados para controles flutuantes independentes.
- Mantém os botões de layout com superfícies individuais, sem painel compartilhado atrás deles.
- Remove o fundo/borda/sombra externos da action bar atrás dos 10 slots da Hotbar e da moldura da lista de jogadores, preservando slots, macros, controles e entradas de jogadores.
- Corrige o seletor global de tipografia: as exclusões de ícones passam a ser condições compostas do mesmo elemento, evitando que fontes de perfil substituam a família nativa do Foundry/Font Awesome.
- Atualiza contratos de regressão para a nova navegação e para as superfícies nativas.
- CI: 64/64 scripts e 43/43 arquivos de teste; pacote ZIP validado.
- **Validação manual pendente:** conferir visualmente botões flutuantes, ícones, fontes, Hotbar e lista de jogadores no Foundry VTT 14 build 360.

## 1.0.0.115 — preservação ampliada de ícones

- Amplia a auditoria de Font Awesome para regras legadas de controles de ApplicationV2, conteúdo de componentes, trilhos flutuantes, Hotbar e navegação.
- Corrige seletores genéricos de `font-family: inherit` que podiam sobrescrever a família de fonte de botões ou spans com classes Font Awesome.
- Corrige o seletor global de tipografia: as exclusões de classes de ícone passam a ser aplicadas ao próprio controle, não a seus descendentes.
- Adiciona teste automatizado dedicado à preservação das fontes de ícones em controles nativos e superfícies NEXUS.
- Mantém a sidebar vertical nativa, o Estúdio responsivo e o restante das correções da 1.0.0.114.
- **Teste manual pendente:** conferir glifos na sidebar, Canvas, Hotbar, ficha, Biblioteca, Estúdio, controles de janela e painéis no Foundry VTT 14 build 360.

## 1.0.0.114 — Sidebar nativa, Estúdio responsivo e correção de ícones

- Restaura a navegação vertical original do Foundry VTT, removendo o bloco de CSS que convertia a navegação e os painéis da sidebar para uma faixa horizontal.
- Mantém a largura padrão do Foundry e preserva todas as abas nativas e adicionadas por módulos; o NEXUS continua aplicando apenas o tema das superfícies e diretórios.
- Preserva os ajustes independentes de largura e espaçamento do Chat, sem interferir na orientação da navegação.
- Corrige a tipografia compartilhada dos botões para que controles com classes Font Awesome próprias não recebam um reset de fonte/peso que possa quebrar seus glifos.
- Torna o Estúdio de Aparência mais responsivo, reduzindo os limites mínimos da janela e permitindo reutilizar a mesma instância pelo menu de Configurações e pela abertura direta.
- Acrescenta contratos de regressão para a sidebar vertical, o dimensionamento responsivo do Estúdio e a preservação das fontes de ícones.
- **Teste manual pendente:** abrir o Estúdio no Foundry VTT 14 build 360; conferir os ícones gerais, controles de janela, barra de ferramentas, painéis, sidebar vertical e compatibilidade com módulos.
- Sem alterações em regras mecânicas, schemas de Actors/Items ou dados persistidos.

## 1.0.0.113 — Dock compacto de navegação do sidebar

- Reorganiza as abas nativas do Foundry VTT 14 em uma única faixa horizontal contínua.
- Substitui os slots fixos de 34 px por espaços flexíveis, distribuídos igualmente na largura já disponível da sidebar.
- Remove a quebra em múltiplas linhas e evita rolagem horizontal na navegação.
- Usa estados de hover discretos e indicador inferior para a aba ativa, preservando foco visível por teclado.
- Mantém todos os elementos, a ordem DOM, os ícones Font Awesome/SVG, os handlers e o controlador nativo de abas; nenhuma aba de recurso é ocultada.
- Não altera a largura padrão da sidebar nem a estrutura dos painéis.
- Atualiza o contrato automatizado para exigir navegação em linha única e slots flexíveis.
- **Teste manual pendente:** verificar a quantidade real de abas, legibilidade e precisão dos alvos de clique, módulos que acrescentam abas, recolhimento da sidebar e troca entre todas as abas no Foundry VTT 14 build 360.
- Sem alterações em regras de RPG, schemas ou dados persistidos.

## 1.0.0.112 — Chat lateral com densidade adaptativa

- Adapta o espaçamento interno do chat à largura real disponível, por meio de CSS Container Queries, sem modificar a largura padrão da sidebar.
- Em áreas estreitas, reduz margens e padding dos cartões sem diminuir o tamanho da fonte.
- Em áreas mais largas, aplica espaçamento moderadamente mais confortável.
- Mantém imagens, vídeos e iframes dentro da largura da mensagem; tabelas extensas podem rolar dentro do próprio conteúdo.
- Preserva a estrutura DOM, os handlers, o controlador de abas e os dados de mensagens nativos do Foundry.
- Inclui contratos de regressão para os breakpoints do contêiner e para o comportamento de mídia/tabelas.
- **Teste manual pendente:** conferir no Foundry VTT 14 build 360 o chat em larguras diferentes, mensagens com mídia/tabelas, compositor e rolagem.
- Sem alterações em regras de RPG, schemas ou dados persistidos.

## 1.0.0.111 — Chat lateral de largura completa e visual compacto

- Corrige os seletores para o DOM real do Foundry VTT 14: o histórico é OL.chat-log, sem o ID #chat-log usado por regras antigas.
- Faz histórico, controles e formulário de mensagem ocuparem a largura disponível da sidebar, removendo a restrição estreita de 300 px.
- Compacta espaçamentos, cabeçalhos e conteúdo dos cartões para uma apresentação mais densa e integrada, inspirada na ergonomia de temas compactos.
- Mantém o controlador nativo de abas, os handlers, a estrutura de mensagens e os dados persistidos.
- Adiciona testes de contrato para os seletores e dimensões do DOM real.
- **Teste manual pendente:** conferir largura, quebra de conteúdo, rolagem, controles e composição de mensagem no Foundry VTT 14 build 360.
- Sem alterações em regras de RPG, schemas ou dados persistidos.

## 1.0.0.110 — Correção da estrutura real da navegação lateral

- Corrige a navegação da sidebar no DOM real do Foundry VTT 14: transforma `#sidebar-tabs > menu.flexcol` em faixa horizontal com quebra de linha.
- Dimensiona os controles na hierarquia observada `NAV > MENU > LI > BUTTON`, sem substituir elementos, handlers, ordem ou controlador nativo de abas.
- Mantém a correção tipográfica Font Awesome da 1.0.0.109 e acrescenta testes de regressão para o DOM real.
- **Teste manual pendente:** confirmar no Foundry VTT 14 a disposição horizontal, os ícones, o recolhimento e a troca de abas.
- Sem alterações em regras, dados persistidos ou schemas.

## 1.0.0.109 — Correção da fonte dos ícones nativos da sidebar

- Pacote preparado e validado automaticamente no GitHub Actions; disponibilizado para teste no Foundry VTT 14.

- Corrige a herança tipográfica global que substituía a fonte Font Awesome em botões nativos do Foundry VTT 14, fazendo os glifos aparecerem como quadrados.
- Mantém a fonte de perfil nos controles comuns e preserva as classes/fonte nativas dos controles Font Awesome.
- Adiciona teste de contrato para impedir regressão dessa regra.
- **Limitação conhecida:** a navegação ainda aparece vertical na captura enviada. Esta versão corrige a causa confirmada dos ícones; o layout horizontal continua sob investigação e não é declarado concluído.
- Sem alterações nas regras, dados persistidos ou schemas do sistema.

## 1.0.0.108 — Consolidação do sidebar Foundry V14 e pacote para teste

- Publicação estável autorizada pelo mantenedor antes da validação manual; o pacote será disponibilizado para teste e poderá ser substituído se necessário.

- A publicação estável foi autorizada pelo mantenedor antes da validação manual; a confirmação visual/funcional no Foundry permanece pendente.

- Inclui a reconstrução completa do layout da sidebar integrada na PR #95, com navegação horizontal, painéis dimensionados de forma isolada e preservação do controlador nativo do Foundry.
- Atualiza os contratos de regressão do layout e mantém a cobertura automatizada da estrutura CSS.
- Não altera regras mecânicas, dados persistidos de Actors/Items ou schemas de campanha.
- Pacote disponibilizado para teste do mantenedor no Foundry VTT 14 build 360.
- **Validação manual pendente:** posição da navegação, ícones, troca de abas, rolagem/altura dos painéis e compatibilidade com abas de módulos. CI e empacotamento não substituem esse teste no cliente real.

## 1.0.0.107 — Pacote de teste do sidebar Foundry V14

- Publica na branch `main` a revisão consolidada do CSS do sidebar, com navegação horizontal e separação entre controles de abas e painéis de conteúdo.
- CI, validação de regressões, empacotamento, publicação do GitHub Release `v1.0.0.107`, confirmação do asset `nexus.zip` e sincronização do manifesto foram concluídos.
- Mantém os elementos, a ordem DOM, os handlers de navegação e os glifos nativos do Foundry.
- Destina-se à validação manual no Foundry VTT 14 build 360: orientação das abas, ícones, troca de abas e apresentação dos painéis.
- Não altera regras de mesa, dados de Actors/Items ou schemas persistidos.
- A validação funcional no cliente real permanece pendente até o teste do mantenedor. A publicação e o empacotamento automatizados não equivalem à confirmação visual/funcional.

## 1.0.0.106 — Correção dos seletores nativos do sidebar V14

- Revisa o CSS da navegação lateral após a correção anterior não produzir alteração visual no cliente.
- Passa a dimensionar explicitamente os controles nativos `.tab.sidebar-tab` dentro de `.sidebar-tabs`, além dos seletores de compatibilidade.
- Mantém a faixa de navegação horizontal com quebra de linha para abas adicionais, sem reordenar elementos nem substituir handlers.
- Preserva a fonte, o peso e os glifos Font Awesome fornecidos pelo Foundry.
- Atualiza os testes de contrato para exigir os seletores específicos dos controles V14.
- A validação automatizada e o empacotamento são executados pelo workflow. A confirmação visual/funcional no Foundry VTT 14 build 360 permanece pendente; esta publicação não altera o último checkpoint funcional.

## 1.0.0.105 — Correção estrutural do sidebar Minimal UI

- Corrige os seletores do sidebar para alcançar a navegação e o painel de conteúdo dentro da estrutura ApplicationV2 do Foundry VTT 14.
- Reorganiza a faixa de abas horizontalmente, com rolagem horizontal para conjuntos de abas extensos.
- Ajusta dimensões, alinhamento, espaçamento e estados visuais dos botões de navegação.
- Preserva a ordem DOM, os elementos, os handlers e a seleção nativos do Foundry; não recria nem reordena abas.
- Mantém a família e o mapeamento dos ícones sob responsabilidade do Foundry/Font Awesome, sem impor uma fonte substituta pelo NEXUS.
- Atualiza testes de contrato para a estrutura ApplicationV2, orientação horizontal, rolagem e preservação da fonte dos ícones.
- CI e empacotamento automatizados serão confirmados pelo workflow desta publicação. A validação visual/funcional no Foundry VTT 14 build 360 permanece pendente; esta versão é destinada à rodada de testes do mantenedor.

## 1.0.0.104 — CSS avançado no Estúdio de Aparência

- Adiciona modo CSS avançado com edição independente por categoria visual.
- Permite personalizar estados base, hover, foco e ativo, incluindo sombras, transformações, transições e animações predefinidas.
- Aplica o CSS em tempo real na prévia e salva no perfil NEXUS-DESIGN/3.
- Mantém importação compatível com perfis NEXUS-DESIGN/1 e /2.
- Valida propriedades e seletores permitidos; bloqueia URLs, imports, código executável e seletores globais.
- A versão 1.0.0.104 foi publicada após aprovação do CI, empacotamento e confirmação do asset.

## 1.0.0.103 — Estúdio, navegação Minimal UI e ícones

- Corrige a construção do Estúdio de Aparência: opções herdadas e opções recebidas pelo menu do Foundry são copiadas para estruturas mutáveis antes de chegar ao ApplicationV2.
- Adiciona regressão para opções de janela congeladas e para o contrato de construção do Estúdio.
- Reorganiza a navegação nativa do sidebar em uma faixa horizontal superior, preservando a ordem DOM original: a sequência vertical passa a ser lida da esquerda para a direita.
- Mantém os handlers e a seleção de abas do Foundry; nenhuma aba é recriada ou reordenada pelo NEXUS.
- Amplia as exclusões de tipografia global para aliases Font Awesome legados.
- A validação visual final depende de execução no Foundry VTT 14 build 360.

## 1.0.0.102 — Restauração dos ícones nativos do Foundry

- Remove a regra global que forçava todos os ícones Font Awesome para a mesma família e peso, causando glifos ausentes em controles nativos do Foundry VTT 14.
- Devolve ao Foundry o controle da família, peso e mapeamento dos ícones solid, regular, light e demais estilos.
- Mantém a tipografia personalizada do NEXUS isolada dos elementos de ícone.
- Preserva as correções de layout dos diretórios e do Estúdio de Aparência integradas na versão anterior.
- Adiciona teste de regressão para impedir que uma regra global volte a sobrescrever a fonte dos ícones.
- Publicação autorizada pelo mantenedor após CI e empacotamento; a validação visual no cliente Foundry VTT 14 build 360 continua necessária. A publicação não promove o checkpoint funcional.

## 1.0.0.101 — Refinamento do Estúdio e correções da interface Foundry

- Reorganiza o Estúdio de Aparência com melhor distribuição de espaço: navegação compacta, filtro de categoria no editor central e catálogo de elementos com prévias individuais à direita.
- Aumenta a largura inicial da janela e melhora o comportamento responsivo para reduzir cortes e compressão dos controles.
- Reforça a preservação da fonte dos ícones Font Awesome do Foundry ao aplicar tipografia de tema.
- Corrige molduras e bordas redundantes nos wrappers de diretórios nativos (Actors, Items, Scenes e demais abas), mantendo separadores discretos nos itens e estados de hover/foco.
- Adiciona contratos automatizados para a estrutura do Estúdio e o escopo das correções do chrome.
- CI e empacotamento automatizados aprovados. O workflow publicou o GitHub Release v1.0.0.101 como release padrão; como a validação visual no Foundry VTT 14 build 360 permanece pendente, o manifesto estável foi restaurado para 1.0.0.100. A release .101 está disponível no GitHub, mas não foi validada manualmente no cliente.

## 1.0.0.100 — Estabilização da interface e estilos por categoria

- Adiciona o preset **Foundry VTT**, preservando a aparência nativa das janelas, diretórios, navegação e superfícies do Foundry; aplicações próprias do NEXUS continuam usando os tokens do sistema.
- Restringe a tipografia global às superfícies temáticas do NEXUS e preserva a renderização nativa dos ícones; valores numéricos usam tipografia monoespaçada com algarismos tabulares para manter alinhamento.
- Expande o Estúdio de Aparência com categorias recolhíveis para botões, painéis, containers, destaques e campos, incluindo cores, bordas, espessura e arredondamento.
- Evolui os perfis para NEXUS-DESIGN/2, mantendo a importação de perfis NEXUS-DESIGN/1 e a normalização segura dos novos estilos.
- Adiciona acesso à Biblioteca Universal pelo menu de configurações do sistema, reutilizando a mesma instância e o mesmo contexto já usados pela ficha.
- Inclui contratos de regressão para estilos por categoria, tema nativo do Foundry, tipografia de dados e abertura da Biblioteca.
- Mantém a compatibilidade declarada com Foundry VTT 14 build 360. A publicação de distribuição 1.0.0.100 foi autorizada pelo mantenedor após CI e empacotamento aprovados; a validação visual e funcional no cliente real permanece pendente, e o checkpoint funcional confirmado continua sendo 1.0.0.70. A validação visual e funcional no cliente real continua necessária antes de considerar a interface confirmada.

## 1.0.0.99 — Editor flutuante, tipografia nativa e refinamento visual

- Restaura os trilhos flutuantes do editor da ficha e a abertura das ferramentas em janelas ApplicationV2 independentes, removendo o menu lateral permanente da área útil da ficha.
- Reassocia o ciclo de vida das janelas à renderização e ao fechamento da ficha, preservando painéis abertos durante atualizações e limpando recursos ao fechar.
- Ajusta o Design System para não reconstruir a antiga barra lateral interna da ficha.
- Preserva a família tipográfica nativa dos ícones Font Awesome do Foundry; a tipografia configurada no perfil continua aplicada às superfícies de texto sem substituir fontes de ícones.
- Refina o Estúdio de Aparência: compacta a toolbar, equilibra a coluna de pré-visualização e melhora as amostras de botões, painéis, campos e barras de rolagem.
- Adiciona contratos de regressão para a arquitetura flutuante, o ciclo de vida das janelas, a preservação dos ícones nativos e a densidade visual do Estúdio.
- Mantém a compatibilidade declarada com Foundry VTT 14 build 360; a validação visual e funcional no cliente real continua pendente.
- O manifesto original só é sincronizado com a versão 1.0.0.99 depois que o workflow aprova os testes, gera o pacote e confirma o asset `nexus.zip`.

## 1.0.0.98 — Consistência de seleção e temas

- Unifica a cor de destaque dos grupos selecionados e em inspeção com o token semântico `--nexus-highlight-color`, evitando que regras legadas substituam a paleta ativa.
- Alinha os contornos de seleção compartilhados entre componentes e grupos ao mesmo token de destaque.
- Adiciona contratos de regressão para impedir o retorno de cores fixas ou divergentes nos estados de seleção e inspeção de grupos.
- Publicada como release estável 1.0.0.98 após aprovação da validação automatizada e confirmação do asset `nexus.zip`; a validação visual e funcional dentro do Foundry VTT 14 build 360 continua pendente.

## 1.0.0.97 — Em desenvolvimento

- Reorganiza o Estúdio de Aparência com navegação interna por seções e prévia conjunta de painéis, containers, botões, tipografia, campos de texto, seletores, áreas de texto e rolagem.
- Aplica a tipografia do perfil globalmente às superfícies do Foundry, preservando fontes de ícones e código; unifica as superfícies do Chat e arredonda os controles de janela.
- Remove os trilhos flutuantes externos da ficha e restaura a navegação minimalista pelos painéis internos, sem alterar os controles nativos de navegação do Foundry.
- Conecta a ficha à Biblioteca Universal e remove a antiga visualização embutida da Biblioteca.
- Mantém estados acessíveis nas abas do Estúdio e limpa a seleção do Canvas ao fechar os painéis Propriedades/Comportamento.
- A validação visual e funcional no Foundry VTT 14 build 360 continua pendente.
- Recupera a inserção segura de imagens da coleção de mídia na Biblioteca da ficha.
- Protege a atualização de definições reutilizáveis contra versões desatualizadas e alterações concorrentes da instância.
- Consolida o histórico do changelog e alinha os metadados da release estável.
- Adiciona contratos de regressão para a integração da Biblioteca e para a consistência documental.
- Esta versão é uma base de desenvolvimento, ainda não publicada; a última release estável é a 1.0.0.96.

## 1.0.0.96 — Integração nativa e geometria responsiva do Foundry

- Consolida a integração do Design System com as superfícies nativas de configuração do Foundry, sem substituir nem reimplementar `UIConfig` ou `SettingsConfig`.
- Padroniza a geometria dos controles nativos a partir da altura configurada no perfil visual, com limites responsivos e dimensionamento coerente dos ícones.
- Evita cortes nos controles laterais, permite navegação horizontal em listas longas de cenas e diferencia estados de cena visualizada e ativa.
- Mantém trilhos flutuantes da ficha com rolagem vertical independente e dimensões alinhadas aos controles nativos.
- Preserva foco visível por teclado e respeita `prefers-reduced-motion`.
- Adiciona contratos automatizados e roteiro de validação manual para telas estreitas, cenas numerosas, temas, acessibilidade e clientes GM/jogador.
- Publicada como release estável 1.0.0.96 após validação automatizada do pacote e confirmação do asset `nexus.zip`.
- A validação funcional e visual no Foundry VTT 14 build 360 continua pendente; a publicação não representa aprovação desses testes manuais.

## 1.0.0.95 — Design System global e Biblioteca Explorer

- Consolida o Design System estrutural para fichas, aplicações NEXUS e superfícies nativas selecionadas do Foundry, preservando handlers e janelas de módulos de terceiros.
- Vincula os trilhos flutuantes à janela ApplicationV2 da ficha para acompanhar o empilhamento nativo do Foundry, sem camada global independente.
- Remove o efeito de vidro dos controles flutuantes, unifica botões/ícones e remove sombras de texto do padrão visual.
- Simplifica a barra da Biblioteca com pesquisa unificada, filtros recolhíveis e controles compactos.
- Reorganiza favoritos e pastas, adicionando hierarquia, subpastas, movimentação por arrastar/soltar e exclusão recursiva sem apagar recursos.
- Corrige a prévia de paletas no Inspector e adiciona prévias visuais tipadas e seguras para componentes e assets.
- Normaliza dimensões do Canvas e dos componentes em múltiplos de 10 px; ajusta a barra de recurso para 220×60.
- Adiciona testes automatizados de regressão, contratos do Design System, migração/hierarquia de pastas e grade de dimensões.
- Não altera regras mecânicas do RPG nem schemas mecânicos de Actors/Items. Validação visual e funcional no Foundry VTT 14 build 360 continua necessária após a instalação.

## 1.0.0.94 — Biblioteca Universal e shell visual estabilizados

- Consolida a janela independente da Biblioteca Universal em três áreas: navegação por categorias, exploração de recursos e Inspector contextual.
- Isola a rolagem da navegação, da lista de recursos e do Inspector; adapta a disposição para janelas estreitas.
- Restringe dimensões de miniaturas e prévias de mídia para evitar transbordamento; mantém controles nativos de áudio e vídeo sem pré-carregamento.
- Adiciona prévias tipadas no Inspector para mídia, composições, layouts, modelos, componentes, estilos e definições lógicas, sem executar payloads importados.
- Corrige a chave de filtragem das RollTables e padroniza a apresentação de controles nativos do Foundry preservando seus handlers.
- Inclui testes de contrato e regressão para a interface da Biblioteca e seus filtros.
- Não altera regras mecânicas, schemas persistidos de Actor/Item ou dados de campanha.
- Build destinada à validação no Foundry VTT 14 build 360; inspeção visual e funcional no cliente real continua pendente.

## 1.0.0.93 — Refinamento da interface NEXUS

- Corrige a precedência visual dos trilhos flutuantes da ficha: ao focar a ficha, seus controles voltam à frente de painéis inativos; o painel realmente focado continua acima dos trilhos.
- Ao interagir com a ficha ou com seus trilhos, solicita a elevação da janela da ficha pela API da própria ApplicationV2, sem impor z-index global às janelas de terceiros.
- Expande a aplicação do shell visual compartilhado para todas as aplicações NEXUS ApplicationV2, não apenas diretórios nativos allowlisted.
- Redesenha a Biblioteca com tokens semânticos do Design System, filtros responsivos, navegação, cartões e Inspector consistentes.
- Padroniza controles nativos do Foundry como grupos flutuantes e atualiza Sidebar, navegação, Hotbar e lista de jogadores.
- Apresenta mensagens do Chat como cartões unificados e adapta mídia enriquecida nativa (imagens, GIFs, vídeos, áudio, links e embeds) ao tema, sem executar conteúdo importado.
- Inclui teste unitário para a precedência dos trilhos flutuantes.
- Build para validação no Foundry VTT 14 build 360; a inspeção visual/funcional real continua pendente.

## 1.0.0.92 — Design System e Inspector de Aparências para Foundry VTT 14

- Integra o Design System global do NEXUS às superfícies nativas selecionadas do Foundry, com temas de sistema, campanha e usuário.
- Adiciona perfis visuais versionados com 18 cores semânticas, tipografia, densidade, espaçamento, geometria e opções de acessibilidade.
- Adiciona o Estúdio de Aparência ApplicationV2, com prévia local, diagnóstico de contraste, importação/exportação e salvamento explícito por escopo.
- Integra perfis completos à coleção canônica de temas da Biblioteca Universal e preserva compatibilidade dos backups NEXUS-LIBRARY/1 e /2 com o formato /3.
- Adiciona prévia isolada de perfis no Inspector e ações explícitas para aplicar à campanha (GM, com confirmação) ou à aparência pessoal, respeitando permissões.
- Inclui testes automatizados para normalização, permissões, persistência, prévias, importação/exportação, aplicação contextual e proteção contra schemas futuros.
- Build de teste para Foundry VTT 14 build 360. A validação visual e funcional em clientes GM e jogador continua pendente; esta versão não é checkpoint funcional confirmado.

## 1.0.0.91 — Biblioteca universal integrada

- Integra a Biblioteca universal com provedores NEXUS e Foundry, catálogo paginado e resolução sob demanda de recursos.
- Adiciona janela independente e Explorer integrado à ficha, com filtros, favoritos, recentes, pastas, coleções e ações contextuais respeitando permissões.
- Adiciona backup completo, prévia e mesclagem de importação sem sobrescrita automática, além de contrato extensível para adaptadores de transferência.
- Expande a área Lógica com integração de eventos do Foundry, executores Core seguros, simulação de Fluxos e editores sequenciais/grafo com schemas visuais e acessibilidade por teclado.
- Mantém dados importados inertes e verifica permissões do usuário originador para ações sobre Actors.
- A publicação pelo GitHub Actions ocorre somente após aprovação do CI, incluindo sintaxe, regressões, schemas, manifestos, templates, estilos e empacotamento do ZIP.
- Testes funcionais no Foundry VTT 14 build 360 ainda pendentes; esta versão não deve ser considerada validada no cliente até essa etapa.

## 1.0.0.90 — Biblioteca Explorer unificada

- Substitui a navegação fragmentada por uma experiência universal com Todos os itens, Favoritos, Recentes e acesso direto às coleções especializadas.
- Agrega as coleções persistidas em uma visão transversal sem alterar os tipos semânticos dos itens.
- Adiciona pastas pessoais livres ou vinculadas a uma coleção; pastas e atribuições permanecem nas preferências do usuário.
- Gera chips de filtro a partir das etiquetas realmente salvas, sem manter opções técnicas hard-coded.
- Padroniza cartões genéricos com prévia, título e metadados; aplica o mesmo modo de grade/lista às coleções visíveis.
- Amplia o Inspector com prévias seguras e edição de nome, descrição, etiquetas e pasta.
- Adiciona duplicação com nova identidade e exclusão controlada; ativos lógicos com dependentes registrados não podem ser excluídos.
- Espelha operações de CRUD nas flags legadas correspondentes, preservando compatibilidade com consumidores existentes.
- Mantém o armazenamento canônico, as estruturas legadas e a separação entre definições reutilizáveis e instâncias.
- Ações específicas de aplicação/inserção continuam nos espaços especializados quando o tipo exige configuração própria.
- Inclui testes de regressão e atualiza README, roadmap, visão do projeto e contrato da Biblioteca.
- Publicada como release de teste para Foundry VTT 14 build 360 após CI e pacote aprovados. O teste visual/funcional no Foundry real continua pendente; esta versão não é checkpoint funcional confirmado.

## 1.0.0.89 — build de teste da ficha no Foundry VTT 14

- Gera uma versão identificável para a rodada de testes manuais da ficha de personagem no Foundry VTT 14 build 360.
- Não inclui correções funcionais na ficha nesta versão: o código de execução permanece igual ao estado publicado na 1.0.0.88.
- A ficha ainda não é considerada concluída; problemas encontrados durante o teste devem ser registrados e corrigidos em alterações posteriores.
- O manifesto estável permanece apontando para 1.0.0.88 até que o GitHub Actions valide e publique o pacote `nexus.zip` da 1.0.0.89.

## 1.0.0.88 — build para teste no Foundry VTT 14

- Prepara a publicação da etapa atual da Biblioteca, incluindo o menu contextual para excluir pastas pessoais sem remover os itens armazenados.
- Mantém a versão identificada como build de teste; a validação visual e funcional no Foundry VTT 14 build 360 continua pendente.
- O manifesto estável será atualizado somente depois que o GitHub Actions validar e anexar `nexus.zip` à Release `v1.0.0.88`.

## Em desenvolvimento — revisão da Biblioteca e do Inspector

- Reorganiza o Inspector em seções compactas com navegação por ícones para aparência, dados, interações e opções avançadas.
- Adiciona exclusão de pastas pessoais pelo menu contextual; os itens permanecem na Biblioteca e apenas perdem a associação com a pasta.
- Atualiza o Inspector após salvar metadados para evitar exibir dados antigos.
- Substitui filtros textuais repetidos por seletores compactos e mantém os controles de grade/lista por ícones.
- Consolida regras visuais da grade, cartões e rolagem com uma camada de estilos compartilhada.
- Torna a predefinição de barra neutra e sem vínculo automático com PV; remove o marcador de proficiência da Biblioteca sem remover a mecânica das perícias.
- Acrescenta testes estáticos para os novos contratos da Biblioteca.
- A validação visual e funcional no Foundry VTT 14 build 360 continua pendente; esta etapa não altera a versão estável nem o manifesto.

## 1.0.0.87

### Biblioteca e área Lógica
- Agrupa Propriedades, Regras, Comportamentos, Fluxos e Funções sob a seção Lógica da navegação, preservando seus tipos e contratos especializados.
- Adiciona Propriedades e Funções às coleções visíveis da Biblioteca, incluindo leitura das flags legadas.
- O Inspector passa a apresentar a prévia visual de mídia/estilos e uma representação somente leitura do payload lógico, com esquema, estado, dependências e permissões.
- Alterações de metadados dos ativos lógicos atualizam também o registry em memória quando possível.
- Adiciona alternância entre grade e lista e controle de tamanho das miniaturas nas coleções.
- Mantém os payloads como dados inertes; a prévia não executa HTML, CSS, JavaScript ou expressões.

### Correções e validação
- Inclui uma verificação adicional dos controles de visualização e da prévia anexada ao Inspector.
- Corrige a ausência da prévia contextual no Inspector genérico.
- Adiciona testes de regressão para navegação Lógica, preview seguro, compatibilidade legada e modos de visualização.
- A validação visual/funcional no Foundry VTT 14 build 360 continua necessária antes de considerar a interface confirmada.

## 1.0.0.86

### Biblioteca — correção da apresentação dos cartões
- Corrige a estrutura dos cartões para manter a prévia quadrada na parte superior e o título em uma faixa separada abaixo.
- Neutraliza regras antigas de grid com duas colunas que podiam reposicionar o título ao lado do visualizador.
- Aplica a mesma orientação vertical aos cartões das coleções genéricas, mantendo o nome legível e quebrando linhas quando necessário.
- Mantém navegação, seleção, dados persistidos e configurações dos itens sem alterações.

### Validação e limites
- Acrescenta verificações automatizadas para a ordem vertical entre prévia e título.
- A confirmação visual final ainda depende de abrir a Biblioteca no Foundry VTT 14 build 360.
- Esta versão corrige a apresentação da Biblioteca; a área visual unificada Lógica e seus editores especializados continuam como próxima etapa.

## 1.0.0.85

### Núcleo Lógica
- Adiciona registry de ativos tipados: Propriedades, Regras, Comportamentos, Fluxos e Funções.
- Adiciona validação plugável por subtipo, dependências tipadas, detecção de referências ausentes e ciclos.
- Adiciona persistência da Lógica na Biblioteca, com leitura compatível das coleções antigas e proteção contra exclusão de ativos referenciados.
- Adiciona runtime declarativo com condições avaliadas pelo parser seguro, ações/funções registradas explicitamente, permissões, limites e diagnóstico.
- Evolui o armazenamento da Biblioteca para schema 2 e inclui coleções de Propriedades e Funções nos backups.

### Infraestrutura de mídia
- Adiciona serviço de capabilities nativas e decodificação de imagem via createImageBitmap quando suportada pelo ambiente.
- Adiciona pipeline de adaptadores sob demanda, com fallback quando um adaptador não consegue processar o arquivo.
- Adiciona contrato de Workers de mesma origem para processamentos pesados, com timeout e mensagens correlacionadas.
- Adiciona adaptador de upload Foundry usando FilePicker.upload e respeitando CONST.UPLOADABLE_FILE_EXTENSIONS.
- Adiciona roteador para storage externo configurado, cache IndexedDB local e chave de cache SHA-256.
- Expõe os serviços em game.nexus.logic e game.nexus.media.

### Limitações e validação
- Não inclui binários FFmpeg/libdav1d/libopus/libjxl; decodificação AV1/JXL via WASM permanece pendente.
- Nenhum backend externo vem configurado por padrão.
- A interface unificada Lógica ainda não está implementada.
- A versão precisa de teste funcional no Foundry VTT 14 build 360; CI automatizado não substitui essa validação.

## 1.0.0.84

### Biblioteca — nomenclatura final e títulos dos cartões

- Padroniza as origens como **Padrão**, **Pessoais**, **Módulos** e **Complementos**, mantendo os mesmos termos na navegação e nos filtros.
- Mantém a distinção entre tipo de conteúdo e origem: componentes, composições, modelos, temas, fluxos, regras, estilos visuais, comportamentos e mídia.
- Ajusta os nomes visíveis das coleções para a terminologia aprovada, sem alterar IDs internos ou formatos persistidos.
- Reforça a exibição dos títulos abaixo das prévias quadradas, com quebra em até duas linhas para evitar que nomes desapareçam ou sejam cortados.
- Preserva o layout de três áreas: navegação, grade de conteúdos e painel de detalhes/configuração.

### Validação e limites

- Acrescenta verificações automatizadas para os nomes Padrão/Pessoais e para a presença dos títulos nos cartões.
- A aparência final ainda precisa ser conferida no Foundry VTT 14 build 360; testes automatizados não substituem a inspeção no cliente real.

## 1.0.0.83

### Biblioteca — navegação, nomenclatura e apresentação

- Corrige a seleção exclusiva das origens da Biblioteca: elementos NEXUS, módulos, extras e conteúdo pessoal.
- Remove listeners duplicados que podiam disputar a seleção da origem e o estado ativo dos botões laterais.
- Corrige a filtragem entre elementos padrão e elementos pessoais, evitando que os dois conjuntos apareçam/ocultem incorretamente.
- Introduz filtros de origem nas coleções: NEXUS, módulos, extras e criados por mim, com classificação por metadados de origem.
- Padroniza os cartões em proporção quadrada, com miniaturas contidas e nomes legíveis.
- Isola a rolagem das grades para impedir que cabeçalhos, cards e inspector disputem a mesma área e cortem itens.
- Torna as ações de salvar elemento e salvar composição mais explícitas na interface.
- Remove a nota interna `nexus-library-definition-note` dos inspetores.
- Renomeia os conceitos visíveis para termos mais claros: Elementos, Composições, Automações, Aparências, Modelos de ficha e Interações.
- Preserva os identificadores internos e o formato dos dados para não quebrar fichas, módulos ou conteúdo já salvo.

### Validação e limites

- Testes automatizados de navegação por origem, exclusividade do estado ativo, proporção quadrada, rolagem independente e remoção da nota interna.
- Validação de pacote aprovada no GitHub Actions.
- A confirmação de aparência e comportamento no Foundry VTT 14 build 360 ainda depende de teste no cliente real.

## 1.0.0.82

### Biblioteca — reconstrução da interface e persistência

- Reconstrói a janela da Biblioteca com estrutura fixa e consistente: barra superior, busca/filtros, navegação lateral, área central de cards e inspector contextual.
- Todas as categorias passam a usar o mesmo padrão de layout, com rolagem independente e limites explícitos para miniaturas, cards e detalhes.
- Corrige a sobreposição vertical e a disputa entre regras antigas de grid/flex que causavam a navegação e os cards a ocuparem áreas incompatíveis.
- Permite salvar a configuração de um asset diretamente do inspector como modelo reutilizável, antes mesmo de inseri-lo na ficha.
- Centraliza a persistência de componentes/cards, grupos/blocos, layouts, temas e coleções no armazenamento unificado da Biblioteca.
- Mantém sincronização das flags legadas para compatibilidade com leitores existentes e migração progressiva.
- Salvamento de metadados das coleções passa a criar/atualizar sempre o armazenamento canônico.
- Mantém a separação entre modelo e instância: alterações aplicadas na ficha não modificam o modelo salvo.
- Adiciona testes de regressão para persistência canônica e compatibilidade legada.

### Validação e limites

- Validação de pacote, sintaxe, templates, estilos e testes de regressão automatizados aprovada.
- A aparência e os fluxos precisam de confirmação visual dentro do Foundry VTT 14 build 360; o screenshot do cliente real ainda é necessário para validar dimensões, rolagem, foco e interação.

## 1.0.0.81

### Biblioteca — janela unificada estilo Explorador

- Consolida a Biblioteca em navegação lateral, área central de itens e inspector contextual.
- Expõe categorias de modelos de ficha, assets salvos, mídia, estilos visuais, regras e comportamentos, lendo o armazenamento unificado com fallback para as flags legadas.
- Adiciona pastas personalizadas por coleção, atribuição de itens a pastas e navegação pelas pastas na barra lateral.
- Adiciona favoritos e itens recentes, com filtros dedicados.
- Permite editar metadados seguros (nome, descrição, etiquetas e pasta) sem executar conteúdo importado.
- Adiciona prévias seguras para mídia compatível, amostras de cores, expressões de regras e resumo de comportamentos.
- Adiciona overrides de nome, dimensões e cores ao inserir um layout salvo; o modelo original permanece intacto.
- Padroniza os painéis de detalhes e os controles da Biblioteca em diferentes larguras.

### Validação e limites

- Testes automatizados de organização da Biblioteca, preservação de modelos, overrides e regressões de pacote.
- Conteúdos executáveis importados permanecem inertes.
- A renderização visual e o fluxo de uso ainda precisam de confirmação em uma instância real do Foundry VTT 14 build 360.

## 1.0.0.80

### Comportamentos
- Renderiza a combinação salva no próprio botão de atalho, em um elemento de texto explícito; mantém a label durante captura, Escape e persistência.
- Alinha os cabeçalhos de gatilhos e condições com o botão + fixado à direita.
- Força os painéis de gatilhos e condições a usar a mesma largura de grid, box sizing e espaçamento.
- Mantém a edição de condição sem um controle Ativo fictício: condições são expressões avaliadas no fluxo; a ativação individual pertence às ações e a ativação geral pertence ao fluxo.

### Biblioteca — fundação
- Adiciona `scripts/core/library-store.js`, serviço independente do DOM com contrato unificado de coleções.
- Define coleções para componentes, grupos, layouts, modelos, assets, mídia, temas, estilos, regras, comportamentos e fluxos.
- Adiciona normalização JSON, limites de profundidade/tamanho/quantidade, migração explícita das flags legadas e merge com políticas skip, duplicate e replace.
- Expande backup para `NEXUS-LIBRARY/2`, preservando leitura retrocompatível de `NEXUS-LIBRARY/1`.
- Backup e restauração agora carregam também modelos, mídia, estilos, regras e comportamentos armazenados nas coleções pessoais.

### Limitações e validação
- A nova estrutura é a fundação de dados; a interface unificada e a migração persistente para armazenamento canônico ainda não estão concluídas.
- Conteúdo avançado permanece dado inerte durante importação; nenhuma string de código é executada pelo parser.
- Esta versão será empacotada e validada pelo workflow de release da `main` antes da publicação do manifesto.
- Teste funcional no Foundry VTT 14 build 360 continua necessário; esta publicação disponibiliza a etapa atual para teste, não representa a conclusão da Biblioteca unificada.

## Próxima versão — Biblioteca Explorer (em desenvolvimento)

### Interface
- Reorganiza a Biblioteca como uma janela única estilo Explorador de Arquivos, com navegação vertical à esquerda, área de itens ao centro e inspector contextual à direita.
- Padroniza grade, seleção, superfícies, espaçamento e largura dos painéis de detalhes entre Assets, Fluxos, Temas e Layouts.
- Adiciona navegação em árvore por Assets, itens pessoais, Fluxos, Temas, Layouts, Modelos de ficha, Assets salvos, Mídia, Estilos, Regras e Comportamentos.
- Conecta as coleções complementares ao armazenamento unificado com fallback de leitura das flags legadas.
- Apresenta itens dessas coleções em cartões e permite consultar metadados no inspector, sem executar conteúdo importado.
- Inclui itens das coleções complementares na busca compartilhada.
- Mantém a interface responsiva: em larguras menores, a navegação vira faixa horizontal e o inspector passa abaixo da listagem.

### Escopo ainda pendente
- Pastas hierárquicas personalizáveis, favoritos, recentes e filtros completos.
- Editores e prévias específicos para modelos de ficha, assets salvos, mídia, estilos, regras e comportamentos; por enquanto, essas coleções têm visualização de metadados.
- Editor de overrides para layouts e integração plena de todas as coleções com aplicação na ficha.
- Validação visual e funcional no Foundry VTT 14 build 360.

## 1.0.0.79

### Refinamento do editor de comportamento
- Novo fluxo começa vazio, sem gatilho, condição ou ação predefinidos.
- Remove o botão duplicado "Novo fluxo" do estado vazio; o botão + da barra é o único ponto de criação.
- Reorganiza gatilhos com seletor e combinação de teclas em colunas proporcionais; remove o painel escurecido e a legenda "Interação".
- Corrige a exibição dos atalhos para combinações legíveis, como "Shift + C".
- Alinha gatilhos e condições em colunas simétricas, sem cartões internos escurecidos.
- Padroniza os botões + de gatilhos, condições e ações.
- Condições e fórmulas passam a usar campos expansíveis até cinco linhas, com rolagem após esse limite.
- Remove a legenda "Fórmula" e mantém nome acessível no campo.
- Habilita o buscador de propriedades em expressões de condição com {{...}}, fórmulas e demais campos textuais de configuração de ações.
- Remove a divisória inferior da barra de fluxos.
- Transforma o estado ativo do fluxo em um controle visual de alternância ligado ao checkbox real.

### Validação
- Testes de regressão adicionados para fluxo inicialmente vazio e campos expansíveis com buscador de propriedades.
- Validação automatizada e teste de pacote Foundry serão executados pela CI.
- Teste visual e funcional no Foundry VTT 14 build 360 permanece necessário.

## 1.0.0.78

### Editor de comportamento e expressões
- Reorganiza a barra de fluxos: adicionar, ativar/desativar, renomear, salvar na biblioteca, duplicar e excluir ficam juntos, ao lado das abas.
- Permite renomear o fluxo pela ação de edição na barra, sem manter um campo de nome grande dentro do painel.
- Exibe atalhos diretamente no botão de captura (ex.: Shift + C), sem legenda auxiliar abaixo.
- Alinha os gatilhos em colunas consistentes e padroniza o botão de adicionar em Gatilhos, Condições e Ações.
- Remove o seletor visual Todas/Qualquer; expressões de condição passam a aceitar AND, OR, NOT, XOR, NAND e NOR, além de &&, || e !.
- Preserva a semântica de combinação antiga dos fluxos salvos para compatibilidade.
- Permite editar o nome de cada ação; ordem numérica, tipo, setas de reordenação e exclusão ficam na mesma linha.
- Mantém ações, gatilhos e condições existentes e adiciona duplicação de fluxos com novos identificadores internos.
- Padroniza a cor de fundo e a borda das superfícies de grupos, independentemente da profundidade e das cores individuais anteriormente salvas.

### Referências futuras
- A resolução de propriedades de outros atores e itens por UUID ou aliases legíveis não faz parte desta versão. A base atual continua usando caminhos de propriedades seguros; referências cruzadas exigirão um resolvedor contextual e identificadores estáveis.

### Validação
- Testes automatizados adicionados para precedência e operadores booleanos.
- GitHub Actions: validação estática, regressões e geração do pacote Foundry aprovadas.
- Teste visual e funcional no Foundry VTT 14 build 360 ainda necessário.

## 1.0.0.77

### Grupos e editor de comportamento
- Corrige o cálculo de cantos conectados para preservar os quatro cantos arredondados das superfícies de grupos.
- Remove contornos externos duplicados e padroniza bordas e fundos de grupos aninhados, sem inserir espaçamento artificial entre grupos adjacentes.
- Uniformiza o desenho de Gatilhos, Condições e Ações no editor de Comportamento, com cartões, cabeçalhos, campos e espaçamentos consistentes.
- Remove o seletor genérico de modificadores dos gatilhos. Atalhos de teclado passam a ser configurados pela captura da combinação completa (por exemplo, Shift + C).
- Sinaliza conflitos quando a mesma combinação e fase (pressionar/soltar) já está atribuída a outro fluxo de componente no mesmo Canvas.
- Mantém a leitura de modificadores de atalhos já salvos para compatibilidade com fluxos existentes.

### Validação
- GitHub Actions: validação estática, regressões, sintaxe e geração do pacote Foundry aprovadas.
- O aviso de conflito cobre os atalhos NEXUS presentes no Canvas; não declara detectar todos os atalhos globais registrados por módulos externos do Foundry.
- Teste visual e funcional real no Foundry VTT 14 build 360 ainda necessário para confirmar cantos, grupos aninhados, editor em diferentes larguras e execução de atalhos.

## 1.0.0.76

### Estabilidade de mídia, condições e campos vazios
- Permite expressões seguras do motor de regras nas condições de gatilhos.
- Converte condições legadas no formato `path/operator/value` para expressões equivalentes, preservando os valores e operadores existentes.
- Ignora condições ainda vazias durante a configuração, mantendo as combinações Todas/Qualquer.
- Adiciona suporte restrito aos operadores `contains`, `isEmpty` e `isNotEmpty`.
- Reconhece URLs HTTP(S) diretas e URLs resolvidas por propriedades na renderização de conteúdo.
- Normaliza espaços invisíveis em origens de mídia antes de renderizar.
- Permite origens diretas ou vinculadas a propriedades nos componentes de imagem e token.
- Permite limpar o retrato do Actor e mantém o fallback nativo do Foundry para o token.
- Melhora o contorno visual de grupos aninhados.

### Validação
- GitHub Actions: validação de pacote, sintaxe, regressões e geração do pacote Foundry aprovadas.
- Testes funcionais no Foundry VTT 14 build 360 ainda necessários: retrato/token, URLs diretas e interpoladas, expressões de condição, campos vazios e grupos aninhados.

## 1.0.0.75

### Estabilização e compatibilidade
- Corrige a ordem e a remoção dos listeners do Inspector de propriedades.
- Coordena migrações e inicialização de atributos/perícias por Actor para evitar gravações simultâneas duplicadas no mesmo cliente.
- Preserva metadados de atributos aninhados durante a inicialização.
- Separa falhas de persistência de falhas de atualização visual da ficha.
- Trata rejeições de Promises nos limites dos listeners.
- Protege operações assíncronas do Floating UI contra resultados obsoletos e limpa timers durante a desmontagem.
- Torna iterativos os percursos de hierarquia e snapshot de grupos, evitando estouro de pilha em árvores profundas.
- Reutiliza índices de profundidade na composição e renderização do Canvas.
- Reduz comparações desnecessárias entre superfícies dispersas por meio de varredura espacial.

### Validação
- CI valida sintaxe, manifesto, templates, estilos, regressões e geração do pacote Foundry.
- A validação funcional e visual em instalação real do Foundry VTT 14 build 360 continua necessária, especialmente para persistência de propriedades, migrações e múltiplas fichas do mesmo Actor.

## 1.0.0.74

### Mídia, ícones e comportamento
- Corrige a expressão regular que impedia a conversão de tokens Font Awesome em elementos de ícone nas prévias.
- Incorpora URLs de imagem, áudio e vídeo coladas diretamente em conteúdo quando a extensão identifica o formato, inclusive URLs com parâmetros e fragmentos.
- Mantém a prévia de mídia logo abaixo do campo de valor/conteúdo nas propriedades, regras e ações compatíveis.
- Torna mais claros os gatilhos de foco, segurar e atalhos personalizados, com captura de tecla e modificadores como Ctrl + Shift + S.
- Remove o texto auxiliar legado de gatilhos, sem alterar a lógica de fluxos independentes.

### Validação
- Adiciona testes de regressão para classificação de mídia e interface de atalhos.
- Validação automatizada e teste funcional/visual no Foundry VTT 14 são necessários antes de declarar estabilidade.

---

## 1.0.0.73

### Mídia, ícones e propriedades
- Move a prévia de mídia da propriedade para imediatamente abaixo do campo Valor no Inspector, antes das regras de apresentação.
- Adiciona prévias individuais para conteúdos de regras e valores de ações que aceitam imagens, áudio e vídeo.
- Atualiza as prévias enquanto os valores são editados, sem exigir nova seleção do componente.
- Renderiza tokens de classes Font Awesome, como `fa-solid fa-circle`, como elementos de ícone em vez de texto literal.
- Mantém imagens, áudio e vídeo em elementos próprios, com controles nativos para mídia reproduzível.

### Comportamentos
- Remove `nexus-interaction-group-help` do editor.
- Adiciona o gatilho Segurar com duração configurável de 100 a 5000 ms.
- Torna mais claro o gatilho de teclado, com captura de combinações como Ctrl + Shift + S.
- Preserva gatilhos existentes de foco, perda de foco, hover, pressionar, soltar e cliques.

### Validação
- Adiciona testes para duração de hold, combinações de teclado, prévias por campo, ordem do Inspector e renderização de Font Awesome.
- A validação funcional/visual no Foundry VTT 14 ainda precisa ser realizada após a instalação.

---

## 1.0.0.72

### Compatibilidade e atualização
- Publica um pacote com versão própria para que o Foundry reconheça a atualização em vez de reutilizar a versão 1.0.0.71.
- Inclui a correção do contrato de dependências dos listeners que impedia a inicialização da ficha e a montagem dos menus e painéis flutuantes.
- Registra `NEXUS_PROPERTY_SCHEMA_VERSION` em `flags.nexus.propertySchemaVersion` após a migração do Actor.
- Protege Actors gravados por versões mais novas: uma versão antiga do NEXUS não executa migrações nem grava dados nesses Actors.
- Mantém dados mecânicos, layouts, componentes, grupos e personalizações fora do escopo de cada migração; mudanças futuras exigem migrações explícitas e idempotentes.

### Validação
- CI automatizado valida sintaxe, contrato de dependências, migrações idempotentes, proteção contra esquemas futuros e empacotamento.
- Teste funcional/visual no Foundry VTT 14 continua obrigatório antes de declarar esta versão estável.

---

## 1.0.0.71

### Correções de manutenção (mesma versão 1.0.0.71)
- Corrige a dependência `isMediaSource` ausente na ativação dos listeners da ficha, que impedia a renderização de Actors.
- Reduz operações repetidas na preparação da ficha: indexa componentes por ID, reutiliza o estado herdado dos grupos e calcula linhas de perícias uma vez por ciclo.
- Introduz `manifest.json` como canal estável de instalação e atualização. O workflow só sincroniza esse manifesto depois de confirmar que o ZIP da release foi enviado.
- O pacote da release `v1.0.0.71` será reconstruído com essas correções, sem alterar o número da versão.
- A validação funcional e visual no Foundry VTT 14 ainda precisa ser confirmada após a instalação do pacote atualizado.

### Estabilização da ficha e integridade de dados
- Corrige a execução duplicada de interações quando o mesmo fluxo está associado a `pointerDown` e `click`, sem bloquear cliques independentes nem gestos convertidos em arraste.
- Introduz escopos descartáveis para listeners do Canvas, permitindo encerrar juntos os listeners locais, globais e hooks associados ao ciclo de vida.
- Centraliza a serialização local de gravações de propriedades por Actor e a persistência de expressões.
- Extrai os controladores de valores de propriedades, seleção/autocomplete de caminhos e fórmulas, mídia, aliases, perícias e recursos da ficha.
- Centraliza validação, normalização, colisões, migração de identificadores e leitura compatível de dados legados de aliases.
- Preserva payloads de aliases em conflitos de migração, prioriza dados canônicos e mantém fallback para chaves históricas.
- Remove blocos CSS exatamente duplicados e dependências não utilizadas dos contratos de listeners.
- Amplia os testes de regressão e comportamentais dos fluxos extraídos.

### Validação e limitações
- GitHub Actions: validação de pacote, sintaxe, regressões e empacotamento aprovados no commit `f5bba318ac6900b2c9fe69cdd64af60b61d1db8f`.
- A publicação foi ignorada durante a validação da PR e concluída após a integração: release `v1.0.0.71` publicada com o asset `nexus.zip`.
- A serialização por Actor é local ao cliente; não fornece lock distribuído entre usuários ou janelas independentes.
- Persistência de aliases, dados personalizados e layouts envolve múltiplas gravações e ainda não constitui uma transação única.
- A validação funcional e visual em uma instalação real do Foundry VTT 14 continua pendente. Esta atualização não deve ser declarada estável nem distribuída como release final antes desses testes.

---

---

## Histórico anterior à versão 1.0.0.70

As entradas anteriores foram movidas para [`docs/archive/CHANGELOG_PRE_1.0.0.70.md`](docs/archive/CHANGELOG_PRE_1.0.0.70.md) para manter este changelog focado nas versões recentes, sem descartar o registro histórico.
