# NEXUS Design System — Foundry V14

## Objetivo

Unificar a identidade visual das fichas, ferramentas NEXUS e superfícies nativas selecionadas do Foundry, mantendo aparência independente das regras e dos dados dos documentos.

## Catálogo visual reiniciado — 1.0.0.155

O catálogo de presets é composto somente por:

- **Padrão NEXUS:** `nexus-dark`, referência original do sistema.
- **Temas cromáticos:** Vermelho, Laranja, Amarelo, Verde, Azul, Anil e Violeta. Alteram a paleta sem mudar a estrutura base.
- **Temas de estilo:** Fantasia Medieval, Horror Cósmico, Herói e Cyberpunk. Além das cores, aplicam ajustes discretos de tipografia, geometria e acabamento visual.

A biblioteca tipográfica nativa oferece somente pilhas seguras: Inter, System UI, serifada genérica e monoespaçada genérica. Não empacota fontes externas nem presume que famílias instaladas no computador estejam disponíveis em todos os clientes.

O schema de perfil passa para `NEXUS-DESIGN/4`. Perfis de versões anteriores são normalizados para o padrão NEXUS, removendo da aparência ativa as antigas paletas, fontes e regras CSS. Na primeira abertura da Biblioteca após a atualização, a migração `libraryThemeFontReset155` remove todos os registros da coleção pessoal de temas e os recursos tipográficos da coleção de estilos daquele usuário. Estilos que não sejam fontes e as demais coleções são preservados. A migração é idempotente e executada uma única vez por usuário.

O Inspector apresenta uma amostra CSS derivada dos tokens do tema. A edição permanece no Estúdio de Aparência, na seção de personalização avançada. O CSS continua sujeito à allowlist, ao escopo de categoria e aos limites de `scripts/core/design-custom-css.js`; não é executado código importado.

A grade da Biblioteca não exibe estrela em cada card. Favoritar continua disponível na Lista e no Inspector, e a visão inteligente Favoritos permanece funcional.

## Propriedade e precedência

A configuração visual possui três níveis explícitos. A configuração de campanha é autoritativa no armazenamento do mundo Foundry; a aplicação de CSS e tokens acontece em cada cliente, porque a interface é renderizada no navegador:

1. **Padrão do sistema:** `nexus-dark`, sempre disponível como restauração da identidade original NEXUS.
2. **Padrão da campanha:** tema salvo em uma configuração Foundry de escopo `world`, editável pelo GM e sincronizado no mundo.
3. **Preferência do usuário:** modo e tema pessoal salvos em configurações de escopo `user`, sem alterar a campanha nem outros jogadores.

O modo individual pode ser:
- `world`: seguir o tema da campanha;
- `system`: voltar ao padrão original do NEXUS;
- `personal`: usar o tema pessoal selecionado.

A campanha possui a opção **Permitir temas individuais**. Quando desativada, a preferência local permanece salva, mas a aparência efetiva é forçada para o tema da campanha. Ao reativar a permissão, a preferência volta a valer sem reconstrução dos dados.

## Contrato de dados

- IDs de tema são validados contra `THEME_TOKENS`; valores desconhecidos retornam ao padrão seguro.
- Configuração visual nunca é persistida em Actor, Item, Token ou Scene.
- Configuração de campanha é uma configuração Foundry `world`; preferências pessoais usam escopo `user` (não `client`), para representar a preferência do usuário Foundry em vez de uma preferência acidental do navegador.
- As configurações são registradas sem exigir recarga; `onChange` reaplica os tokens ao documento raiz.
- Tokens são aplicados no `document.documentElement`, permitindo que a mesma paleta alcance as fichas e as superfícies Foundry cobertas pelo CSS.
- `game.nexus.design.apply()` reaplica o tema; `getEffectiveTheme()` informa tema, origem e política efetivos.

## Perfis e Estúdio de Aparência

O contrato do perfil está em `scripts/core/design-profile.js` e é versionado por `DESIGN_PROFILE_SCHEMA_VERSION` (`NEXUS-DESIGN/1` no intercâmbio). O perfil separa quatro domínios:

- `palette`: 18 cores semânticas de superfícies, texto, bordas, realces, botões e áreas do Foundry;
- `typography`: família tipográfica em allowlist, tamanho principal/secundário/destacado e altura de linha;
- `layout`: densidade, raio dos cantos, escala de espaçamento e altura dos controles;
- `accessibility`: contraste normal/alto e redução de movimento.

As cores aceitas são exclusivamente hexadecimais (`#RGB` ou `#RRGGBB`) e são normalizadas para seis dígitos. Famílias tipográficas, densidade, raio e contraste são enums fechados. Valores fora dos limites retornam aos padrões seguros; strings CSS arbitrárias não são aceitas.

O Estúdio é uma ApplicationV2 independente registrada em Configurações do Jogo. Permite selecionar um preset, renomear o perfil, ajustar os tokens, ver prévia local em tempo real, avaliar quatro pares de contraste, importar/exportar JSON versionado (limite de 64 KB), restaurar o preset e salvar no escopo da campanha ou do usuário. A prévia não persiste; descartar/fechar restaura a aparência efetiva anterior.

A Biblioteca de Aparências reutiliza a coleção canônica `themes` do Universal Library (`libraryStore`), identificando perfis completos por `kind: "design-profile"`. O Inspector da Biblioteca apresenta uma prévia isolada do perfil com painel de exemplo, 18 tokens semânticos, tipografia, densidade, geometria, altura de controles e diagnóstico dos quatro pares de contraste. Essa prévia é somente apresentação: não altera o tema ativo nem aplica CSS ao documento raiz. Perfis de schema futuro são identificados, mas não normalizados para baixo, pré-visualizados ou aplicados. O Inspector oferece aplicação explícita à campanha (GM, com confirmação porque afeta quem herda o tema) ou à preferência pessoal (quando a política mundial permite); a gravação continua passando por `design.saveProfile()` e suas verificações de permissão. Cada entrada mantém metadados, paleta e o perfil versionado integral. O usuário pode salvar, carregar, duplicar, renomear, excluir, exportar e aplicar uma cópia à campanha (GM) ou à própria preferência (quando permitido). Aplicar copia o perfil validado para a configuração Foundry existente; não cria uma segunda configuração ativa nem altera a origem de herança. O backup universal preserva o perfil completo sem quebrar entradas antigas que contêm somente paletas. A inclusão de perfis completos atualiza o envelope de backup para `NEXUS-LIBRARY/3`; a leitura continua aceitando as versões 1 e 2, e perfis com schema futuro são recusados sem rebaixamento.

- `designWorldProfile`: perfil da campanha, escopo `world`.
- `designUserProfile`: perfil pessoal, escopo `user`.
- `game.nexus.design.getProfile(scope)`, `saveProfile(profile, scope)`, `preview(profile)`, `clearPreview()` e `openStudio()` compõem a API pública.
- O salvamento no escopo `world` exige GM; o escopo `user` respeita a política de temas individuais da campanha.
- O perfil pessoal não substitui a preferência de herança: `world`, `system` e `personal` continuam determinando a origem efetiva.


## Biblioteca de componentes funcionais para fichas — contrato de evolução

A personalização avançada deixa de tratar os elementos apenas como categorias genéricas de CSS. O NEXUS passa a distinguir três camadas:

1. **Componente funcional:** define semântica, valor, estado, eventos, validação, acessibilidade e vínculo de dados.
2. **Apresentação:** define estrutura visual e slots estáveis do componente, sem assumir a lógica de interação.
3. **Tema e estilo:** fornece tokens, variantes e CSS personalizado limitado à instância ou ao tipo do componente.

O catálogo de controles de ficha fica em `scripts/core/sheet-ui-components.js`. Ele é separado de `scripts/core/component-types.js`, que continua descrevendo os elementos posicionáveis do Canvas. O catálogo é declarativo e não contém HTML, callbacks executáveis ou código de renderização. O renderizador e os adaptadores de interação devem consumir essas definições, sem duplicar os contratos de dados.

### Famílias previstas

- **Ações:** botão, botão de ícone, grupo de botões e alternador.
- **Campos:** texto, texto multilinha, número, data, horário, cor e arquivo.
- **Seleção:** checkbox, grupo de checkboxes, radio, switch, select, combobox, seleção múltipla, slider e avaliação.
- **Estrutura:** acordeão, seção recolhível, abas, cartão e divisor.
- **Dados:** lista, tabela e árvore hierárquica.
- **Feedback:** alerta, indicador, progresso, carregamento e skeleton.
- **Sobreposições:** tooltip, popover, menu suspenso, diálogo e painel lateral.
- **Navegação:** trilha, paginação e etapas.
- **Exibição:** avatar, imagem e texto tipográfico.

### Separação obrigatória entre lógica e aparência

A lógica do componente é responsável por seu valor, eventos, foco, teclado, abertura/fechamento, seleção, validação, persistência e vínculo com propriedades do Actor. O tema não pode substituir esses mecanismos. Um checkbox deve continuar sendo um checkbox, um combobox deve continuar oferecendo busca e seleção, e um acordeão deve continuar controlando sua região expandida, mesmo quando sua aparência for completamente alterada.

Os estados funcionais (disabled, required, expanded, checked, selected, invalid, loading e focus-visible) são emitidos pelo runtime. CSS pode apresentá-los, mas não pode alterar o valor, os eventos, a ordem de foco, a semântica ou as permissões.

### Slots e personalização por código

Cada componente declara slots estáveis, como `root`, `label`, `control`, `indicator`, `trigger`, `option`, `content`, `track` e `thumb`. O editor de aparência permite estilizar o componente inteiro ou apenas esses slots:

- `:scope { ... }` estiliza a raiz do componente;
- `:scope:hover { ... }` e `:scope:focus-visible { ... }` estilizam estados da raiz;
- `:slot(control) { ... }` estiliza um slot declarado pelo componente;
- `:slot(option):hover { ... }` estiliza o estado de um slot declarado;
- `:scope:state(checked) { ... }` e `:slot(trigger):state(open) { ... }` estilizam estados funcionais emitidos pelo runtime, sem implementar a interação no CSS.

A validação confere o componente e seus slots antes de compilar os seletores para atributos internos. CSS personalizado permanece limitado ao componente selecionado. Seletores globais, URLs, imports, código executável, propriedades de posicionamento/interação e `!important` são recusados. O CSS não pode criar elementos, substituir templates, registrar listeners ou alterar o comportamento.

### Precedência visual

A cascata de aparência deve seguir uma ordem previsível:

1. tokens do tema efetivo;
2. estilos globais da categoria;
3. variante e tamanho padrão definidos no perfil para o tipo de componente;
4. variante e tamanho explicitamente definidos na instância;
5. CSS validado do tipo de componente, condicionado aos estados, variantes e tamanhos emitidos pelo runtime;
6. CSS validado e escopado da instância, com maior especificidade que o CSS do tipo.

Uma alteração de tema atualiza todos os componentes que herdam tokens. Uma variante ou tamanho definido na instância prevalece sobre o padrão do perfil, sem alterar outras instâncias. O CSS do Estúdio é associado ao tipo selecionado; o CSS editado no Inspetor é associado somente à instância selecionada. Ambos usam o mesmo validador e a mesma gramática de `:scope` e slots, sem JavaScript ou seletores globais.

A migração da aparência antiga trata `standard` e `medium` sem versão de aparência como valores padrão herdados do perfil. Valores explicitamente diferentes são preservados. A versão atual da aparência permite que o usuário escolha `standard` ou `medium` explicitamente sem que a migração os converta novamente em herança.

### Inspiração e adaptação técnica

Materia UI serve como referência de catálogo e exploração visual de componentes, variantes e estados. O projeto Materia UI é uma biblioteca React com identidade visual inspirada em Final Fantasy VII; não é a biblioteca Google Material UI. O NEXUS adota a ideia de catálogo e personalização, mas mantém Foundry VTT/ApplicationV2 e seus templates/controles nativos, sem introduzir React ou uma dependência visual que concorra com o runtime existente. As diretrizes visuais serão inspiradas no Material Design, com linguagem própria do NEXUS.

### Temas personalizados e pacotes externos

O perfil visual passa a armazenar estilos CSS por tipo de componente e opções de variante/tamanho. O formato interno evolui para \`NEXUS-DESIGN/5\`, com migração de perfis anteriores preservando paleta, tipografia, layout, acessibilidade e estilos de categoria existentes.

Temas externos usam o pacote \`NEXUS-THEME/1\`, exportado/importado como JSON. O pacote contém o perfil visual e os trechos de CSS por componente, que são revalidados na importação. Um tema importado entra primeiro como rascunho/preview; o usuário escolhe se deseja salvá-lo na Biblioteca ou aplicá-lo. A Biblioteca existente continua sendo a coleção canônica de temas reutilizáveis, com duplicação, renomeação, exclusão protegida por dependências e exportação.

O suporte a código externo significa **CSS declarativo validado**, não execução de JavaScript, HTML arbitrário, módulos, scripts remotos ou carregamento de URLs externas. O CSS usa a gramática de slots NEXUS e propriedades visuais permitidas. Isso evita que um tema externo registre listeners, leia dados do Actor, substitua templates ou execute código dentro do Foundry. Temas de terceiros devem ser tratados como conteúdo não confiável e importados somente por meio do pacote validado.

Variáveis CSS próprias também são permitidas quando usam o prefixo `--nexus-user-`, por exemplo `--nexus-user-accent`. Elas ficam limitadas ao escopo do componente e podem ser consumidas com `var()` por suas regras visuais.

Seletores adicionais para variantes e dimensões:

- \`:scope:variant(outlined) { ... }\`
- \`:scope:size(large) { ... }\`
- \`:slot(control):state(disabled) { ... }\`

Os estados e atributos de variante/tamanho são emitidos pelo runtime do componente; o CSS apenas os apresenta. A validação recusa propriedades de posicionamento e controle de eventos, como \`position\` e \`pointer-events\`.

### Catálogo de componentes e runtime do Canvas

O catálogo semântico atual reúne **64 definições em nove famílias**:

- **Ações:** botões, botões de ícone, grupos de botões e alternadores.
- **Campos:** texto, texto longo, senha, e-mail, endereço web, busca, número, intervalo, data, período, horário, cor, arquivo e avaliação.
- **Seleção:** checkbox, grupos de checkbox/interruptores, radio, switch, select, combobox, seleção múltipla e controle segmentado.
- **Estrutura:** cartões, acordeões, seções recolhíveis, abas, divisores e carrosséis.
- **Navegação:** breadcrumbs, paginação, etapas, barras de ferramentas e menus.
- **Dados:** listas, tabelas existentes, árvores, calendários, linhas do tempo, pares chave/valor e comandos.
- **Feedback:** alertas, callouts, estados vazios, indicadores, progresso, carregamento e skeletons.
- **Sobreposições:** tooltip, popover, menu suspenso, diálogo e painel lateral.
- **Exibição:** tipografia, badges, chips, avatares, imagens, estatísticas, métricas e blocos de código.

Cada definição declara categoria, comportamento, tipo de valor, suporte a vínculo, propriedades normalizadas e slots de estilo. As 62 definições novas/independentes têm tipo inserível no Canvas e renderer registrado. O campo de texto legado e a tabela existente continuam usando seus renderizadores especializados; por isso, são identificados como `renderer: legacy` e não aparecem no seletor de estilos por componente nem recebem CSS do novo runtime. Seus controles permanecem disponíveis nos fluxos antigos da ficha.

O runtime utiliza elementos nativos do navegador/Foundry, com persistência local no layout, estados, eventos e Inspector compartilhado. Campos com suporte a vínculo gravam pelo serviço central de propriedades do Actor. Componentes compostos podem usar conteúdo e opções configuráveis; CSS externo continua restrito aos slots e propriedades validados. A existência de uma definição no catálogo não significa que toda interação avançada específica (por exemplo, drag-and-drop de uma árvore ou edição de células de tabela) esteja implementada: recursos compostos avançados seguem sendo incrementados e precisam de testes comportamentais próprios.

### Etapas de implementação

1. Catálogo semântico, schema de propriedades e contrato de slots.
2. Renderizador base e infraestrutura de estados/eventos acessíveis.
3. Controles de entrada e seleção, começando por checkbox, combobox, campos e select.
4. Acordeão, collapsible, abas e componentes de estrutura.
5. Menus, popovers, diálogos e componentes de navegação/feedback.
6. Inspector de aparência por componente, prévia de estados, variantes e editor CSS.
7. Migração, persistência, importação/exportação de temas e testes no Foundry VTT 14.360.

Cada etapa deve preservar o formato de layout existente ou incluir migração explícita e reversível. A biblioteca não deve ser considerada concluída enquanto os componentes não tiverem testes de comportamento e homologação visual/funcional em uma instalação real do Foundry.

## Superfícies integradas nesta etapa

- Sidebar principal e navegação de abas.
- Diretórios de Actors, Cards, Itens, Journals, Playlists, Compêndios, RollTables e Cenas.
- Campos e controles dentro da Sidebar.
- Navegação de Cenas, controles, Hotbar, Players e Chat em seus contêineres principais.
- Configuração nativa de interface do Foundry (`UIConfig`) e a tela de configurações (`SettingsConfig`), identificadas por allowlist no hook `renderApplicationV2`.
- Janelas ApplicationV2 de diretórios nativos reconhecidos, marcadas por uma allowlist no hook `renderApplicationV2`.

O NEXUS não substitui nem reimplementa `UIConfig`: a configuração nativa continua responsável pelas preferências gerais do Foundry e recebe apenas a identidade visual permitida pelo Design System. O Estúdio de Aparência continua sendo uma ApplicationV2 própria, acessível pelo submenu nativo registrado com `game.settings.registerMenu()`; isso não cria uma aba paralela nem altera a navegação do Foundry.

A integração não aplica seletores globais a toda classe `.application`, `.directory` ou `.window-app`. Aplicações de módulos externos permanecem fora do escopo, exceto se futuramente forem integradas por contrato explícito.

## Limites e evolução

- Esta etapa padroniza paleta, superfícies, bordas, campos, estados e realces; não substitui templates nativos nem muda a estrutura/ordem dos diretórios.
- O estilo de componentes internos que usem HTML/CSS próprio ou Shadow DOM pode exigir adaptador específico.
- Novos temas devem declarar tokens completos ou receber fallback seguro.
- A tipografia definida pelo tema é usada como padrão; uma fonte explicitamente definida pelo layout tem precedência local.
- Densidade, espaçamento, raio, altura de controles, tipografia e acessibilidade já fazem parte do schema do perfil; novos componentes podem consumir os mesmos tokens sem alterar os níveis de propriedade.
- A validação automatizada não substitui a inspeção visual em Foundry VTT 14 build 360 e a compatibilidade com módulos usados na campanha.
- O roteiro obrigatório de validação manual está em `docs/FOUNDRY_THEME_VALIDATION.md`.


## Shell compartilhado e adaptadores nativos — candidata 1.0.0.93

O shell visual é compartilhado: aplicações NEXUS ApplicationV2 recebem a classe de superfície NEXUS pelo hook de renderização e consomem os mesmos tokens semânticos de janelas, cabeçalhos, conteúdo, campos, botões, bordas e foco. Não se cria uma janela-base diferente para cada ferramenta; cada aplicação mantém seu ciclo de vida e estrutura, enquanto o shell central fornece identidade visual comum. Aplicações de módulos externos continuam fora da aplicação automática do tema.

A Biblioteca independente e o painel da ficha usam os mesmos tokens para toolbar, busca, filtros, navegação, cartões, metadados e Inspector. O CSS de compatibilidade legado é sobrescrito apenas dentro dessas superfícies NEXUS.

Os controles nativos do Foundry (Controls, Navigation, Players e Hotbar) recebem adaptação visual por seletores de superfície. O Chat apresenta cada mensagem como cartão com cabeçalho e corpo da mesma família cromática; conteúdo enriquecido nativo recebe limites responsivos para imagens, GIFs, vídeo, áudio, links e embeds. O NEXUS não transforma URLs em embeds automaticamente nem executa HTML/CSS/JS importado: a resolução do conteúdo continua sujeita ao pipeline e às permissões do Foundry.

A hierarquia das ferramentas flutuantes usa o z-index da própria janela e a API de foco da ApplicationV2. Somente o painel atualmente ativo pode ficar acima dos trilhos da ficha; painéis abertos mas inativos não bloqueiam a interação com a ficha. Não se define um z-index global fixo para aplicações de terceiros.

## Geometria responsiva dos controles nativos

A camada final de interface consome `--nexus-control-height` e os tokens de espaçamento derivados do perfil ativo. Controles do Canvas e trilhos flutuantes compartilham a mesma dimensão calculada, com limites seguros para telas estreitas. Os ícones preservam proporção e não são comprimidos pelo tamanho do botão.

A navegação de cenas mantém a estrutura e os eventos nativos do Foundry. A lista pode rolar horizontalmente quando não couber na viewport; cenas visualizadas e ativas recebem um estado visual próprio, sem substituir as classes ou os indicadores de permissão do Foundry. Os trilhos flutuantes das fichas permanecem portais externos ao conteúdo da ficha, mas ancorados à janela nativa NEXUS. Cada ferramenta abre sua própria janela ApplicationV2; a ficha não incorpora uma barra lateral permanente de configuração. Os trilhos rolam independentemente quando sua altura excede a área disponível.

Esta camada é estritamente de apresentação: não reordena controles, não cria botões nativos substitutos, não intercepta eventos e não altera permissões ou estado de cenas. O suporte a `prefers-reduced-motion` complementa a opção de acessibilidade do perfil.


## Tipografia e ícones nativos

A tipografia escolhida no Estúdio de Aparência aplica-se ao texto das superfícies compatíveis, mas exclui elementos de ícone, classes Font Awesome, SVG e fontes monoespaçadas. A seleção da família tipográfica, do peso e do glifo dos ícones permanece sob responsabilidade dos estilos nativos do Foundry. O Design System não força uma família Font Awesome alternativa nem reescreve a fonte dos pseudo-elementos de glifo.
