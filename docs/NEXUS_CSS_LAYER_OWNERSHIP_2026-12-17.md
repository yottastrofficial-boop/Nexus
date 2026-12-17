# NEXUS — ownership das camadas CSS

Atualizado em 17/12/2026. Este documento define a responsabilidade de cada folha carregada por `system.json`. A ordem de carregamento continua deliberada: estilos-base e compatibilidade primeiro; estilos especializados depois.

| Folha | Responsabilidade | Não deve assumir |
|---|---|---|
| `nexus-v1.0.0.css` | Base histórica da ficha/Canvas e fallback para controles que precisam continuar utilizáveis sem o Design System opcional. | Regras específicas de janelas flutuantes ou layouts finais da Biblioteca. |
| `nexus-universal-library.css` | Compatibilidade e estrutura compartilhada da Biblioteca universal e integração com o chrome nativo do Foundry. | Ser a camada final para correções recentes de geometria da Biblioteca. |
| `nexus-design-system.css` | Tokens, tipografia, controles comuns, superfícies compartilhadas e integrações globais com Foundry. | Regras detalhadas de um editor específico ou de uma tela específica da Biblioteca. |
| `nexus-floating-panels.css` | Geometria e conteúdo das janelas flutuantes; menus Configurações, Aparência, Propriedades, Dados, Comportamento e Organização; busca de aliases e árvore de camadas. | Layout da ficha principal, Canvas ou layout final da janela autônoma da Biblioteca. |
| `nexus-library-final-overrides.css` | Camada autoritativa das decisões finais de navegação, catálogo, Inspector, operações, prévias e responsividade da Biblioteca. | Regras globais ou de fichas de atores. |
| `nexus-actor-sheet-quality.css` | Ajustes visuais finais e estritamente escopados para componentes da ficha de ator. | Estilização de janelas, Biblioteca, Canvas ou controles globais. |

## Regras de manutenção

1. Antes de adicionar um override, localizar a regra proprietária e decidir se a regra existente deve ser corrigida em vez de acrescentar outra.
2. Não usar a posição final no manifesto como sinônimo de propriedade visual. A camada da Biblioteca precede a camada final e escopada da ficha de ator.
3. Regras de um editor flutuante pertencem a `nexus-floating-panels.css`; regras de aparência global não devem ser duplicadas em `nexus-design-system.css`.
4. Fallbacks sem o Design System devem ser pequenos, semanticamente escopados e mantidos na folha-base. A versão temática pode complementar o fallback com tokens, sem substituir seu funcionamento.
5. Não remover regras repetidas apenas por terem o mesmo seletor. Regras em media queries, estados ou modos distintos podem ser necessárias. A consolidação exige comparar propriedades, contexto, especificidade e comportamento em Foundry.
6. A árvore de camadas tem proprietário único: `nexus-floating-panels.css`. Não adicionar `!important` nessa árvore.
7. A camada de qualidade da ficha deve permanecer por último e continuar limitada aos componentes da ficha; não deve se transformar em uma folha global de overrides.

## Consolidação aplicada nesta etapa

- O botão de adicionar comportamento passou a ser estilizado em `nexus-floating-panels.css`, junto aos demais controles do editor de comportamento.
- Regras redundantes de fluxo e do botão de adicionar comportamento foram retiradas de `nexus-design-system.css`; o Design System mantém apenas os tokens e controles compartilhados.
- Navegação, seções, campos e estados vazios do Inspector foram retirados da folha global e concentrados na camada dos painéis flutuantes.
- O contêiner do editor de Propriedades também foi movido para a camada dos painéis flutuantes; a folha global conserva somente primitivas realmente compartilhadas.
- O seletor genérico de superfície não inclui mais o editor de comportamento. A janela flutuante é responsável por sua própria estrutura.
- A busca de aliases recebeu fallback básico na folha-base, preservando sua legibilidade quando o Design System opcional não está ativo.
- Os contratos de teste foram alinhados aos proprietários reais, sem exigir que a camada da Biblioteca seja a última folha do manifesto.

## Dívida remanescente

A Biblioteca ainda possui regras históricas de estrutura distribuídas entre `nexus-universal-library.css`, `nexus-design-system.css`, `nexus-floating-panels.css` e `nexus-library-final-overrides.css`. Os seletores repetidos não devem ser removidos em lote: parte deles corresponde a breakpoints, modos de exibição ou correções específicas. A próxima rodada deve consolidar por componente, comparando as declarações efetivas e mantendo testes de desktop, largura intermediária e mobile.
