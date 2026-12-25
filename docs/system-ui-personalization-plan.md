# Personalização da interface do sistema — plano de implementação

**Branch:** `feat/system-ui-personalization-foundation-1.0.0.267`  
**Base:** `main` (release estável 1.0.0.266)  
**Escopo:** aparência da interface do próprio NEXUS/Foundry. Não inclui componentes de ficha, dados de Actor ou regras do RPG.

## Princípio de separação

O catálogo `sheet-ui-components.js` descreve controles usados para montar fichas. Ele não deve ser a fonte de verdade da personalização de botões, menus, janelas e painéis do sistema. A infraestrutura de tokens, temas, perfis, rascunho, CSS validado e persistência pode ser compartilhada, mas os catálogos e os exemplos de demonstração precisam ter domínios explícitos e separados.

## Estrutura de experiência

- **Painel esquerdo:** seletor pesquisável de componentes da interface, agrupados por família. Sem ícones ilustrativos obrigatórios.
- **Painel central:** documentação e demonstração do componente escolhido, com exemplos, variantes, tamanhos, estados, propriedades e controles de personalização.
- **Painel direito:** seletores de tema e categorias globais (cores, tipografia, espaçamento, bordas, efeitos e CSS). Tema escolhido por dropdown; tipografia permanece como categoria global.
- **Centro é o customizador.** Os painéis laterais selecionam o objeto e a dimensão de personalização; não duplicam controles de edição.

## Catálogo inicial

A primeira versão de `system-ui-components.js` é declarativa e separada do catálogo de componentes de ficha. Inclui famílias de ações, campos, seleção, superfícies, navegação, sobreposições, feedback e estrutura.

O Button é o componente-piloto e descreve:
- variantes `text`, `contained` e `outlined`;
- tamanhos `small`, `medium` e `large`;
- cores semânticas e personalizadas;
- estados `default`, `hover`, `focus-visible`, `active`, `disabled` e `loading`;
- propriedades de largura, altura, borda, elevação, ícones e espaçamento;
- exemplos separados para Basic button, cada variante, Sizes, Colors, States, Full width e Buttons with icons.

## Etapas

1. **Concluída:** Fundação do catálogo: separar definições de componentes de sistema das definições de componentes de ficha.
2. **Concluída:** Armazenamento isolado: schema 6, migração compatível com perfis anteriores e validadores CSS por domínio.
3. **Concluída parcialmente:** Adaptador de prévia e customizador-piloto do Button: variantes, tamanhos, cores, estados, largura total, propriedades e CSS individual.
4. **Concluída parcialmente:** Aplicação e herança: opções do Button são aplicadas aos controles de interface NEXUS identificados como botões de sistema; o CSS individual usa escopo próprio. O mapeamento completo de todos os componentes ainda não foi feito.
5. **Categorias globais:** reorganizar tema e categorias globais no painel direito, incluindo dropdown de tema e controles globais de cores, tipografia, espaçamento, bordas, efeitos e CSS.
6. **Em andamento:** Button e seis controles de formulário já possuem prévias específicas; expandir os contratos de edição para Button Group, Icon Button, superfícies, navegação, sobreposições e feedback.
7. **Validação:** executar a suíte Node existente, build do pacote e homologação manual no Foundry V14.360. Não usar Playwright.

## Critérios de aceite

- Nenhum dado, label ou exemplo de personagem na personalização da interface do sistema.
- A seleção da esquerda nunca edita diretamente; a edição acontece no centro.
- O painel direito seleciona a categoria global e o tema.
- Button exibe as três variantes, tamanhos, cores, estados e exemplos adicionais.
- Personalização global propaga-se aos componentes que herdam os tokens; exceções locais não contaminam outros componentes.
- Perfis `NEXUS-DESIGN/5` e temas `NEXUS-THEME/1` continuam retrocompatíveis.
- Nenhuma alteração em `manifest.json`, `system.json` ou release durante esta fundação.

## Limites desta etapa

O catálogo é uma fundação de domínio. A integração visual está sendo construída por componente, com renderers de demonstração próprios no Estúdio. A validação visual final e a integração dos controles nativos do Foundry ainda exigem homologação no Foundry V14.360.


## Estado da implementação — armazenamento isolado

- O perfil foi atualizado para o schema 6 e exporta o formato `NEXUS-DESIGN/6`.
- A importação continua aceitando `NEXUS-DESIGN/5` e versões anteriores já suportadas.
- `componentStyles` e `componentOptions` continuam reservados aos componentes de ficha e são normalizados sem serem reaproveitados pelo Estúdio de sistema.
- `systemComponentStyles` e `systemComponentOptions` guardam separadamente CSS e propriedades declaradas no catálogo de interface.
- O CSS individual de sistema usa validador próprio, limitado aos slots, estados, variantes e tamanhos declarados por cada componente.
- O motor visual compila esse CSS em seletores escopados por `data-nexus-system-ui`; as opções de sistema são aplicadas separadamente das opções de ficha.
- Foram adicionados testes de migração do perfil legado, isolamento dos dois domínios, validação/compilação CSS e preservação das personalizações ao trocar de preset.

O Estúdio oferece controles para editar as propriedades do Button e prévias específicas para Text Field, Text Area, Checkbox, Radio, Switch e Select. As propriedades desses controles atualizam as respectivas prévias sem exigir reconstrução do Estúdio; os exemplos comparativos do Button permanecem independentes para mostrar variantes, tamanhos e estados lado a lado. O motor aplica opções de estado aos controles internos das prévias, sem desativar ou alterar campos reais das aplicações. O Button também é aplicado aos botões de interface NEXUS identificados pelo motor atual, excluindo fichas, Canvas e componentes registrados de ficha. Isso ainda não representa a integração completa de todos os componentes nem substitui a homologação visual no Foundry V14.360. A CI anterior passou após a integração do Button; as alterações posteriores ainda aguardam uma nova execução registrada.


## Atualização após a integração do Button

- A exportação/importação de CSS agora distingue `@component` (componentes de ficha) de `@system-component` (componentes da interface do sistema), sem misturar os respectivos catálogos.
- A prévia do Button recebe as opções do rascunho; os exemplos comparativos continuam independentes para mostrar variantes, tamanhos e estados.
- Os estilos e propriedades de sistema são aplicados a botões reconhecidos nas aplicações NEXUS/Foundry, excluindo fichas, Canvas e componentes registrados de ficha.
- Desativado e carregando afetam apenas a prévia de documentação, não os botões reais do Foundry.
- CI do commit `06f2c84ac0fa03908810ebf3caa2ff9f133fcab3`: 131/131 scripts com sintaxe válida e 189/189 arquivos de teste aprovados; a validação e a construção do pacote também passaram.

Pendências: completar os renderers dos componentes restantes, ampliar a integração com controles reais de aplicações Foundry e realizar a homologação visual no Foundry V14.360. A aprovação da CI não substitui o teste manual dentro do Foundry.

## Expansão dos controles — concluída nesta etapa

A etapa de controles de formulário adicionou demonstrações específicas e propriedades de prévia para:

- **Text Field:** rótulo, placeholder, texto auxiliar, tamanho, largura, cor, desativação e erro.
- **Text Area:** rótulo, texto auxiliar, quantidade de linhas, redimensionamento, tamanho, cor, desativação e erro.
- **Checkbox:** estado selecionado, tamanho, cor, desativação, rótulo e texto auxiliar.
- **Radio:** estado selecionado, tamanho, cor, desativação e rótulo.
- **Switch:** estado ligado/desligado, tamanho, cor, desativação e rótulo.
- **Select:** rótulo, tamanho, largura, cor, limpeza, desativação e erro.

Os controles são renderizados no painel de prévia do Estúdio com slots explícitos. O motor aplica estados de edição aos controles internos da prévia, sem propagar estados de desativação, seleção ou erro para botões e campos reais das aplicações. Os estilos de demonstração permanecem dentro do escopo visual do Estúdio/Design System.

### Limites e próximos passos

- As prévias desses seis controles estão implementadas; isso não significa que todos os controles nativos do Foundry já estejam ligados às opções individuais.
- A descoberta e marcação de controles reais deve ser feita por adaptadores específicos por tipo de aplicação/controle, com exclusão explícita de fichas, Canvas, componentes de ficha e interfaces de módulos de terceiros.
- Ainda faltam demonstrações próprias para superfícies, navegação, sobreposições, feedback e estrutura.
- As cores semânticas dos controles de formulário herdam os tokens do tema; não foi introduzido um seletor de cor arbitrário em componentes que ainda não tenham a propriedade e o token correspondente.
- Homologação visual e funcional no Foundry V14.360 continua pendente.


## Expansão das ações — Icon Button e Button Group

A etapa de ações amplia o componente-piloto Button com duas demonstrações independentes:

- **Icon Button:** variantes standard, contained, outlined e text; tamanhos; cores semânticas e personalizadas; dimensões; estado desativado; ícone editável; nome acessível obrigatório na configuração e dica contextual opcional. A dica não substitui o nome acessível.
- **Button Group:** orientação horizontal/vertical; botões conectados ou separados; espaçamento; tamanho; cor; largura total; raio de borda e estado desativado aplicado a todos os itens do grupo.

As propriedades são declaradas no catálogo, aparecem no painel de edição e atualizam as prévias sem reconstruir o Estúdio. As demonstrações comparativas permanecem estáticas em relação ao rascunho para que continuem servindo de referência visual. Os adaptadores aplicam estados apenas às prévias documentais; não desativam ações reais do Foundry.

Testes adicionais verificam a atualização do ícone, do nome acessível e da dica, bem como orientação, espaçamento, raio e desativação uniforme dos botões de um grupo. A CI da etapa de ações passou: 189/189 arquivos de teste, validação do pacote, build do ZIP e upload do artefato. A etapa de release foi pulada por a PR permanecer em Draft.

### Próxima expansão

- **Superfícies:** Panel e Card, com densidade, padding, borda, elevação, cabeçalho, conteúdo e ações.
- **Navegação:** Menu e Tabs, com orientação, seleção, densidade, itens e estados.
- Depois, sobreposições, feedback e estrutura, seguidos por adaptadores reais para aplicações Foundry e homologação visual V14.360.


## Expansão de navegação — Menu e Abas

Menu e Tabs agora têm demonstrações específicas:

- **Menu:** variantes padrão e compacta; largura mínima; altura dos itens; exibição de ícones; divisórias entre grupos. A prévia apresenta comandos, atalhos e separação de ações.
- **Abas:** variantes padrão, rolável e largura total; orientação horizontal/vertical; índice selecionado; indicador visual opcional. O estado selecionado atualiza `aria-selected` e a ordem de foco.

A prévia de Abas aceita seleção direta por clique. Essa interação altera o rascunho da propriedade `selectedIndex`, atualiza o conteúdo demonstrativo e mantém a navegação por teclado coerente com a aba ativa. Os exemplos comparativos continuam independentes das configurações do rascunho.

As opções de demonstração que alteram conteúdo, seleção ou estrutura permanecem limitadas às prévias. Menus e abas reais de aplicações NEXUS recebem somente opções visuais seguras (dimensões dos itens, ícones/divisórias, orientação, indicador e largura total); a seleção e o comportamento continuam sob controle da aplicação.

A CI desta expansão passou: 189/189 arquivos de teste, validação do pacote, build do ZIP e upload do artefato concluídos com sucesso. A release foi pulada porque a PR permanece em Draft.


## Expansão de sobreposições — Diálogo, Popover e Tooltip

As três superfícies de sobreposição possuem agora prévias específicas e propriedades editáveis:

- **Diálogo:** variantes padrão/alerta; largura compacta, média, ampla ou total; elevação; fundo de sobreposição; botão de fechar e ações opcionais. A demonstração é semânticamente identificada como grupo visual, pois não implementa bloqueio de foco nem comportamento modal real.
- **Popover:** variantes padrão/menu; posicionamento superior, inferior, esquerdo ou direito; elevação; raio e seta opcional.
- **Tooltip:** variantes escura/clara; posicionamento; atraso; largura máxima e seta opcional. O atraso é armazenado como propriedade, mas a demonstração mantém o tooltip visível para facilitar a comparação visual.

Os adaptadores atualizam atributos, tokens e slots somente nas prévias do Estúdio. Não interceptam nem alteram diálogos, popovers ou tooltips reais do Foundry. Testes dedicados cobrem a atualização de largura, elevação, visibilidade de slots, posicionamento, atraso e dimensões.

A homologação dos componentes nativos continua separada desta camada de documentação visual.


## Expansão de feedback e estrutura — Alerta, Badge, Progress e Divider

Foram adicionadas prévias específicas para os componentes de feedback e organização:

- **Alerta:** níveis informativo, sucesso, aviso e erro; variantes padrão, contornada e preenchida; ícone, ação e fechamento opcionais.
- **Badge:** variantes preenchida, contornada e ponto; cores semânticas ou personalizadas; tamanho e conteúdo editável.
- **Progress:** indicadores linear e circular; progresso determinado ou indeterminado; valor, espessura, cor semântica/personalizada e rótulo opcional.
- **Divider:** orientação horizontal/vertical; variantes de largura total, recuada e centralizada; espessura configurável.

Os adaptadores atualizam os atributos e tokens das prévias, mantendo os estados visuais isolados dos controles reais do Foundry. O componente Alerta também ajusta o papel semântico de status para alerta quando a severidade é erro. Os testes cobrem conteúdo, visibilidade dos slots, cores personalizadas, estados, orientação e dimensões.

A próxima etapa do catálogo é completar Window e Floating Panel. Em seguida, revisar a integração de componentes reais do Foundry e o painel direito de configurações globais.


## Expansão de janelas e painéis — Window e Floating Panel

O catálogo agora também oferece prévias próprias para as duas superfícies estruturais restantes:

- **Janela:** variantes padrão/compacta; largura e altura; cabeçalho, controles e rodapé opcionais; raio e indicação de redimensionamento.
- **Painel flutuante:** variantes padrão/compacta; posicionamento lateral, superior, inferior ou livre; largura, altura, elevação, raio; cabeçalho, botão de fechar e alça de redimensionamento opcionais.

Os adaptadores aplicam dimensões e visibilidade dos slots somente às prévias. A demonstração não altera a geometria das janelas reais do Foundry nem instala manipuladores de redimensionamento; essa integração permanece como trabalho posterior. Testes verificam dimensões, posicionamento, elevação e visibilidade de cabeçalho, controles, rodapé, botão de fechar e alça.


## Primeira integração com controles nativos de aplicações NEXUS

A camada deixa de atuar somente nas prévias para os controles básicos das aplicações NEXUS. Durante `renderApplicationV2`, o adaptador identifica botões, campos de texto, áreas de texto, selects, checkboxes, radios e switches que ainda não pertencem a outro contrato de componente.

Regras de isolamento:
- A marcação ocorre somente em aplicações reconhecidas como NEXUS.
- Elementos dentro de `.nexus-sheet`, `.nexus-canvas`, `.nexus-component` e `.nexus-ui-component` são ignorados.
- Controles já registrados em outro domínio (`data-nexus-ui-type`, slots ou `data-nexus-system-ui`) não são remarcados.
- Em controles reais, são aplicadas somente propriedades visuais: variante, tamanho, cor, raio, largura e cor de destaque de escolhas.
- Estados de prévia como checked, disabled, loading e error não são copiados para controles reais; o usuário mantém seus valores e interações.

A primeira integração cobre campos e seleção. Painéis, cartões, menus, abas e sobreposições reais ainda precisam de mapeamentos explícitos por aplicação e revisão de seus contratos DOM antes de receber opções globais.


## Auditoria de conciliação e integração nativa — 2026-12-25

### Conferência do trabalho anterior

O commit 6b86234c (Claude) reorganizou o Estúdio em três painéis, consolidou o rodapé, ajustou a navegação para larguras menores e adicionou uma verificação de integridade sintática de CSS. O commit alterou design-studio.js, design-studio.hbs, nexus-floating-panels.css e css-syntax-integrity.test.mjs.

A revisão confirmou que essa mudança de layout não substitui nem duplica a fundação de componentes do sistema: catálogo, perfil, validador CSS, prévias e motor de temas continuam sendo responsabilidades únicas. O template já contém prévias específicas para os 22 tipos do catálogo; a próxima verificação deve avaliar a cobertura de propriedades e exemplos, não reconstruir os renderers existentes.

### Contratos de compatibilidade

O código de schema 6 já aceita a importação NEXUS-DESIGN/5 e o pacote externo atual é NEXUS-THEME/1. Foram acrescentados testes explícitos para:
- importar NEXUS-DESIGN/5, migrar para schema 6 e preservar componentStyles/componentOptions da ficha;
- inicializar systemComponentStyles e systemComponentOptions com defaults, sem reaproveitar dados da ficha;
- importar e exportar explicitamente o contrato NEXUS-THEME/1.

### Integração nativa adicionada

A marcação das superfícies usa seletores explícitos de elementos pertencentes ao NEXUS. Não usa seletores genéricos de section, article, .panel ou .card, e mantém a exclusão de .nexus-sheet, .nexus-canvas, .nexus-component e .nexus-ui-component.

Mapeamentos adicionados:
- **Panel:** inspetor de propriedades, configurações do sistema e superfícies de seção/detalhes da Biblioteca.
- **Card:** cards de recursos da Biblioteca e resumos de prévia.
- **Menu:** painel de menu e menus de criação/ações da Biblioteca.
- **Tabs:** navegação por abas da Biblioteca e do inspetor.
- **Popover:** popover de filtros da Biblioteca.
- **Window:** moldura de NexusPanelWindow e janela da Biblioteca.
- **Floating Panel:** painéis de ferramenta NEXUS.
- **Badge:** indicador de atalho da Biblioteca.
- **Divider:** separadores da barra de comandos da Biblioteca.

As opções aplicadas nessas superfícies são apenas visuais. A integração não troca seleção atual, não desabilita controles reais, não esconde cabeçalhos/ações reais e não altera largura, altura, posição ou redimensionamento de janelas Foundry. Propriedades estruturais continuam restritas às prévias até existir um contrato seguro para cada aplicação.

### Limites ainda abertos

Os diálogos DialogV2 utilizados pela Biblioteca já recebem classes NEXUS e são mapeados como componentes dialog. Ainda não há mapeamento de runtime para tooltips, alertas/notificações e indicadores de progresso reais; suas demonstrações no Estúdio não devem ser descritas como integração nativa. A aplicação de menus, popovers e abas também precisa de homologação funcional e visual no Foundry V14.360.

A limpeza ampla do legado e a revisão final de CSS continuam pendentes após a validação desta primeira integração. Nenhum teste automatizado substitui a homologação manual no Foundry.


### Conteúdo dinâmico e validação desta etapa

Cards de pastas/recursos e badges da Biblioteca são criados dinamicamente. Eles agora recebem seus identificadores de componente no momento da criação; a aplicação localizada das opções do perfil é executada após a atualização da coleção. As abas dinâmicas do inspetor também recebem a identificação e aplicam suas opções sem depender de um novo render de ApplicationV2.

No HEAD b8eaa5f8f7e701e73b3718b6e6bd8e55cff4af72:
- CI Validate NEXUS: aprovado.
- CI Validate and Release: validação, build e upload do pacote aprovados.
- Suíte: 190/190 arquivos de teste aprovados.
- ZIP: integridade confirmada, sem erros de compactação.
- Release: ignorada porque a PR permanece Draft.
- Nenhuma alteração de manifesto ou metadados de sistema foi incluída nesta etapa.

A revisão estática dos estilos do Estúdio não encontrou seletores nexus-design-studio* órfãos nos arquivos de estilo examinados. Não foi feita remoção em massa de CSS com base apenas em ausência de correspondência textual, para evitar apagar classes construídas dinamicamente ou usadas por outros módulos.


### Integração DialogV2 — 2026-12-25

As chamadas DialogV2 da Biblioteca agora passam por wrappers que preservam a chamada estática da classe e acrescentam as classes NEXUS na configuração ApplicationV2. O adaptador identifica somente essas instâncias, marca o componente dialog e aplica o estilo de alerta quando a variante correspondente está selecionada. Os diálogos de outros módulos e do próprio Foundry não recebem essas classes.

O compilador de CSS dos componentes agora aceita o componente como raiz da ApplicationV2 ou como elemento descendente, mantendo o escopo sob uma aplicação NEXUS. Isso permite CSS personalizado em janelas e diálogos reais sem ampliar seletores para aplicações externas.

No commit 2723c29c04e3e71abd985e2e74b159ff119a2d5e:
- Validate NEXUS: aprovado.
- Validate and Release: validação estática, suíte, build e upload aprovados.
- Suíte: 190/190 arquivos de teste aprovados.
- Pacote: ZIP validado sem erros de compactação.
- Release: ignorada porque a PR continua Draft.
- Homologação manual no Foundry V14.360: pendente.


### Demonstrações dos 22 componentes — 2026-12-25

A revisão do catálogo encontrou seis componentes de entrada que tinham prévia, mas não possuíam exemplos declarados: Text Field, Text Area, Checkbox, Radio, Switch e Select. Foram adicionadas demonstrações documentadas para variantes, estados, tamanhos, ajuda, validação, seleção e limpeza.

Agora:
- os 22 IDs do catálogo possuem uma prévia específica no template;
- os 22 componentes possuem pelo menos um exemplo declarado;
- o Estúdio exibe os exemplos do componente selecionado junto à prévia;
- as propriedades continuam sendo geradas a partir do schema declarativo do catálogo;
- o contrato de teste impede regressões na cobertura e na separação do catálogo da ficha.

A lista de exemplos usa texto compacto, sem criar cartões adicionais ou painéis aninhados. A tipografia respeita o limite mínimo de 11 px do projeto.

### Verificação final desta rodada

Verificação concluída no commit 0307b4f9dd4bffc43327ccc0571b13745c6f596a:
- Validate NEXUS: aprovado.
- Validate and Release: validação, build e upload do pacote aprovados.
- Suíte: 190/190 arquivos de teste aprovados.
- ZIP: integridade confirmada.
- Release: ignorada porque a PR permanece Draft.
- Foundry V14.360: homologação manual ainda pendente.

A revisão confirmou que o Estúdio e seu template não possuem referências ao catálogo antigo de componentes da ficha. Os seletores nexus-design-studio examinados possuem correspondência no template ou no JavaScript. Não foi feita remoção indiscriminada de CSS ou funções sem prova de que estivessem sem uso.


## Revisão estratégica e validação do HEAD `44271c0e778faafac751c55aa918eece6d736743`

A revisão do estado atual confirma:

- O catálogo contém **22 componentes em oito famílias**, com prévia específica e schema declarativo para todos.
- Os dados de personalização do sistema permanecem isolados em `systemComponentOptions` e `systemComponentStyles`; os campos de componentes de ficha não são reutilizados.
- O adaptador identifica controles reais somente dentro de aplicações NEXUS e exclui fichas, Canvas, componentes de ficha e controles que já possuem outro contrato.
- A integração real atual cobre botões, campos de texto, textareas, selects, checkboxes, radios e switches, com um subconjunto explícito de opções visuais. Estados demonstrativos como desativado, carregando, erro e seleção continuam limitados às prévias.
- Superfícies NEXUS de painel, cartão, menu, abas, popover, diálogo, janela, painel flutuante, badge e divider são identificadas e recebem um subconjunto de propriedades visuais nas instâncias reais: raio, padding e elevação de superfícies; largura/altura de itens e visibilidade de ícones/divisórias em menus; orientação, indicador e largura total de abas; raio/elevação de popovers; elevação de diálogos; raio/elevação de janelas e painéis flutuantes; cor personalizada de badges; orientação/espessura de divisores. Opções que alterariam conteúdo, seleção, estrutura, redimensionamento ou geometria da janela permanecem limitadas às prévias ou são deliberadamente ignoradas para preservar os contratos das aplicações.
- A estrutura do Estúdio mantém o seletor à esquerda, a demonstração no centro e as opções de tema/categorias à direita, separando a seleção do componente da edição.

### Validação automatizada do HEAD

- Run `51818535292` — Validate package: aprovado.
- Run `51818535269` — Package and regression validation: aprovado.
- Suíte: **190/190 arquivos de teste aprovados**.
- Sintaxe, validação do pacote, build e upload do ZIP: aprovados.
- Artefato de validação: `nexus-1.0.0.266.zip`, 727.621 bytes.
- A etapa de release foi ignorada porque a PR permanece em Draft. Esse artefato de CI não é uma nova publicação.
- Homologação manual no Foundry V14.360: pendente.

### Próxima sequência recomendada

1. Homologar no Foundry V14.360 os adaptadores existentes, verificando que controles de fichas, Canvas e aplicações de terceiros não sejam alterados.
2. Implementar adaptadores reais, por tipo de aplicação, para superfícies, navegação e janelas já identificadas, sem ampliar seletores genéricos.
3. Validar cada adaptador com testes de escopo e comportamento; manter as prévias independentes dos controles reais.
4. Integrar esta PR primeiro na `main`; somente depois atualizar e revalidar a PR #321, que depende desta branch.

Nenhum manifesto, metadado de sistema, tag ou release foi alterado nesta revisão.

