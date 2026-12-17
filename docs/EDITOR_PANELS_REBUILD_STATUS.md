# Reconstrução visual dos painéis do Editor — estado (base 1.0.0.259)

Branch: `ui/editor-panels-rebuild`. Nada aqui foi validado no Foundry VTT 14.360; testes automáticos não substituem a validação visual.

## Método
Para cada painel: (1) mapear as camadas de CSS que o definem; (2) consolidar numa definição única em `nexus-floating-panels.css`, removendo as camadas sobrepostas em vez de acrescentar overrides; (3) sem novo `!important`; (4) contrato de teste que impede o retorno das camadas.

## Estado por painel
| Painel | Camadas / regras (antes) | Estado | Observação |
|---|---|---|---|
| Organização | ~11 camadas, 100 regras removidas | **Reconstruído (aguarda validação visual)** | Lista plana, recuo + guia vertical, barra de seleção, oculto/bloqueado destacados; linha ativa não é mais repintada como botão sólido. Contrato: `tests/layers-panel-tree-contract.test.mjs` |
| Configurações | 41 regras, 25 `!important` | **Reconstruído (aguarda validação visual)** | Navegação lateral e drawer removidos; lista direta de preferências. CSS legado específico removido; contrato dedicado adicionado. |
| Estrutura de Dados | 74 regras, 99 `!important` | **Reconstruído (aguarda validação)** | Criação recolhível; modos próprios/nativos preservados; edição, fórmulas, aliases e operações mantidos. Contrato: `tests/editor-data-panel-contract.test.mjs` |
| Propriedades | 170 regras, 263 `!important` | **Reconstruído (aguarda validação)** | Seções planas com separadores; removidas as camadas antigas que voltavam a transformar cada seção em cartão. Contrato: `tests/editor-properties-panel-contract.test.mjs` |
| Comportamento | 570 regras relacionadas; 544 removidas (1.104 `!important`) | **Reconstruído (aguarda validação)** | Renderizador atual preservado; camadas CSS antigas removidas e substituídas por uma fundação única. Contrato: `tests/editor-behavior-panel-contract.test.mjs` |
| Aparência Global | 27 regras antigas removidas (128 `!important`) | **Reconstruído (aguarda validação)** | Formulário em coluna única; paletas e tipografia preservadas. Contrato: `tests/editor-global-appearance-panel-contract.test.mjs` |
| Biblioteca | 40 regras na camada final, 201 `!important` | **Preservada (aguarda validação visual)** | Folha final é carregada por último; contratos protegem geometria, footer e menus. Sem remoção especulativa. |

Fundação aplicada a todas as famílias: tokens tipográficos (mín. 11px) e de raio.

## Configurações — reconstrução
A navegação lateral de categoria foi removida porque existia apenas uma categoria; o drawer intermediário também foi eliminado. O painel agora apresenta diretamente a seção Organização e seus quatro controles. O listener de navegação sem uso e os estilos legados do rail/drawer foram removidos. O scroll passa a pertencer ao próprio painel. A validação visual no Foundry VTT 14.360 continua pendente.

Contrato: `tests/editor-settings-panel-contract.test.mjs`.

## Critérios de aceitação (1–14): continuam pendentes, exceto 13 (testes automáticos anteriores aprovados). Os contratos de Configurações, Estrutura de Dados e Propriedades foram adicionados ou ampliados, mas ainda não foram executados; nenhum painel foi validado visualmente.

## Versão
Nenhuma alteração de versão/manifesto. Recomendação: **1.0.0.260** somente após a reconstrução dos sete painéis e a validação visual no Foundry; `manifest.json` e `system.json` devem ser atualizados juntos, com release criada pelo fluxo oficial e autorização expressa.


## Estrutura de Dados — reconstrução
A criação de campos próprios passou a ser uma seção recolhível para não competir visualmente com a pesquisa e edição. Os modos Campos próprios e Dados do sistema permanecem separados. O painel foi reorganizado como fluxo plano, sem cartões aninhados para cada etapa; o editor selecionado mantém suas operações e campos específicos. A folha de estilos antiga, que continha várias gerações conflitantes de regras para aliases, foi limpa; a definição específica agora pertence a `nexus-floating-panels.css`. Na revisão posterior, removi também a herança de superfície genérica que ainda aplicava bordas e fundos de cartão às áreas de criação, seleção e fórmula; o contrato agora impede esse conflito de voltar.

Foram preservados os hooks usados pelos listeners: criação, busca, seleção, edição de campos, modo de cálculo/fórmula, vínculo ao Actor, copiar, restaurar, excluir e restauração de propriedades nativas. Nenhuma alteração foi feita no formato persistido dos dados ou na lógica de cálculo.

**Validação pendente:** execução do runner automatizado e inspeção visual no Foundry VTT 14.360. A revisão estática confirma a preservação dos seletores e a remoção das camadas CSS antigas, mas não substitui esses testes.

## Propriedades — reconstrução
As seções do inspetor voltaram a usar a estrutura plana definida pela fundação do painel: espaçamento vertical, divisórias discretas e fundo transparente. Removi o agrupamento genérico que as repintava como cartões e retirei 18 regras antigas do CSS principal que repetiam/contradiziam a apresentação das seções (33 declarações `!important`). As abas Dados, Aparência e Avançado, os campos dinâmicos, o editor de apresentação, os controles de grupo e os hooks de interação foram preservados. O contrato verifica a estrutura e impede o retorno das superfícies aninhadas.

**Validação pendente:** execução do runner automatizado e inspeção visual no Foundry VTT 14.360.


## Comportamento — reconstrução
O painel foi refeito visualmente em torno do renderizador atual de interações: barra de ferramentas, busca, cartões recolhíveis por comportamento, gatilhos, condições, sequência ordenada de ações e opções de execução. Os grupos são apresentados em fluxo plano; cada ação mantém um cartão próprio para separar seus parâmetros. Foram removidas as gerações antigas de CSS que estilavam estruturas anteriores (abas de fluxo, painéis guiados e ações em formatos incompatíveis) e consolidadas as regras correspondentes em `nexus-floating-panels.css`. O CSS compartilhado de prévia de mídia e o editor de apresentação de propriedades foram preservados.

Foram preservados os hooks de dados e listeners, incluindo `data-interaction-editor`, `data-interaction-field`, `data-interaction-action`, `data-interaction-scope`, captura de atalhos, campos de fórmula e prévias de mídia. Nenhuma alteração foi feita na lógica do motor, no modelo persistido ou na execução das ações.

**Validação pendente:** execução do contrato automatizado e inspeção visual no Foundry VTT 14.360. A consolidação foi feita por inspeção estática; não equivale a teste funcional ou visual.


## Aparência Global — reconstrução
O painel `style` foi consolidado como um formulário único e vertical. Os cinco controles da paleta NEXUS e os cinco controles de áreas da interface continuam presentes, assim como tema base, família tipográfica e três escalas de texto. A rolagem pertence ao painel; os seletores de cor mantêm o elemento nativo `nexus-color-picker`, sem recriar seu controle ou interferir no Shadow DOM. Removi as camadas antigas de grade/linha concorrentes para `.nexus-global-color-grid` e os overrides específicos do painel; as regras agora ficam agrupadas em `nexus-floating-panels.css`. Os estilos genéricos do host do seletor de cor foram preservados.

Foram preservados os hooks `data-layout-setting`, `data-global-typography` e as ações de restauração de cores e fontes. Nenhum valor de tema, layout ou tipografia teve seu formato persistido alterado.

**Validação pendente:** execução do contrato automatizado e inspeção visual no Foundry VTT 14.360, incluindo abrir os seletores de cor, ajustar valores e verificar foco/rolagem.


## Biblioteca — preservada nesta etapa
A Biblioteca não foi reconstruída nesta rodada. Ela possui uma folha de cascata dedicada (`nexus-library-final-overrides.css`) com 40 regras e 201 declarações `!important`, carregada por último em `system.json`. O contrato `tests/library-final-cascade-layout.test.mjs` protege a geometria do shell, as colunas de navegação/Inspector, a posição do rodapé de operações e os menus flutuantes; `tests/library-cascade-and-menu-contract.test.mjs` também protege o uso da cascata final e os fluxos de menu.

A decisão é manter essa camada intacta até existir captura de referência e validação visual no Foundry VTT 14.360. Uma limpeza estática sem reproduzir a interface poderia quebrar o layout que a folha final foi criada para estabilizar.
