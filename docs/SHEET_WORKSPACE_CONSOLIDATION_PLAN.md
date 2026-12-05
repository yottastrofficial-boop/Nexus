# NEXUS — Painéis independentes do Workspace

## Decisão atual

Os seis editores da ficha — Propriedades, Camadas, Comportamento, Aparência, Configurações e Estrutura de dados — são ferramentas independentes e devem abrir em janelas ApplicationV2 separadas. A Biblioteca Universal permanece como aplicação independente. A consolidação anterior em uma única janela com abas foi revertida: manter mais de um painel aberto simultaneamente é importante para comparar a interface e permitir avaliação visual.

Cada ferramenta mantém seu próprio conteúdo, estado de apresentação e identidade de janela:

| Chave | Janela | Responsabilidade |
|---|---|---|
| `component` | Propriedades | Edição contextual do componente selecionado |
| `layers` | Camadas | Hierarquia, grupos, visibilidade, bloqueio e ordem |
| `behavior` | Comportamento | Fluxos, gatilhos, condições e ações |
| `style` | Aparência global | Design System, tema, paleta e tipografia |
| `settings` | Configurações do editor | Grade, encaixe e guias do Canvas |
| `aliases` | Estrutura de dados | Campos próprios e propriedades nativas |
| `library` | Biblioteca Universal | Aplicação independente; não é uma janela interna duplicada |

## Geometria e posicionamento

- As seis janelas de ferramentas da ficha usam tamanho inicial de **400 × 600 px**, incluindo bordas.
- A Biblioteca Universal permanece em uma aplicação própria, com tamanho inicial de **900 × 600 px**.
- Propriedades, Camadas e Comportamento recebem posições lado a lado quando a largura da tela permite, em vez de se sobreporem no centro.
- A identidade de cada janela é sua própria chave; abrir ou fechar uma não substitui as outras.
- A Biblioteca Universal permanece independente e mantém seu próprio dimensionamento de 900 × 600 px.
- A área interna de conteúdo pode ser alguns pixels menor que a moldura por causa das bordas e do cabeçalho; isso não altera a dimensão externa de 400 × 600 px.

## Arquitetura e ciclo de vida

- `sheet-tool-registry.js` é a fonte única de títulos, ícones, ordem e dimensões.
- `_nexusFloatingPanels` mantém as raízes DOM originais acessíveis mesmo quando uma janela está fechada.
- `_nexusPanelWindows` mantém as instâncias ApplicationV2 abertas por chave independente.
- `_nexusPanelOpenPromises` serializa somente aberturas concorrentes da mesma ferramenta; janelas diferentes podem abrir simultaneamente.
- A seleção canônica continua pertencendo à ficha. Propriedades, Camadas e Comportamento recebem atualizações a partir desse mesmo estado, sem duplicá-lo.
- Fechar um dos três editores não limpa o alvo enquanto outro editor contextual permanecer aberto.
- A renderização do editor de Comportamento consulta sua própria raiz DOM, inclusive após o reparenting para ApplicationV2.

## Criação de fluxos

O botão **Adicionar fluxo** deve continuar usando o comando canônico `add-flow` e a persistência existente. O painel Comportamento é atualizado diretamente por sua chave, sem depender da janela Propriedades.

A cobertura Playwright preparada agora percorre a criação, edição do nome, duplicação e exclusão de fluxos; inclusão e remoção de gatilhos, condições e ações; e persistência dos elementos configurados após fechar/reabrir a ficha. A execução ainda depende de uma instância autenticada do Foundry VTT 14.360 e de um mundo descartável.

## Design visual

A folha `nexus-floating-panels.css` é a camada final de apresentação dos seis painéis da ficha. Ela padroniza moldura, cabeçalho, superfície, rolagem, tipografia, campos, botões, foco por teclado, seções, estados vazios, árvore de Camadas e editor de fluxos. Os painéis recebem descrições contextuais e uma hierarquia visual comum, com rolagem interna para preservar todo o conteúdo dentro da moldura externa. A folha `nexus-universal-library.css` mantém a Biblioteca independente, com identidade visual compatível e layout próprio.

O CSS é carregado depois do Design System para que o novo padrão tenha precedência. As cores continuam vinculadas aos tokens do tema ativo. Testes automatizados verificam o contraste dos 12 temas integrados e o cenário Playwright aplica cada tema a uma janela de amostra para conferir a propagação dos tokens aos campos e botões. A Biblioteca Universal mantém seus próprios componentes e identidade visual.

## Critérios de aceite

- [ ] Os seis painéis de ferramentas abrem em janelas independentes.
- [ ] É possível manter Propriedades, Camadas e Comportamento abertas simultaneamente.
- [ ] Cada painel de ferramenta tem moldura externa de 400 × 600 px.
- [ ] A Biblioteca Universal permanece independente, com dimensão externa inicial de 900 × 600 px.
- [ ] Propriedades, Camadas e Comportamento ficam lado a lado quando há espaço suficiente.
- [ ] Selecionar um componente atualiza os três painéis sem trocar ou fechar janelas.
- [ ] Criar, renomear, duplicar, excluir e salvar fluxos funciona no painel Comportamento.
- [ ] Fechar uma janela não afeta as demais nem limpa prematuramente o alvo selecionado.
- [ ] Todos os sete destinos permanecem acessíveis pela navegação.
- [ ] Tema claro, escuro e perfis personalizados preservam contraste e legibilidade.
- [ ] CI e testes automatizados aprovados.
- [ ] Validação visual/funcional executada em Foundry VTT 14.360, em mundo descartável.

## Limite de validação

Os testes automatizados verificam identidade, geometria declarada, ciclo de abertura, renderização e persistência. Eles não substituem a comparação visual e o teste funcional no cliente real do Foundry VTT 14.360.
