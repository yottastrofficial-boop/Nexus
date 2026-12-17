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

## Validação e critérios de aceitação
Os contratos dedicados dos painéis foram criados ou ampliados, mas ainda não foram executados nesta branch. As verificações realizadas até aqui são inspeções estáticas de estrutura, seletores, hooks e cascata CSS; não equivalem à execução dos testes nem à validação visual/funcional no Foundry VTT 14.360. Portanto, nenhum painel deve ser considerado homologado.

A suíte oficial é `node tests/run-all.mjs` (Node.js 22), conforme `.github/workflows/release.yml` e `docs/TESTING.md`. A branch `ui/editor-panels-rebuild` não dispara os workflows de push atualmente configurados; sem abrir PR, a suíte não será executada pelo CI. Não abrir PR ou disparar publicação como atalho sem autorização.

## Versão e publicação
Nenhuma alteração de versão, manifesto, `system.json` ou release nesta branch. Qualquer atualização desses metadados, criação de PR para validação ou publicação deve aguardar a conclusão dos testes e da homologação visual e depender de autorização expressa.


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


## Auditoria cruzada — superfícies compartilhadas
Na revisão posterior dos painéis, identifiquei que a regra compartilhada de estados vazios ainda incluía `.nexus-alias-empty` junto de `.nexus-inspector-empty`, com `!important`. Isso fazia o estado vazio de Estrutura de Dados herdar borda tracejada, fundo e padding de cartão, sobrepondo a apresentação específica já definida para aliases. Removi somente `.nexus-alias-empty` da regra compartilhada e ampliei `tests/editor-data-panel-contract.test.mjs` para impedir o retorno dessa herança. A apresentação vazia do Inspetor de Propriedades permanece intacta.

A alteração não modifica dados, renderização, listeners ou comportamento de criação de aliases; corrige apenas a precedência visual da folha compartilhada.


### Precedência dos layouts próprios
A auditoria também encontrou duas colisões na camada compartilhada `.nexus-menu-panel`: o `gap`/padding global com `!important` se sobrepunha ao espaçamento próprio de Configurações, Comportamento e Aparência Global; e a regra compartilhada de rótulos forçava `display:flex`, impedindo a grade de duas colunas da Aparência Global. Separei as propriedades comuns do espaçamento padrão, excluí os três painéis com layout explícito das regras de gap/padding e excluí Aparência Global da regra flex genérica de rótulos. Os contratos dos três painéis foram ampliados para proteger essas exceções. Não acrescentei novos `!important` nem alterei o HTML, os dados ou os listeners.


### Controles especializados e cascata compartilhada
A auditoria das regras finais de controles encontrou uma colisão adicional entre os estilos genéricos de formulário/botão e os controles compactos da Organização e da Estrutura de Dados. A regra de inputs estava transformando a pesquisa da árvore — que deve ficar integrada ao contêiner — em um campo com borda e fundo próprios; também anulava as dimensões compactas da pesquisa de aliases. As regras de botões base, hover e disabled estavam alcançando as linhas da árvore e seus controles de visibilidade/bloqueio, apesar de esses elementos já possuírem apresentação específica.

Excluí apenas esses elementos especializados das regras genéricas correspondentes. Os contratos de Organização e Estrutura de Dados agora protegem essas exceções. Nenhum listener, dado persistido, estrutura de template ou comportamento funcional foi alterado. A validação permanece estática até a execução da suíte e inspeção no Foundry VTT 14.360.


### Navegação por abas e botões compartilhados
A continuação da auditoria encontrou uma terceira colisão: a regra final de botões genéricos também alcançava os botões dentro de `.nexus-inspector-tabs` e `.nexus-data-mode`. Isso podia substituir as abas planas — com sublinhado para o item ativo — por botões com fundo, borda e altura do padrão genérico. Excluí esses dois grupos das regras compartilhadas de botão base, hover e disabled. Os contratos de Propriedades e Estrutura de Dados agora verificam essa separação. A alteração mantém intactos os controles de ação comuns e não modifica a lógica das abas.


### Botões compactos de restauração no Inspetor
A auditoria dos controles especiais identificou que os botões `.nexus-field-reset` (ícone de restauração ao lado de valores de aparência) eram alcançados pelas regras genéricas de botão. Isso anulava parte da apresentação compacta definida para esses controles e podia afetar o alinhamento com os campos. As regras compartilhadas de botão base, hover e disabled agora os excluem; o contrato de Propriedades protege a exceção. O anel de foco acessível permanece aplicado.
