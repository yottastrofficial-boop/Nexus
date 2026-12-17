# Direção visual anti-AI-slop — NEXUS

Status: direção ativa para revisão e implementação incremental.  
Escopo: menus, painéis, fichas, biblioteca, chat, janelas e superfícies de trabalho do NEXUS.

## Princípio central

O NEXUS não deve parecer um template de dashboard, um kit SaaS genérico ou uma composição de cartões decorativos. Cada decisão visual precisa decorrer da tarefa, da estrutura dos dados, do contexto de uso ou da identidade do produto. Não basta remover gradientes e arredondamentos: é necessário substituir a decisão genérica por uma hierarquia funcional.

O Editor é uma ferramenta de autoria para Foundry VTT. Seus menus devem se comportar como ferramentas profissionais de trabalho: densidade controlada, informação escaneável, controles previsíveis, estados inequívocos e pouco ruído ornamental.

## Direção visual do NEXUS

- **Identidade:** interface técnica, sóbria e precisa; o destaque cromático vem do tema escolhido pelo usuário, não de gradientes decorativos fixos.
- **Superfícies:** uma superfície elevada por janela flutuante. Dentro dela, preferir fundo contínuo, espaçamento e divisores semânticos. Cartões internos só quando representam entidades independentes ou uma unidade manipulável.
- **Hierarquia:** título da janela > título de seção > rótulo de campo > ajuda contextual. Não simular hierarquia com caixas, badges ou caps em todos os elementos.
- **Densidade:** priorizar leitura e velocidade de operação. Não transformar cada campo ou ação em um bloco isolado; agrupar controles relacionados e manter alinhamentos consistentes.
- **Controles:** botões de ação, toggles, tabs, campos e itens de árvore devem ter geometrias distintas quando suas funções forem distintas.
- **Estados:** seleção, foco, hover, desabilitado, erro, vazio e carregamento precisam ser reconhecíveis sem depender só de cor.
- **Ícones:** usar apenas quando melhoram reconhecimento ou orientação. Não adicionar ícones decorativos a cada título, seção ou cartão.
- **Movimento:** transições curtas e discretas para feedback. Sem animação de entrada generalizada, hover de elevação ou pulsos decorativos.
- **Acessibilidade:** foco visível, contraste adequado, alvos utilizáveis, rótulos claros e estados acessíveis preservados.

## Anti-padrões a procurar

1. Cartões aninhados, “card soup” e bordas em volta de cada grupo.
2. Sombras repetidas em controles que não são overlays.
3. Gradientes azul-roxo, brilhos neon, glassmorphism e halos sem significado funcional.
4. Tudo arredondado com o mesmo raio, independentemente da função.
5. Botões com a mesma aparência para ações primárias, secundárias, destrutivas e navegação.
6. Ícones em tiles coloridos, emojis e badges usados como decoração.
7. Títulos em caixa alta com tracking exagerado em todas as seções.
8. Microtexto, metadados apagados e hierarquia tipográfica sem contraste.
9. Espaçamento uniforme aplicado indiscriminadamente, sem distinguir grupos, campos e ações.
10. Empty states genéricos em caixas tracejadas que não explicam a próxima ação.
11. Painéis que parecem sete cópias do mesmo template, apesar de terem tarefas diferentes.
12. CSS global que força a mesma aparência em árvore, abas, campos, botões, listas e componentes do Canvas.

Nenhum item é proibido isoladamente. Uma exceção deve ser explicável pela função, conteúdo, estado ou identidade do NEXUS — não apenas por preferência estética.

## Diretrizes específicas dos sete menus do Editor

- **Configurações do editor:** preferências diretas, agrupadas por assunto; sem navegação interna redundante.
- **Aparência global:** controles de tema e tipografia com prévia/associação visual clara; não converter cada opção em cartão.
- **Propriedades:** formulário contextual ao elemento selecionado; campos agrupados por tarefa e sem caixas aninhadas.
- **Organização/Camadas:** árvore plana, recuo para hierarquia, seleção clara e ações compactas na linha.
- **Estrutura de dados:** caminhos e valores precisam ser legíveis e distinguíveis; cartões só para definições independentes.
- **Comportamento:** editor de fluxo com hierarquia entre gatilho, condição e ação; evitar que cada controle vire um cartão semântico falso.
- **Biblioteca de elementos:** navegação, catálogo e detalhes devem ter papéis distintos; os itens de catálogo podem ter representação própria porque são objetos selecionáveis.

## Prompt de revisão para agentes de código

> Revise a interface NEXUS como um produto real, não como um template de dashboard. Identifique padrões visuais sem justificativa funcional: cartões aninhados, excesso de bordas e sombras, gradientes/glows, glassmorphism, raios uniformes, ícones decorativos, badges inúteis, microtexto, hierarquia tipográfica fraca, espaçamento repetitivo e controles com aparência indistinta. Para cada achado, indique seletor/arquivo, evidência visual ou estrutural, motivo pelo qual prejudica a tarefa e substituição proposta. Não troque um clichê por outro: cada solução deve decorrer da função concreta do componente e da identidade do NEXUS. Inspecione o DOM e os estados reais antes de editar. Preserve eventos, atributos, persistência, navegação, acessibilidade, temas, redimensionamento e componentes do usuário. Prefira corrigir a regra proprietária; não empilhe overrides nem remova regras duplicadas sem provar que são inertes. Adicione testes de contrato para cada mudança relevante. Não declare validação visual concluída sem executar o Foundry e inspecionar os estados reais.

## Prompt para revisão de menus

> Audite os sete menus do Editor separadamente: Configurações, Aparência global, Propriedades, Organização/Camadas, Estrutura de dados, Comportamento e Biblioteca. Para cada menu, identifique a tarefa principal, a hierarquia de informação, os grupos reais, as ações frequentes, os estados vazios e os controles especializados. Redesenhe a composição em torno dessas tarefas. Não aplique uma grade de cartões idênticos nem um único estilo a todos os controles. Use superfície única para a janela, divisores discretos entre grupos relacionados e cartões somente para objetos independentes. Diferencie visualmente navegação, ação, seleção e edição. Mantenha densidade útil, rótulos claros e foco visível. Não altere lógica ou estrutura de dados para obter uma melhoria cosmética.

## Referências consultadas

- Better Design — catálogo de padrões genéricos e exceções justificáveis: https://github.com/Moddingflow/better-design/blob/main/skills/better-design/references/ai-slop.md
- Design Slop — catálogo de sintomas de superfícies, bordas e containers: https://github.com/wpgaurav/design-slop/blob/main/references/slop-patterns.md
- Apple Human Interface Guidelines — Sidebars: hierarquia curta e ícones com propósito: https://developer.apple.com/design/human-interface-guidelines/sidebars
- Apple Human Interface Guidelines — Toolbars: ações priorizadas, grupos consistentes e evitar sobrecarga: https://developer.apple.com/design/human-interface-guidelines/toolbars

## Regra de validação

A auditoria estática identifica riscos e contratos; não substitui a inspeção visual. Cada painel precisa ser conferido no Foundry em estado normal, vazio, selecionado, foco por teclado, tema alternativo e viewport estreito. Qualquer mudança que afete árvore, tabs, handlers, redimensionamento, dados ou Canvas exige teste funcional específico.
