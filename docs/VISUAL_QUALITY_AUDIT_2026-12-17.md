# Auditoria de qualidade visual — NEXUS

Data de início: 17/12/2026  
Base de trabalho: `ui/editor-panels-rebuild` em `c078343ee6c4fac6dbedcea0f15bb17351f07ef8`  
Branch desta auditoria: `ui/visual-quality-audit-2026-12-17`

## Objetivo

Reduzir padrões visuais artificiais, genéricos e excessivamente decorativos sem uniformizar módulos que possuem funções diferentes. A qualidade deve ser avaliada no código, na hierarquia visual e na interface efetivamente renderizada no Foundry VTT 14.360.

## Critérios

- Remover contêineres e cartões sem função semântica; manter superfícies quando ajudam a agrupar conteúdo ou indicar uma área interativa.
- Evitar que regras globais imponham a mesma geometria a botões, abas, linhas de árvore, campos especializados e controles nativos.
- Usar tipografia legível e hierarquia consistente, sem aumentar indiscriminadamente texto de miniaturas ou prévias em escala.
- Preferir correção na regra proprietária do componente a novos overrides de compensação.
- Preservar contratos DOM, listeners, persistência, acessibilidade, navegação por teclado e compatibilidade com o Foundry.
- Não marcar validação visual como concluída sem inspeção no Foundry real.

## Estado por superfície

| Superfície | Estado nesta branch | Próxima validação |
|---|---|---|
| Compositor do chat | Refinamento CSS implementado; removida a apresentação como cartão independente e simplificadas as linhas da fila | Testar inserção, envio, fila, drag-and-drop, foco e estados no Foundry |
| Mensagens e referências do chat | Não alterado | Inspecionar cartões de recursos, mídia, links e mensagens longas |
| Menus e painéis do Editor | Reconstrução existente preservada; cascata compartilhada teve regras-base redundantes removidas nesta branch | Executar contratos e validar os sete painéis no Foundry |
| Biblioteca | Auditoria da ordem de carregamento concluída; camada final preservada sem overrides redundantes | Comparar DOM e handlers dos redimensionadores antes de qualquer remoção estrutural |
| Temas do Foundry | Auditoria automatizada inicial de contraste dos botões nos 12 temas; validação visual pendente | Testar todos os temas, contraste contextual, ícones, fontes e isolamento de módulos externos |
| Fichas de atores | Não alteradas | Auditar hierarquia, densidade, propriedades, componentes e estados |
| Registros e demais janelas | Não alterados | Inventariar e auditar cada superfície |

## Alterações desta branch

1. `styles/nexus-v1.0.0.css`: compositor do chat integrado visualmente ao fluxo nativo; removidos fundo, borda externa completa e cartões individuais na fila; preservados drop target, controles, estados e foco visível.
2. `tests/chat-composer-visual-contract.test.mjs`: contrato para impedir o retorno da hierarquia excessivamente encaixotada e proteger foco/estados.


## Segunda rodada — Design System e superfícies genéricas

Foi removida uma regra global que pintava indistintamente `.panel`, `.card`, `.directory-list` e `.directory-header` com o mesmo fundo. Agora:
- Painéis e cartões genéricos recebem somente tokens de cor de texto e borda; o fundo fica sob responsabilidade do componente que sabe se aquela superfície deve existir.
- Listas de diretório não recebem mais fundo de cartão por herança global.
- Cabeçalhos de diretório continuam usando a cor semântica da borda.
- Superfícies intencionais, como filtros da Biblioteca e prévias de componentes, continuam definindo seus próprios fundos.

Foi adicionado `tests/design-system-visual-quality.test.mjs` para proteger essa separação entre tokens globais e superfícies pertencentes aos componentes.

## Achados de auditoria da cascata

A Biblioteca tem uma cascata histórica extensa. Na inspeção estática atual:
- `nexus-universal-library.css`: 600 seletores distintos e 100 seletores redefinidos em mais de um ponto; os principais são workspace (14 definições), navegação lateral (13), painel de seção (13), corpo (11) e detalhes/Inspector (11).
- `nexus-v1.0.0.css`: 2.208 seletores distintos e 345 redefinições.
- `nexus-floating-panels.css`: 254 seletores distintos e 17 redefinições.

Esses números são indicadores para revisão, não autorização para apagar regras automaticamente: parte delas representa breakpoints, estados ou correções específicas. A próxima etapa deve consolidar as regras por componente e breakpoint, preservando o comportamento final efetivo.


## Terceira rodada — legibilidade da Biblioteca

Os rótulos e metadados das prévias de medidores de recurso passaram de 8px para 9px. O objetivo é evitar microtexto em conteúdo auxiliar que ainda precisa ser lido, sem inflar a escala dos elementos principais.

Foi ampliado o contrato visual para exigir 9px nessas duas superfícies de texto.

## Verificação estática desta rodada

- Os seletores e limites do compositor do chat foram encontrados e conferidos.
- O bloco do compositor tem chaves balanceadas.
- A apresentação externa está sem fundo e sem moldura de cartão; a fila usa separadores discretos.
- A área de arrastar, foco visível e estados de erro/sucesso permanecem presentes.
- A regra global de superfícies genéricas não define mais fundos.
- Os dois contratos visuais têm três casos cada.

Essas verificações são estáticas, executadas sobre os arquivos recuperados do branch. Não equivalem à execução da suíte Node nem à validação visual no Foundry.

## Quarta rodada — tipografia de controles compactos

Foram elevados os tamanhos tipográficos de alguns controles compactos que estavam abaixo de 10px:
- Metadados de assets da Biblioteca: 9px → 10px.
- Botões compactos de proficiência: 8px → 9px.
- Ações de restauração do Inspector: 9px → 10px.
- Prévia de medidor de recurso e seu rótulo: 8px → 9px.

Os elementos mantêm suas dimensões funcionais; a mudança é restrita à legibilidade do texto. O contrato visual também cobre esses limites.

## Quinta rodada — histórico do chat

O histórico do chat também tinha uma composição de cartões aninhados: cada mensagem recebia moldura, fundo e sombra; cabeçalho e conteúdo recebiam superfícies próprias. A regra foi simplificada para um fluxo de leitura contínuo:
- Mensagens separadas por espaçamento e divisor discreto.
- Cabeçalho sem faixa de fundo independente.
- Conteúdo sem segundo cartão dentro da mensagem.
- Mantidos cores semânticas, links, mídia, rolagens e cartões de recurso que tenham função própria.

O contrato do chat agora protege tanto o compositor quanto a hierarquia do histórico.
## Limitações da validação atual

A inspeção estática confirma que os seletores e propriedades esperados estão presentes. A suíte Node do repositório ainda precisa ser executada em ambiente com o checkout completo. A inspeção visual e funcional no Foundry VTT 14.360 permanece pendente.

Não houve alteração em `system.json`, versão, manifesto, release ou branch `main`.


## Sexta rodada — Biblioteca: cascata, menus e redimensionamento

A leitura detalhada de `nexus-universal-library.css` confirmou que a contagem de redefinições não representa apenas repetição cosmética: o arquivo contém sucessivas gerações de layout. Há regras antigas em Grid/Flex, uma etapa intermediária com redimensionadores e uma definição final identificada como layout autoritativo do Explorer 1.0.0.259. A definição final é a que estabelece a geometria atual de navegação, área de recursos e Inspector.

Não removi blocos históricos nesta rodada. Antes de excluir regras, ainda é necessário cruzar cada seletor com a estrutura DOM produzida pela Biblioteca e com os comportamentos dos redimensionadores; a simples presença de um override posterior não prova que todas as propriedades anteriores sejam descartáveis.

A revisão da ordem real de carregamento revelou que `nexus-library-final-overrides.css` é a última camada de estilos, conforme também exigido por testes existentes. Essa camada já mantém o layout efetivo do Explorer, os dois redimensionadores, o comportamento responsivo e o foco visível dos menus. Portanto, não seria correto atribuir essas garantias ao bloco mais antigo de `nexus-universal-library.css` nem adicionar outro override redundante. Removi a tentativa de duplicar essa regra e descartei o teste redundante; os contratos existentes `library-final-cascade-layout.test.mjs` e `library-cascade-and-menu-contract.test.mjs` já cobrem esses pontos.

## Limites e próximo passo da Biblioteca

A consolidação estrutural da cascata ainda não está concluída. O próximo passo seguro é comparar a estrutura DOM e os handlers de redimensionamento com o contrato visual, então retirar somente declarações antigas comprovadamente sem efeito. Em seguida, a auditoria segue para os menus do Editor. A validação estática deve ser executada no checkout completo e complementada por inspeção funcional no Foundry.


## Sétima rodada — menus do Editor: consolidação de regras duplicadas

A revisão de `nexus-floating-panels.css` encontrou regras compartilhadas que eram redefinidas posteriormente por uma camada final de apresentação. Em sete famílias de seletores, a regra inicial já não acrescentava comportamento: a definição posterior repetia as propriedades com a mesma ou maior prioridade e, em alguns casos, acrescentava o valor final pretendido.

Removi apenas essas declarações-base supersedidas:
- Rótulos e campos de formulário dos menus.
- Linhas de controles booleanos.
- Altura mínima padrão de textareas.
- Grades compartilhadas de inspetores e aliases (mantida a regra responsiva de coluna única).
- Cabeçalhos e barras de ações compartilhados.
- Foco visível dos controles.
- Ocultação de elementos com `[hidden]`.

A folha passou de 68.811 para 66.309 bytes (redução de 2.502 bytes). A contagem estática de famílias de seletores repetidos caiu de 15 para 8. As repetições restantes foram mantidas quando representam mudanças responsivas ou ajustes de propriedades específicas, como abas, cabeçalho de ações e campos de cor.

Foi ampliado `tests/editor-panels-tokens.test.mjs` para proteger a propriedade única dessas regras compartilhadas e permitir explicitamente a variante responsiva da grade. Não foram alterados templates, listeners, dados persistidos, lógica dos painéis ou hooks de interação.

## Validação desta rodada

A conferência estática confirmou:
- As sete famílias consolidadas têm uma definição-base; a grade mantém uma segunda definição responsiva.
- O arquivo CSS permanece com chaves balanceadas.
- Os seletores finais que definem as propriedades consolidadas continuam presentes.

A suíte Node completa ainda não foi executada nesta sessão. A mudança precisa passar por `node tests/run-all.mjs` e por inspeção no Foundry VTT 14.360 antes de ser considerada homologada.


## Próximas áreas da auditoria

A sétima rodada iniciou a consolidação dos menus compartilhados do Editor, sem alterar os layouts específicos dos sete painéis. A próxima fase deve auditar os temas do Foundry e o restante das superfícies do Editor no runtime real; depois, fichas de atores, registros e janelas. A Biblioteca permanece em observação: o layout efetivo está protegido pela folha final, e qualquer consolidação adicional depende de validação dos handlers e da estrutura DOM.

## Oitava rodada — auditoria de contraste dos temas

A verificação programática das paletas encontrou uma exceção: o tema cromático Amarelo apresentava contraste de aproximadamente 4,10:1 entre texto normal e fundo dos botões, abaixo do mínimo WCAG AA de 4,5:1. O tom dos botões e dos controles de recurso foi ajustado de `#88722f` para `#796427`, preservando a família dourada e elevando o contraste para aproximadamente 5,02:1.

Foi adicionado `tests/theme-button-contrast.test.mjs`. O contrato percorre todos os temas definidos em `THEME_TOKENS` e exige contraste mínimo de 4,5:1 entre o texto e os fundos de botões/controles de recurso. A checagem de contraste foi calculada estaticamente sobre os valores das paletas; a execução do novo teste e a inspeção visual no Foundry ainda precisam ocorrer no checkout/runtime completo.


## Oitava rodada — contraste dos estados de botão nos temas

A análise dos 12 temas encontrou uma diferença importante entre o contraste do botão em repouso e o contraste durante hover/seleção. A mistura anterior clareava o fundo com a própria cor do texto e com uma parcela alta do destaque; em algumas paletas, isso reduzia a leitura do texto para menos de 4,5:1.

Ajustei os tokens de estado:
- Hover agora mistura a cor do botão com a superfície escura do painel, mantendo o texto claro e melhorando a separação visual.
- O estado ativo mantém a cor principal e usa o destaque em uma proporção menor; a borda ativa continua carregando a indicação de seleção.
- O botão da paleta laranja foi escurecido discretamente para preservar contraste também no estado ativo.

Resultado da verificação estática com a fórmula sRGB usada pelos tokens:
- Menor contraste em repouso: **4,90:1**.
- Menor contraste em hover: **5,93:1**.
- Menor contraste no estado ativo: **4,56:1**.
- Nenhuma das 12 paletas ficou abaixo de 4,5:1 nesses três estados.

O teste existente `tests/theme-button-contrast.test.mjs` foi ampliado para cobrir os estados de hover e ativo, além dos fundos de botão e botão de recurso já verificados. Isso não substitui inspeção visual: a percepção do destaque, a cor de ícones e os estados de foco ainda precisam ser conferidos no Foundry.

## Nona rodada — foco de teclado nos campos

Os botões já tinham um indicador de foco visível, mas campos de texto, seletores e áreas de texto dependiam de um contorno mais discreto aplicado ao foco geral. Foi acrescentada uma regra específica para `:focus-visible` nesses controles, com anel de 2px, afastamento de 2px e cor semântica do tema (com fallback para o acento da interface).

A alteração é exclusivamente visual: não muda foco programático, ordem de tabulação, eventos, valores ou dimensões dos controles. O teste `design-system-visual-quality.test.mjs` agora protege a presença e as propriedades do anel de foco.

Validação estática do código e do contrato: concluída por inspeção da alteração. A execução de `node tests/run-all.mjs` e a verificação de navegação por teclado no Foundry continuam pendentes.

## Décima rodada — navegação flutuante das fichas

A inspeção do fluxo real da ficha mostrou que, no modo de edição, as barras laterais antigas são removidas e substituídas por uma navegação flutuante: ferramentas do editor à esquerda e páginas da ficha à direita. Portanto, a melhoria foi aplicada ao rail realmente renderizado, não aos seletores legados.

Os botões de página, adicionar página e abrir Biblioteca deixam de projetar sombras individuais, reduzindo o efeito de uma pilha de pequenos cartões. A página ativa mantém um contorno interno de destaque mais contido; os controles preservam hover, foco visível e transições de cor/fundo/borda. Nenhuma regra alcança o Canvas ou os componentes configurados pelo usuário.

Foi criado `tests/actor-sheet-visual-quality.test.mjs` para proteger a relação com a estrutura real, os estados acessíveis e o escopo visual. A inspeção estática confirmou que a ficha define nomes acessíveis para ferramentas e navegação de páginas, e usa `aria-pressed` para o estado dos painéis.

A execução da suíte completa e a validação visual em Foundry ainda são necessárias; esta rodada não altera o comportamento de abrir painéis, trocar páginas ou adicionar layouts.


## Décima primeira rodada — direção anti-AI-slop e menus do Editor

A revisão deixou de tratar “AI slop” como sinônimo de gradiente ou estética específica. O critério adotado é falta de intenção: padrões intercambiáveis que não decorrem da tarefa, do conteúdo, do estado ou da identidade do NEXUS.

Foi criado `docs/NEXUS_VISUAL_DIRECTION_NO_SLOP.md`, com:
- Direção visual própria para uma ferramenta de autoria do Foundry VTT.
- Catálogo de padrões a procurar e substituições orientadas por função.
- Critérios específicos para os sete menus do Editor.
- Dois prompts reutilizáveis para agentes: auditoria geral e revisão de menus.
- Referências externas de anti-patterns e diretrizes de navegação/toolbar.

Na implementação dos menus, a janela flutuante permanece como a única superfície elevada (a sombra externa é mantida por ser uma janela sobreposta). O cabeçalho agora compartilha a superfície da janela em vez de formar mais uma faixa-card. A área interna usa espaçamento mais intencional. O estado vazio do inspetor deixa de ser uma caixa tracejada com fundo e passa a ser orientação textual integrada ao fluxo do painel.

Foi adicionado `tests/editor-menu-no-slop.test.mjs` para proteger a superfície única, o empty state sem cartão decorativo e a cobertura da direção dos sete menus.

**Limites desta rodada:** a alteração foi aplicada à camada compartilhada e ao estado vazio do inspetor. Não representa ainda a revisão completa, menu por menu, dos controles e conteúdos internos. Essa revisão exige conferir cada estrutura real e seus estados no Foundry; não se deve declarar a interface livre de AI slop até essa etapa e a inspeção visual.


## Décima segunda rodada — correção de cascata dos menus

A revisão da cascata real encontrou um conflito importante que não era visível ao ler apenas o último bloco de CSS: duas regras antigas de `.nexus-inspector-empty`, incluindo uma declaração com `!important`, continuavam impondo borda tracejada, fundo e preenchimento ao estado vazio. Isso anulava a intenção da primeira intervenção anti-card.

As duas regras antigas foram removidas. O estado vazio agora é controlado pela regra plana específica, sem cartão residual. Também foram alinhados os raios dos campos e botões compartilhados ao token `--nexus-radius-control`, eliminando valores fixos divergentes no bloco comum.

O contrato `tests/editor-menu-no-slop.test.mjs` agora verifica que:
- Não existem regras antigas concorrentes para o estado vazio do inspetor.
- O estado vazio não recebe `!important` nem volta a ser cartão.
- Campos e botões usam o token de raio do sistema visual.
- O estado vazio da busca de camadas continua sendo texto de status, sem callout.

Verificações estáticas após a alteração: todas aprovadas, incluindo balanceamento de blocos CSS. A execução real dos testes Node e a inspeção do Foundry continuam pendentes nesta sessão.

A mesma revisão encontrou outro resíduo de aparência de cartão no contexto de Propriedades. A mensagem de orientação agora é texto integrado ao painel; quando um componente ou grupo está selecionado, um filete lateral discreto comunica o estado contextual sem criar uma caixa preenchida. O contrato visual cobre esse comportamento também.


## Décima terceira rodada — hierarquia de Aparência global

A revisão do painel encontrou uma hierarquia incompleta: o primeiro grupo de cinco cores não tinha título, “Tipografia” ocupava o mesmo nível do título principal e dois divisores horizontais repetiam a separação já comunicada pela estrutura.

O painel agora explicita três grupos — **Cores da ficha**, **Áreas da interface** e **Tipografia**. Os dois conjuntos de seletores de cor recebem nomes acessíveis de grupo. “Tipografia” passa ao nível de subtítulo, e a separação é feita por espaçamento e hierarquia tipográfica, sem linhas redundantes. Os subtítulos deixam de usar caixa alta e tracking artificial, aproximando a apresentação de uma ferramenta de trabalho e melhorando a leitura.

A mudança preserva os dez elementos `nexus-color-picker`, todos os atributos `data-layout-setting` e `data-global-typography`, os listeners e as chaves persistidas. O contrato `editor-global-appearance-panel-contract.test.mjs` foi ampliado para proteger a estrutura semântica e a hierarquia.

Validação realizada nesta rodada: comparação estática dos trechos alterados e revisão dos contratos. A execução do Node e a inspeção visual no Foundry ainda não foram realizadas nesta sessão.


## Décima quarta rodada — tipografia do fluxo de Comportamento

O editor de comportamentos já separa gatilhos, regras e ações por função; a revisão confirmou que cartões de ações são justificáveis porque cada ação é uma etapa independente e reordenável. O ruído estava nos títulos de grupo: caixa alta e tracking artificial eram aplicados mesmo a rótulos curtos (“Iniciar”, “Regras adicionais”, “Executar”). A numeração das ações também usava zero à esquerda sem carregar significado adicional.

Os títulos agora usam capitalização natural, peso e contraste de subtítulo, alinhados aos tokens tipográficos do NEXUS. As ações são numeradas de forma simples (“Etapa 1”, “Etapa 2”), mantendo a leitura sequencial sem ornamentação. Nenhuma estrutura de fluxo, atributo de dados, handler, ordem, configuração ou persistência foi alterada.

O contrato `editor-behavior-panel-contract.test.mjs` protege a hierarquia tipográfica e a numeração natural. Validação estática por inspeção dos trechos e preservação dos hooks; execução Node e inspeção no Foundry continuam pendentes.


## Décima quinta rodada — legibilidade da Estrutura de dados

A auditoria da área de dados mostrou que os formulários principais já estavam sem cartões aninhados; os cartões de edição são apenas uma moldura estrutural transparente para um único registro selecionado. O problema remanescente era a legibilidade de metadados técnicos e ações: o rótulo da origem estava em 9px, o caminho original em 10px, e os identificadores e botões de ação também ficavam em 10px.

Os metadados mais importantes foram elevados para 11px (rótulo de origem para 10px), com altura de linha adequada para caminhos longos. A área de ações ganhou alvos ligeiramente maiores e texto de 11px. O status de busca e a ajuda de fórmulas também passam a 11px. A alteração não mexe em nomes de campos, tipos, dados, eventos, regras de cálculo ou persistência.

O contrato `editor-data-panel-contract.test.mjs` agora protege esses limites mínimos de leitura e o tamanho dos controles. Validação estática da cascata e dos seletores; execução Node e inspeção visual em Foundry continuam pendentes.


## Décima sexta rodada — estado vazio de Organização/Camadas

A inspeção da cascata revelou que o estado vazio da busca de camadas ainda tinha uma regra antiga que o desenhava como caixa tracejada centralizada. Uma regra posterior já o achatava visualmente, mas manter ambas deixava a intenção ambígua e tornava a interface dependente da ordem da cascata.

A regra antiga foi removida em vez de continuar sendo neutralizada por override. O estado vazio permanece como texto de status integrado à árvore, alinhado à esquerda e sem borda/fundo. O status da busca também sobe de 10px para 11px para manter a leitura em painéis estreitos.

Os contratos `editor-menu-no-slop.test.mjs` e `layers-panel-tree-contract.test.mjs` agora impedem o retorno da caixa tracejada. A árvore, o recuo hierárquico, a seleção e os controles de visibilidade/bloqueio não foram alterados. Validação estática; execução Node e inspeção visual no Foundry continuam pendentes.


## Décima sétima rodada — hierarquia de Propriedades

A revisão do inspetor identificou um padrão visual herdado: subtítulos como “Valores do indicador”, “Organização interna” e “Identificação” eram exibidos em caixa alta, com tracking artificial e tamanho de metadado. Os títulos de seções (“Cartão”, “Componente”, “Indicador” e “Grupo”) também ficavam em 11px, com contraste insuficiente para sua função hierárquica.

Ajustei apenas a tipografia desses títulos no escopo do inspetor: títulos de seção passam a usar o token de corpo (12px), peso 650 e capitalização natural; subtítulos também usam 12px, peso 600 e sem tracking/caixa alta. As linhas divisórias continuam marcando as seções principais; não foram adicionados cartões, fundos ou sombras.

A alteração não muda o DOM, as três abas, os campos condicionais, as ações de restauração, os valores, a seleção, os eventos nem a persistência. O contrato `editor-properties-panel-contract.test.mjs` agora protege essa hierarquia e impede o retorno de microtítulos em caixa alta.

Validação estática da folha e do contrato: realizada. Execução da suíte Node e inspeção visual/funcional no Foundry ainda pendentes.


## Décima oitava rodada — tipografia dos menus da Biblioteca

A revisão da Biblioteca encontrou microtipografia em dois pontos de navegação/ação: o título “Backup e restauração” estava em 10px, caixa alta e tracking artificial; os comandos dos menus “Novo” e “Mais ações” estavam em 11px. O caminho de destino no resumo de operações também estava em 10px.

O título do grupo agora usa 12px, peso 650 e capitalização natural; os comandos dos dois menus sobem para 12px; o caminho do resumo de operação passa para 11px, com altura de linha mais confortável. Os menus continuam sendo superfícies flutuantes próprias, pois precisam se sobrepor ao Explorer; não foram removidos fundos, bordas, posicionamento, limites de altura ou sombras necessárias à sobreposição.

A alteração é restrita à apresentação tipográfica. Não altera comandos, listeners, atalhos, seleção, filtros, operações, navegação, redimensionadores ou persistência. O contrato `library-final-cascade-layout.test.mjs` protege os novos tamanhos e a ausência de caixa alta/tracking artificial.

Validação estática da cascata final e do contrato: realizada. Execução Node e inspeção no Foundry continuam pendentes.


## Décima nona rodada — reconstrução do editor de Comportamento

A auditoria encontrou duas camadas concorrentes para o mesmo editor: um bloco antigo no Design System e uma composição mais recente nos painéis flutuantes. A diferença de especificidade fazia regras antigas continuarem impondo superfícies e cartões, mesmo com a reconstrução mais recente presente. O estado inicial também herdava um empty state genérico tracejado.

Correções estruturais:
- Removido do Design System o bloco duplicado de estilos do construtor de fluxos; os painéis flutuantes passam a ser a única camada visual proprietária desse editor.
- Retirado o estado inicial de Comportamento do seletor genérico de empty states tracejados.
- Fluxos agora formam uma lista contínua separada por divisores, em vez de cartões independentes.
- Estados de integridade deixaram de usar badges em formato de pílula; continuam textuais e semanticamente diferenciados.
- Condições passaram a ser linhas de formulário separadas por divisores, sem caixa e fundo próprios.
- A sequência de ações foi transformada em uma trilha vertical de etapas, com marcador lateral discreto; cada ação deixa de ser um cartão aninhado.
- Avisos de configuração mantêm o marcador de atenção, mas sem fundo decorativo.
- Estado sem comportamentos permanece como orientação e ação direta, sem moldura tracejada.

Preservados: renderizador, atributos data-*, listeners, estado de expansão, busca, seleção do componente, biblioteca de comportamentos, gatilhos, condições, sequência, ações, atalhos, conflitos, prévias de mídia e configurações avançadas. O contrato do editor foi ampliado para proteger tanto a camada única quanto a nova hierarquia.

Validação desta rodada: inspeção estática de seletores e contratos; testes Node e inspeção visual no Foundry ainda precisam ser executados.


## Vigésima rodada — revisão completa da hierarquia da Biblioteca

A auditoria cruzada do template, renderizadores e folhas de estilo identificou três problemas de produto:

1. A navegação lateral usava tipografia de 11px e os títulos de grupos de pastas usavam 9px, caixa alta e tracking, deixando a navegação com aparência de metadado em vez de estrutura principal.
2. Os nomes dos recursos na grade estavam em 10–11px e os metadados em 9px. Isso enfraquecia a distinção entre o objeto selecionável e sua informação auxiliar. O Inspector também mantinha resquícios de tipografia compacta.
3. A camada final, carregada depois da folha universal, fixava o commandbar em uma única linha e ocultava a navegação da Biblioteca abaixo de 760px. As regras responsivas anteriores da folha universal não podiam prevalecer por causa da ordem de carregamento. Isso tornava smart views, pastas pessoais e conjuntos inacessíveis em janelas estreitas.

Implementação:
- A navegação de smart views e pastas passou a usar tamanho de corpo (12px), altura mínima de 30px e seleção por marcador lateral, sem caixa completa ao redor de cada item.
- Cabeçalhos de grupos de pastas passaram a 11px, capitalização natural e sem tracking artificial.
- Nomes de recursos na grade/lista foram unificados em 12px; metadados e tipos em 11px. A tipografia de miniaturas que representa conteúdo interno de temas e fontes permanece compacta por ser parte da própria prévia, não da interface de navegação.
- O Inspector ganhou hierarquia de leitura coerente: título da prévia em 12px, resumo e fatos em 11px; o estado sem seleção permanece texto integrado, sem cartão.
- O navegador de operações (Salvar/Escolher destino) também deixa de usar microtítulos em caixa alta; seus campos e rótulos ficam legíveis.
- A barra de comandos agora quebra linha em janelas estreitas e a busca ocupa uma linha própria, evitando compressão e overflow.
- A navegação de smart views, pastas e conjuntos permanece visível em telas estreitas como trilho horizontal rolável. A área principal e o Inspector se empilham abaixo, com divisor de redimensionamento horizontal preservado.
- Os testes de layout foram reescritos para validar a folha que realmente vence a cascata (nexus-library-final-overrides.css), em vez de depender de uma geração anterior do layout universal.

Preservados: template e atributos data-*, renderizadores de catálogo/árvore/prévia, listeners, seleção múltipla, favoritos, recentes, filtros, busca avançada, ordenação, grade/lista, menus, atalhos, operações de transferência, persistência de larguras e redimensionadores. Nenhuma estrutura de dados ou provider foi alterado.

Validação estática: seletores, ordem do manifesto, estrutura do template, regras responsivas e contratos foram revisados. Execução dos testes Node e inspeção visual no Foundry ainda pendentes. A tipografia reduzida em previews de tema/fonte foi mantida intencionalmente por fazer parte da miniatura em escala.


## Vigésima primeira rodada — componentes das fichas de atores

A revisão cruzada do template, do modelo canônico de perícias, dos listeners e da cascata revelou problemas que não eram apenas cosméticos:

1. A tabela de perícias tinha regras conflitantes: o CSS final atribuía quatro colunas a uma linha que possui três filhos diretos (botão de rolagem, modificador e campo de proficiência). Isso podia criar trilhas implícitas e distribuição irregular do espaço.
2. A tabela permanecia em três colunas mesmo quando o componente era estreito. A regra responsiva anterior dependia da largura da viewport, não da largura real do componente Canvas; uma ficha aberta em janela estreita ou com um cartão menor podia continuar comprimindo os nomes.
3. Os controles de proficiência tinham apenas 19px de altura e os nomes/valores eram reduzidos a 9px em uma camada posterior da cascata.
4. Rótulos de seção e descrições de áreas de ação ainda usavam caixa alta, tracking e texto de 9px, reduzindo a distinção entre conteúdo e decoração.

Implementação:
- Criada a folha final e escopada `styles/nexus-actor-sheet-quality.css`, carregada por último no manifesto. A camada atua sobre componentes específicos da ficha e não altera a geometria, a posição ou os estilos autorais dos demais elementos do Canvas.
- A tabela de perícias agora distribui corretamente seus três filhos diretos. Botões de rolagem, modificadores e controles de proficiência têm trilhas previsíveis, alinhamento tabular e tipografia de 11px.
- Os campos de proficiência passam a ter 24px de altura, com estados de foco visíveis e realce discreto da linha em foco.
- A tabela usa container queries: três colunas em cartões largos, duas em cartões intermediários e uma coluna em cartões estreitos. Os pontos de quebra consideram a largura do próprio componente, não a largura da janela.
- Cabeçalhos de perícia, rótulos de seção e áreas de ação deixam de depender de caixa alta e tracking artificial; rótulos auxiliares passam a 10px e títulos de seção a 13px, usando tokens de tema.
- Indicadores de recurso passam a respeitar as cores configuradas para trilha e preenchimento, além dos tokens de texto do tema; valores numéricos usam alinhamento tabular e os rótulos mantêm leitura consistente.

Preservados: as 18 perícias canônicas, ordem dos registros, rolagens, botões de proficiência, níveis numéricos, atributos `data-*`, listeners, valores calculados, persistência, conteúdo e dimensões definidas pelo usuário. Não houve alteração no modelo de dados nem no renderizador.

O novo contrato `actor-sheet-component-visual-contract.test.mjs` verifica a ordem real da folha no manifesto, os três layouts por largura do componente, a correspondência entre colunas e filhos, os tamanhos tipográficos, os estados de foco e os hooks de interação existentes.

Validação desta rodada: revisão estática do template, modelo, listeners, CSS e manifesto. O teste Node foi criado, mas não executado neste ambiente; inspeção visual e funcional no Foundry continua pendente.

## Vigésima segunda rodada — fidelidade das prévias de componentes da Biblioteca

A revisão cruzou o modelo de recurso, as configurações salvas dos componentes, a renderização do Inspector e a miniatura da grade. Foram encontrados três pontos concretos:

1. A prévia de medidores apresentava sempre o texto literal “32 / 40”, mesmo quando o modelo salvo definia outros valores de demonstração. O preenchimento era calculado com os valores configurados, portanto texto e barra podiam discordar.
2. A lista de tipos reconhecidos como indicadores era incompleta: variantes PV/PM/PE em barra ou anel e alguns tipos canônicos acabavam em uma prévia genérica, sem representar a função do componente.
3. A miniatura compacta da grade também mostrava valores numéricos de demonstração como se fossem dados do componente, embora o catálogo nem sempre carregue as configurações completas.

Implementação:
- Criada uma normalização única e defensiva para valores de prévia: rejeita números inválidos, impede máximo zero/negativo e limita visualmente o preenchimento ao intervalo de 0–100%, sem modificar os dados salvos.
- O Inspector agora mostra os valores configurados quando existem. Quando a definição não contém valores de demonstração, identifica o conteúdo como “Prévia”, em vez de inventar um par numérico com aparência de dado real.
- Unificadas as variantes clássicas, medidores, barras e anéis de PV/PM/PE no mesmo caminho de renderização. Anéis agora recebem representação circular; barras mantêm trilha e preenchimento.
- Ampliada a cobertura visual dos componentes de ficha para atributos/indicadores derivados, identidade, seções, perícias, proficiências e espaços de ação, evitando que todos caiam no mesmo bloco genérico.
- A nova camada de estilos da prévia usa tokens do tema, hierarquia tipográfica e uma única superfície de demonstração; não transforma cada parte da prévia em um cartão independente.
- Adicionados contratos de regressão para valores configurados, valores inválidos, saturação do preenchimento, variantes canônicas e estilos/ordem do manifesto.

Preservados: definições e versões de componentes, dados persistidos, dimensões, bindings, renderização efetiva da ficha, controles, listeners, ações de inserção e fluxo de importação. As alterações limitam-se à representação das prévias na Biblioteca e aos seus contratos visuais.

A comparação direta com `_componentContext()` e com os controles do Inspector revelou ainda divergências de configuração que foram corrigidas nesta mesma rodada: `customLabel` agora prevalece na prévia como na ficha; `resourceLabel` alimenta o rótulo de `resource-meter`; `sheet-resource` usa `sheetContent1`, `sheetContent2`, `sheetColor`, `sheetTrackColor` e `sheetOrientation`, com cores validadas e orientação vertical/horizontal; a posição do rótulo do cartão também é representada. Foi removido um texto residual de anotação que aparecia literalmente no template do editor. Os atributos `data-component-setting` e os controles existentes foram preservados.

Validação desta rodada: revisão estática dos caminhos de modelo/renderização, dos tipos canônicos, da camada CSS e do manifesto; verificações de consistência dos contratos adicionados. A suíte Node ainda não foi executada e não houve inspeção visual no Foundry. A prévia é uma representação de configuração, não uma simulação interativa nem uma garantia pixel a pixel do resultado final da ficha.

A última conferência dos padrões internos do renderizador também alinhou os valores de demonstração padrão (32/40), os ícones e as cores de referência de PV/PM/PE, os fallbacks para campos vazios e a orientação vertical do indicador. A grade compacta evita apresentar valores numéricos fictícios quando o catálogo não fornece uma configuração resolvida.

## Vigésima terceira rodada — remoção de superfícies duplicadas nas prévias

A revisão da cascata efetiva identificou uma repetição de superfície em dois pontos: a prévia de componente tinha uma moldura externa e outra superfície interna; o Inspector também envolvia a prévia de recurso em uma caixa completa, embora já estivesse dentro do painel de detalhes. Isso criava o efeito de cartão dentro de cartão sem representar níveis de interação distintos.

Implementação:
- A moldura externa da prévia de componente foi neutralizada. A superfície interna permanece como representação visual única do componente configurado.
- A prévia de recurso no Inspector passou a ser conteúdo integrado ao painel, sem borda, fundo ou sombra próprios. A separação entre conteúdo e fatos usa um divisor semântico.
- Swatches, mídia e metadados foram ajustados para usar tokens do tema e dimensões mais legíveis.
- Rótulos e valores das propriedades da prévia passam a 11px, com grade responsiva e quebra de conteúdo longo.
- Prévia genérica de recurso mantém distinção entre nome e tipo sem acrescentar molduras decorativas.

Preservados: modelos de prévia, dados e configurações de componentes, mídias e controles do Inspector, tipos de recurso, seleção, importação e aplicação à ficha. Nenhuma definição persistida foi migrada ou reescrita.

Validação: contrato estático dedicado para a camada final, ordem de carregamento, remoção das superfícies externas, hierarquia tipográfica e adaptação do bloco de propriedades. A execução da suíte Node e a inspeção no Foundry permanecem pendentes.
