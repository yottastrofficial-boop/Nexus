# Actor Sheet Workspace — arquitetura e plano de implementação

## Objetivo

Transformar a ficha em um editor modular organizado ao redor de um Canvas central limpo. A navegação e as ações de edição ficam fora da área de conteúdo, sem botões permanentes sobre os componentes.

## Estrutura visual

- **Trilho esquerdo:** abre Biblioteca, Camadas e Configurações.
- **Painel lateral esquerdo:** aparece quando uma ferramenta é aberta e ocupa espaço próprio; não cobre o Canvas.
- **Canvas central:** mantém a área de trabalho e os componentes modulares em cards.
- **Trilho direito:** lista os layouts em botões quadrados com ícone e nome. O layout Principal é o inicial e não pode ser excluído.
- **Menu contextual de layout:** abre com clique direito sobre qualquer botão do trilho direito.

## Ações dos layouts

O menu contextual oferece:

- Renomear.
- Alterar ícone.
- Propriedades (nome e ícone nesta primeira fatia).
- Duplicar layout.
- Excluir layout, com confirmação; Principal é protegido.

A criação de layouts fica disponível no modo de Configurações, pelo botão abaixo da lista de layouts e pela seção Layouts do painel.

Cada layout preserva seus próprios componentes, grupos e configurações. Ao duplicar, os IDs de layout, componentes e grupos são regenerados e as referências internas conhecidas são remapeadas.

## Configurações

A antiga área independente de Aparência deixa de existir como destino de navegação. Suas responsabilidades passam a integrar Configurações, organizadas progressivamente em:

1. Layouts.
2. Componentes.
3. Propriedades.
4. Comportamentos.
5. Organização.
6. Design System (temas, cores e tipografia).
7. Canvas (dimensões, grade, encaixe e guias).
8. Dados e propriedades do Actor.

A primeira fatia implementa o painel de Configurações, criação de layouts, acesso à Biblioteca e navegação de Camadas. As áreas de edição detalhada de propriedades, comportamentos, Design System e Canvas ainda precisam ser conectadas aos serviços já existentes; não devem ser tratadas como concluídas.

## Preservação técnica

- Manter a estrutura persistida de layouts nas flags do Actor.
- Preservar o Canvas de 800 × 800 e seus mecanismos de seleção, movimento, resize, agrupamento e drag-and-drop.
- Não reintroduzir janelas flutuantes antigas nem o antigo Inspector.
- Manter a Biblioteca Universal como aplicação independente.
- Usar o histórico existente para registrar operações de layout e edição; não substituir o mecanismo de histórico nesta etapa.

## Próximas etapas

1. Validar o novo shell visual e os trilhos no Foundry VTT 14.360.
2. Completar Camadas com hierarquia, seleção, visibilidade, bloqueio e reordenação.
3. Conectar Configurações aos editores de componentes, propriedades e comportamentos.
4. Integrar Design System e configurações do Canvas ao mesmo painel.
5. Cobrir criação, troca, duplicação, renomeação, ícones, exclusão e histórico com testes de regressão.
6. Validar responsividade, foco/teclado e persistência em sessão real antes de marcar a PR como pronta.

## Critério de aceite

Nenhum controle de navegação fica sobre o Canvas; os layouts são alternáveis pelo trilho direito; clique direito abre as ações do layout; Principal permanece protegido; alterações persistem no Actor sem perda dos dados e interações já existentes.
