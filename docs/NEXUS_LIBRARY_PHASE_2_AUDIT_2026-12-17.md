# Fase 2 — inventário técnico da Biblioteca

Data: 17/12/2026  
Branch: `ui/visual-quality-audit-2026-12-17`  
Base: `main`  
Escopo desta rodada: inventário estático da estrutura, apresentação e interação da Biblioteca antes de qualquer alteração visual.

## Objetivo

Mapear os componentes reais da Biblioteca, seus contratos de interação e os pontos em que a implementação atual depende de regras históricas ou de compensações na cascata. Esta etapa não altera a interface. As correções serão executadas somente depois de cruzar DOM, CSS, handlers, persistência e testes.

## 1. Estado confirmado da branch

- A branch existe e está 273 commits à frente de `main`, sem commits atrás.
- `main` não foi modificada.
- O manifesto carrega, nesta ordem, a folha-base, a camada universal da Biblioteca, o Design System, os painéis flutuantes, os overrides finais da Biblioteca e a camada de qualidade da ficha.
- A versão declarada no manifesto é 1.0.0.259.
- O contrato de layout da Biblioteca exige a camada final depois das folhas históricas e antes da camada da ficha.

## 2. Inventário funcional visível no template

Arquivo: `templates/library/library.hbs`

| Área | Elementos e responsabilidades | Contratos a preservar |
|---|---|---|
| Abas | Alternância entre áreas abertas da Biblioteca | Tablist, estado ativo e navegação por teclado |
| Navegação de histórico | Voltar, avançar, subir e breadcrumbs | Estado disabled, caminho atual e histórico |
| Barra de comandos | Criar, pesquisar, recortar, copiar, colar, renomear, excluir e atualizar | Atalhos, seleção, estados disabled e rótulos acessíveis |
| Ordenação e visualização | Ordenação por nome/categoria/tipo/origem/tamanho/data/etiqueta; grade ou lista | Preferências, aria-pressed e estado sincronizado |
| Filtros | Origem, compêndios e tamanho dos itens | Permissões dos compêndios e filtros persistentes |
| Navegação de conteúdo | Biblioteca, favoritos, recentes, pastas e conjuntos | Identidade dos recursos, hierarquia e seleção |
| Catálogo | Cabeçalho de lista, filtros por coluna e itens | Ordenação, filtragem, paginação e seleção |
| Inspector | Detalhes e prévias do recurso selecionado | Contexto, mídia segura, rolagem e seleção |
| Redimensionamento | Navegação e Inspector | Ponteiro, teclado, limites, aria-valuenow e tokens CSS |
| Rodapé de operação | Destino, nome, cancelar e confirmar | Visibilidade, confirmação e cancelamento |

O template também expõe menus de criação, ações, filtros de coluna e menu contextual. Esses elementos não devem ser redesenhados sem conferir os handlers que os controlam.

## 3. Achados técnicos confirmados

### 3.1 Geometria duplicada em duas folhas

`styles/nexus-universal-library.css` ainda declara uma geração anterior da geometria:
- shell em duas colunas;
- corpo com `display: contents`;
- navegação e painel de seção posicionados nessa estrutura;
- workspace com catálogo e Inspector sem coluna explícita para o redimensionador;
- breakpoint de 720px com navegação horizontal.

`styles/nexus-library-final-overrides.css`, carregada depois, define a geometria efetiva atual:
- shell em seis faixas;
- corpo em três colunas: navegação, redimensionador e conteúdo;
- workspace em três colunas: catálogo, redimensionador e Inspector;
- rodapé de operação como filho direto do shell;
- em viewport estreita, navegação oculta e Inspector convertido em painel inferior com redimensionador horizontal.

As duas folhas ainda declaram os mesmos seletores estruturais. Uma análise estática por seletor e contexto de media query encontrou 825 blocos na camada universal, 119 na camada final e 109 pares com seletor/contexto coincidentes; nesses pares há 380 declarações de propriedades repetidas. Parte das declarações antigas é neutralizada pela camada final e por `!important`. Isso é dívida de cascata, mas não autoriza remoção automática: antes é necessário identificar quais regras universais ainda atendem ao modo sem Design System, a superfícies de prévia e a componentes auxiliares.

### 3.2 Redimensionadores têm contrato funcional real

Arquivo: `scripts/library/library-application.js`

A implementação:
- mantém larguras separadas para navegação e Inspector;
- limita navegação a 180–360px e Inspector a 200–460px;
- atualiza os tokens `--nexus-library-navigation-width`, `--nexus-library-sidebar-width` e `--nexus-library-inspector-width`;
- oferece redimensionamento por ponteiro com captura e encerramento em pointerup, pointercancel e lostpointercapture;
- oferece ajuste por setas do teclado, com passo maior usando Shift;
- mantém aria-valuemin, aria-valuemax e aria-valuenow.

Qualquer mudança na estrutura de grid, nos breakpoints ou nos elementos separadores precisa preservar esses contratos e a direção correta de movimento do Inspector.

### 3.3 O Explorer separa catálogo de persistência

Arquivo: `scripts/library/catalog-explorer.js`

O módulo declara que é responsável por apresentação e seleção do catálogo, recebendo registry e callbacks do chamador. A implementação contém contratos para:
- identidade de recursos com escopo de provider;
- referências legadas e referências do Foundry;
- páginas imutáveis dos providers e cópia local para filtragem;
- acesso a compêndios conforme permissões do Foundry;
- ordenação de recentes e retenção de seleção visível;
- paginação de smart views;
- prévias seguras de mídia e recursos.

A revisão visual não deve deslocar essas responsabilidades para CSS ou para o template.

## 4. Problemas e riscos priorizados

| Prioridade | Achado | Evidência | Tratamento proposto |
|---|---|---|---|
| P0 | Duas gerações de layout disputam os mesmos seletores | Regras estruturais em universal e final overrides | Consolidar por proprietário, mantendo uma única definição efetiva por modo e breakpoint |
| P0 | Uso amplo de `!important` na geometria final | A camada final precisa neutralizar a geometria antiga | Reduzir a necessidade de prioridade após remover a origem do conflito, sem enfraquecer contratos |
| P1 | Breakpoints antigos e atuais descrevem comportamentos diferentes | 720px na camada universal e 760px na camada final | Definir matriz de largura e validar transições, sem escolher breakpoint por conveniência |
| P1 | A barra de comandos concentra muitas ações | Busca, edição, ordenação, visualização, filtros e backup no mesmo toolbar | Rever agrupamento e prioridade por frequência/tarefa; não remover capacidades |
| P1 | Navegação, catálogo e Inspector precisam de hierarquia inequívoca | Três áreas independentes com redimensionadores | Rever proporções, títulos, estados vazios, seleção e comportamento em largura reduzida |
| P1 | Menu de criação e menu de ações têm muitos destinos | Sete opções de criação e seis ações de backup/integridade | Agrupar semanticamente, conferir descoberta e foco, preservar comandos |
| P2 | Metadados e prévias precisam de matriz de legibilidade | Há prévias de tipos distintos no Explorer | Testar imagem, áudio, vídeo, fonte, tema, componente, layout e conteúdo indisponível |
| P2 | Contratos automatizados não comprovam a experiência renderizada | Testes estáticos cobrem estrutura e propriedades | Complementar com execução real no Foundry 14.360 |

## 5. Matriz de inspeção visual e funcional obrigatória

A Biblioteca deverá ser conferida nas seguintes combinações:

- Desktop amplo: navegação, catálogo e Inspector lado a lado; testar ambos os redimensionadores.
- Desktop intermediário: conferir truncamento, rolagem, barra de comandos e limites mínimos.
- Janela estreita: conferir transição para Inspector inferior, acesso à navegação e ausência de conteúdo inacessível.
- Catálogo em grade e em lista.
- Sem seleção, seleção única e seleção múltipla.
- Busca vazia, busca com resultados, busca sem resultados e filtros combinados.
- Pastas vazias, pastas aninhadas, favoritos, recentes e conjuntos.
- Inspector com recurso de cada família e sem recurso selecionado.
- Menu de criação, menu de ações, filtros de coluna e menu contextual.
- Operações com confirmação, cancelamento, erro e sucesso.
- Foco por teclado, Escape, leitores de tela e estados disabled.
- Temas disponíveis do Foundry e tema próprio do NEXUS.

## 6. Sequência segura de implementação

1. Mapear todas as regras da Biblioteca por componente, seletor, folha, breakpoint e estado.
2. Cruzar cada regra com o DOM do template e com a lógica que injeta conteúdo dinâmico.
3. Identificar regras realmente inertes, regras de fallback e regras que ainda atendem a modos distintos.
4. Consolidar primeiro a geometria estrutural e os redimensionadores; não misturar essa mudança com redesenho de cartões ou tipografia.
5. Reorganizar a barra de comandos e os menus por prioridade de tarefa, preservando cada ação e seus atributos.
6. Revisar navegação, catálogo e Inspector separadamente, com estados vazios, carregamento, erro e seleção.
7. Adicionar ou atualizar contratos automatizados por comportamento visual relevante.
8. Executar `node tests/run-all.mjs`, validação do pacote e CI.
9. Fazer homologação visual e funcional no Foundry VTT 14.360 antes de declarar a fase concluída.

## 7. Limites desta rodada

Esta é uma auditoria estática de arquivos e contratos. Não houve alteração de CSS, templates, JavaScript, persistência, versão ou manifesto. A inspeção real no Foundry ainda não foi realizada; portanto, nenhum resultado visual foi declarado como homologado.

## Critério de conclusão da Fase 2

A Biblioteca só será considerada modernizada quando a cascata tiver propriedade clara, os componentes refletirem suas tarefas, todos os estados e breakpoints estiverem cobertos, os contratos funcionais permanecerem íntegros, a suíte e o pacote forem aprovados e a interface for validada no Foundry real.


## 8. Alinhamento de propriedade dos contratos

A auditoria encontrou contratos automatizados que protegiam a camada errada:
- `library-cascade-and-menu-contract.test.mjs` procurava o bloco marcado como autoridade 1.0.0.259 dentro da folha universal.
- `library-layout-regression.test.mjs` também exigia esse marcador na folha universal.
- `library-ui-contract.test.mjs` verificava o layout lateral do Inspector e o breakpoint de 720px na camada universal, embora a geometria efetiva e o breakpoint vigente estejam em `nexus-library-final-overrides.css`.

Correções aplicadas:
- O marcador de autoridade foi transferido para o início de `nexus-library-final-overrides.css`.
- O bloco histórico da folha universal foi explicitamente identificado como geração legada, sem alterar suas declarações nesta etapa.
- Os três contratos foram alinhados à camada final, que corresponde à ordem efetiva do manifesto e ao layout do template atual.
- As verificações continuam protegendo o shell, as três colunas em desktop, o Inspector responsivo, menus e estados de foco.

Essa correção remove uma contradição entre documentação, propriedade declarada e testes. Ela não remove ainda os blocos históricos da folha universal: essa consolidação fica para a próxima rodada, depois da matriz de dependências e da validação dos seletores auxiliares.


## 9. Inventário dos módulos auxiliares

A leitura dos módulos confirmou fronteiras funcionais que precisam permanecer separadas durante a modernização:

- `library-navigation-controller.js`: histórico, localização atual, breadcrumbs e botões voltar/avançar/subir. Os breadcrumbs são construídos com nós de texto, mantêm o último destino desabilitado e não inserem markup recebido de recursos.
- `explorer-tree-renderer.js`: árvore semântica com `role=tree`/`treeitem`, níveis, seleção, expansão, foco móvel e comandos de teclado (setas, Home, End, Enter e Espaço). A renderização preserva posição de rolagem e tenta restaurar o foco após atualizar o DOM.
- `library-tab-manager.js`: adaptador da Biblioteca sobre o Workspace Core. Identidade das abas, estado isolado, histórico, agrupamento e janelas continuam fora da camada visual.
- `preview-renderer.js`: escala somente nós DOM inertes produzidos pelo NEXUS; markup importado não é executado.
- `theme-inspector.js`: modelos de prévia de tema e confirmação de aplicação no escopo permitido.
- `logic-editors.js`: editores especializados de lógica, com validação, erros inline, `aria-invalid`, relações `aria-describedby`, regiões de anúncio e estados vazios próprios.
- `library-preferences.js`: normalização/versionamento de preferências, pastas, favoritos, recentes, atalhos, conjuntos e aparência; a UI não deve duplicar regras de integridade.
- `library-resource-registry.js`: registro de providers, resolução, operações e agregação de erros por origem.

### Consequência para o redesenho

Esses módulos não precisam ser reescritos para corrigir a hierarquia visual da Biblioteca. O trabalho deve concentrar-se em templates, folhas proprietárias e adaptadores de apresentação, preservando as interfaces públicas e os contratos de estado. Os editores lógicos devem ser tratados como uma superfície especializada própria, não como mais uma grade de formulários genéricos do catálogo.

## 10. Estado da validação após alinhar os contratos

A execução GitHub Actions **Validate NEXUS #6692** concluiu com sucesso após alinhar os contratos à camada final:

- Sintaxe JavaScript: 121/121.
- Arquivos de teste: 147/147.
- Validação do pacote: aprovada.
- Workflow: concluído com sucesso.

A execução anterior #6690 registrou 145/147, revelando duas expectativas antigas de CSS. As correções subsequentes alinharam os testes às medidas efetivas (navegação mínima de 190px, Inspector com fallback de 200px) e aos seletores reais dos menus. Nenhum layout foi redesenhado nesta rodada.

## 11. Próxima rodada técnica

A próxima implementação deve começar pela consolidação estrutural da cascata, agora que os testes apontam para a camada proprietária. O trabalho precisa:
1. Inventariar regras de geometria por seletor e contexto responsivo, sem confundir repetição de seletor com redundância.
2. Comparar declarações efetivas com os três breakpoints usados atualmente e os tokens de largura definidos em JavaScript.
3. Retirar apenas declarações comprovadamente substituídas, preservando estilos de conteúdo, prévias, estados e fallback.
4. Criar um contrato que detecte regressões de propriedade sem proibir regras responsivas legítimas.
5. Só então reorganizar barra de comandos, menus, árvore, catálogo e Inspector em mudanças separadas.


## 12. Correção de direção e início efetivo da Fase 2B

A primeira tentativa de alteração visual inspirada em referência externa foi revertida. O NEXUS deve preservar o tema nativo do Foundry VTT, usando os tokens e padrões existentes. Não deve introduzir uma paleta ou linguagem visual paralela.

A Fase 2B passa a priorizar remoção de IA slop, redução de complexidade e coerência funcional, sem redesenho cosmético desnecessário.

### Primeira limpeza estrutural

Na camada final da Biblioteca foram removidos dois blocos responsivos antigos que eram integralmente superados por blocos posteriores:
- O primeiro breakpoint de 900px repetia a quebra da barra de comandos e posicionava a busca com `order: 20`, enquanto a regra posterior estabelecia `order: 50`.
- O primeiro breakpoint de 760px ocultava completamente as abas de navegação e o redimensionador lateral. A regra posterior já implementava uma faixa horizontal com smart views, pastas e conjuntos, portanto a regra antiga contradizia o comportamento responsivo pretendido.

A remoção foi limitada a esses blocos comprovadamente substituídos. Não foram apagadas regras de cartões, prévias, estados ou componentes sem análise de dependências.

Foi acrescentado um contrato para proteger a navegação horizontal em telas estreitas e impedir a reintrodução do breakpoint duplicado de 900px.

### Estado

- A camada estética não nativa foi revertida.
- A limpeza dos blocos responsivos foi aplicada.
- O contrato correspondente foi atualizado.
- A CI iniciada após a limpeza ainda precisa concluir para confirmar o HEAD atualizado.
- A inspeção visual real no Foundry permanece pendente.

### Próximas etapas

1. Consolidar os seletores duplicados por componente, estado e breakpoint, removendo somente regras comprovadamente mortas ou substituídas.
2. Auditar a barra de comandos e retirar ações duplicadas ou sem contexto, preservando as capacidades úteis.
3. Revisar árvore, catálogo e Inspector para remover elementos decorativos e estruturas redundantes, mantendo semântica e operações.
4. Revisar os editores especializados por fluxo e necessidade real, sem transformá-los em formulários genéricos.
5. Validar navegação por teclado, leitores de tela, foco e estados vazios/erro/carregamento.
6. Executar a suíte completa e homologar no Foundry com o tema padrão.

### Histórico de validação da limpeza responsiva

A execução **Validate NEXUS #6701** rodou sobre o commit anterior às últimas correções de contrato e terminou em 145/147. As duas falhas eram expectativas antigas dos testes: uma exigia o grid responsivo anterior e outra selecionava o segundo breakpoint de 760px, que deixou de ser o proprietário da navegação depois da remoção do bloco obsoleto. Os contratos foram ajustados para apontar ao breakpoint ativo e à faixa horizontal de smart views. O HEAD posterior ainda precisa de uma execução limpa; a falha #6701 não deve ser apresentada como aprovação.

A execução **Validate NEXUS #6709** também identificou três contratos que ainda dependiam dos blocos de override antigos: o seletor responsivo estava com escapes incorretos, o contrato de tipografia procurava uma declaração que foi corretamente consolidada na regra original, e o contrato de prévia procurava a regra no bloco de overrides removido. Esses contratos foram corrigidos para verificar a regra proprietária consolidada. O commit mais recente ainda não possui execução CI confirmada; não declarar a limpeza aprovada até validar o HEAD atual.

## 13. Semântica de teclado da barra de comandos

A inspeção do template e dos handlers confirmou que os controles da barra mantêm a navegação nativa por Tab e não implementam o padrão composto de uma ARIA toolbar (foco móvel e navegação por setas entre os comandos).

Correção aplicada:
- O contêiner deixou de declarar `role="toolbar"` e passou a usar `role="group"`, mantendo o nome acessível “Comandos da Biblioteca”.
- Os controles continuam individualmente alcançáveis por Tab, sem interceptar setas que pertencem à busca, ao seletor de ordenação ou a outros controles.
- Um contrato automatizado impede que o papel de toolbar seja reintroduzido sem que o comportamento de teclado correspondente seja implementado.

A alteração corrige a semântica para corresponder ao comportamento real; não altera aparência, comandos, estado, persistência ou atalhos. A validação CI do novo HEAD ainda está em andamento.

## 14. Remoção do filtro de etiqueta órfão

A auditoria cruzada do template, do estado da aplicação e do Explorer encontrou uma inconsistência: a interface não oferece filtro dedicado de etiqueta (contrato já estabelecido: etiquetas são pesquisadas pela busca global), mas a aplicação ainda carregava `tag` de sessões antigas e o enviava aos providers como filtro separado. Isso podia manter uma restrição invisível e sem controle para removê-la.

Correção aplicada:
- Removido o campo legado `tag` da normalização e do estado inicial da visualização.
- Removidos o lookup, a sincronização e o handler de um controle `data-library-tag` que não existe no template.
- Removido o estado `currentTag`, os argumentos `tags` derivados dele nas consultas ao registry e a tentativa de preencher um datalist inexistente.
- Mantida a busca por etiquetas pela sintaxe avançada da busca global; a ordenação por etiqueta também permanece disponível.

Os contratos agora protegem a ausência de estado de filtro invisível e impedem a reintrodução do segundo caminho de filtragem. Não houve alteração nas preferências de recursos, metadados de etiquetas ou ordenação.

## 15. Foco consistente na árvore de pastas

A revisão da navegação por teclado identificou que a árvore implementava foco móvel no elemento `treeitem`, mas a restauração após uma atualização do DOM podia devolver o foco a um botão interno de pasta ou de expansão. Isso criava dois modelos de foco: a navegação por setas focava a linha, enquanto a atualização após clique podia focar um descendente.

Correção aplicada:
- A renderização identifica a linha proprietária do elemento que estava focado antes de reconstruir a árvore.
- Depois da reconstrução, restaura o foco diretamente no `treeitem` correspondente, se ele continuar visível.
- Atualiza o roving tabindex para manter somente esse item como parada de Tab.
- Preserva a posição de rolagem e mantém seleção/expansão sob responsabilidade dos controladores existentes.

O contrato de UI verifica que a restauração use a linha `treeitem`. Nenhum estado de pasta, persistência, drag-and-drop, seleção ou estilo foi alterado.

Validação: a CI **Validate NEXUS #6724** concluiu com sucesso para o conjunto anterior. A correção desta seção ainda requer uma execução de CI própria.

## 16. Responsabilidade única para Ctrl+A no catálogo

A revisão dos atalhos encontrou dois listeners tratando o mesmo Ctrl+A quando o foco estava em um recurso do catálogo:
- O listener delegado do Explorer selecionava os recursos carregados e atualizava o estado visual/ARIA.
- O listener geral da aplicação repetia a seleção e sincronizava a barra de comandos.

A duplicidade foi corrigida sem retirar o atalho global:
- Quando o alvo está dentro de `[data-library-generic-items]`, o Explorer permanece como proprietário da seleção; a aplicação apenas atualiza a barra de comandos.
- Quando o foco está em outra área não editável da Biblioteca, o listener geral continua selecionando os recursos disponíveis.
- Campos editáveis continuam excluídos do atalho global, preservando a seleção nativa de texto.

Foi acrescentado um contrato automatizado para impedir que a aplicação volte a chamar `selectAllVisible` quando o catálogo já controla a operação.

Validação: **Validate NEXUS #6728** aprovou o estado anterior. A primeira execução da correção (#6731) falhou por uma expressão regular inválida no novo teste de contrato, não por falha funcional; o teste foi simplificado para verificações explícitas de trechos. A execução **Validate NEXUS #6732** concluiu com sucesso, incluindo validação do pacote e regressões.

## 17. Deduplicação entre páginas do catálogo

A paginação dependia de cada provider devolver páginas perfeitamente disjuntas. Em catálogos dinâmicos, uma atualização de conteúdo entre consultas ou uma fronteira de cursor inconsistente pode repetir um recurso já exibido. Sem proteção local, isso duplicaria cartões/linhas e poderia fazer a seleção e as ações em lote parecerem conter recursos diferentes quando representam a mesma identidade.

Ajuste:
- As páginas são combinadas por chave estável de recurso (`providerId:id`, ou a chave de coleção NEXUS já estabelecida).
- A primeira ocorrência é preservada, mantendo a identidade e os dados que já estavam apresentados.
- A ordem de chegada é mantida; apenas ocorrências repetidas são descartadas.
- A mesma normalização é aplicada à primeira página e às páginas adicionais.

Foi incluído teste unitário cobrindo repetição na fronteira entre páginas, preservação da primeira ocorrência e manutenção da ordem.

Validação: **Validate NEXUS #6734** aprovou a implementação da deduplicação e **Validate NEXUS #6735** aprovou o teste unitário e a suíte de regressão completa.


## 18. Escopo explícito da ordenação durante a paginação

A primeira revisão confirmou que a ordenação local do Explorer não garantia a ordem global do catálogo. A etapa seguinte substituiu essa limitação por um contrato explícito de ordenação estável por provider e mesclagem paginada no registro. O aviso de ordenação parcial continua sendo usado como fallback para providers que não implementem esse contrato ou quando alguma fonte falhar.

Os filtros de categoria, tipo, origem e busca continuam sendo encaminhados ao registro e aos providers, com reaplicação defensiva no registro. As opções de categoria/tipo sugeridas por datalist continuam representando os valores já carregados; isso limita sugestões, não a consulta filtrada.

## 19. Ordenação global e paginação coordenada entre providers

A implementação anterior buscava uma página independente de cada provider e concatenava os resultados. Isso não podia garantir que o primeiro resultado global fosse realmente o primeiro recurso do catálogo unificado. Também havia uma diferença entre as origens: o provider NEXUS ordenava seus metadados antes de paginar, enquanto o bridge Foundry percorria coleções e compêndios na ordem de iteração.

Contrato e implementação:
- Criado `library-resource-order.js` como fonte única para normalização dos modos de ordenação e comparação determinística dos recursos.
- NEXUS ordena o conjunto filtrado antes de aplicar o offset.
- O bridge Foundry aceita o modo de ordenação e seleciona os resultados ordenados antes de aplicar offset/limite. A seleção usa um heap limitado a `offset + pageSize`, evitando manter todos os metadados correspondentes em memória.
- O bridge declara explicitamente suporte à ordenação estável; o provider Foundry só anuncia essa capacidade quando o bridge injetado a declara.
- O registro só promete ordenação global quando todos os providers selecionados declaram suporte. Providers externos sem esse contrato continuam funcionais, mas o resultado informa que a ordenação global não está garantida.
- O registro mescla os conjuntos ordenados e retorna somente a página global solicitada.
- Recursos excedentes ficam em buffers associados aos cursores do provider. O cursor preserva o cursor opaco original, os itens ainda não consumidos, o estado de continuação e o total conhecido. Isso evita descartar itens que já foram consultados, mas pertencem à página seguinte.
- A ordenação escolhida pelo usuário é encaminhada em todas as consultas normais e de pastas.
- O contador diferencia ordenação global preservada de ordenação limitada aos itens carregados. Se uma fonte falhar ou emitir avisos, o estado não declara a ordenação global completa.

Cobertura automatizada:
- Ordenação ascendente e descendente no bridge Foundry, incluindo offset entre páginas.
- Mesclagem de duas origens intercaladas, com cursores opacos.
- Consumo de buffers entre páginas, sem duplicar nem perder recursos.
- Encaminhamento da direção de ordenação a todos os providers.
- Fallback explícito quando uma fonte não declara suporte ou falha.
- Estados do contador para ordenação global e parcial.

Limites e cautelas:
- A ordenação global depende de cada provider declarar e cumprir o contrato de páginas ordenadas para o modo solicitado. Um provider externo que não o implemente não pode ser tratado como estável.
- O bridge Foundry precisa percorrer os metadados correspondentes para calcular o total e selecionar a página ordenada. O heap limita memória ao prefixo necessário para o offset atual, mas consultas profundas naturalmente exigem manter um prefixo maior.
- A ordenação global não equivale a uma fotografia transacional: alterações em documentos entre páginas podem mudar posições e totais. A deduplicação por identidade continua protegendo a apresentação, mas uma futura camada de snapshot seria necessária para consistência absoluta durante mutações concorrentes.

Validação: **Validate NEXUS #6764** concluiu com sucesso, incluindo validação do pacote e regressões sobre o HEAD `e0737a7`. A inspeção visual no Foundry continua necessária para confirmar a legibilidade do contador em larguras reduzidas.


## 20. Identidade consistente nas sugestões de tipo

A revisão da descoberta de categorias e tipos encontrou uma divergência entre o valor enviado pelo filtro e o rótulo apresentado nas sugestões. Para documentos Foundry, o tipo de recurso é a coleção (por exemplo, `items`), enquanto `documentType` pode conter um subtipo interno. A lista de sugestões usava o subtipo como rótulo, mas mantinha o valor da coleção. Isso tornava a escolha visualmente ambígua e podia levar o usuário a digitar o rótulo exibido, que não corresponde ao valor consultado.

Correção aplicada:
- As sugestões de tipo passam a usar o identificador canônico do filtro tanto como valor quanto como rótulo.
- O subtipo Foundry continua preservado nos metadados do recurso e pode continuar sendo exibido em detalhes; ele não é apresentado como se fosse o valor do filtro de coleção.
- A regra foi extraída para uma função pura e coberta por teste, incluindo o caso de documentos com `type: items` e `documentType: weapon`.

Escopo e limites:
- Não houve alteração no contrato de tipos dos providers, nos metadados Foundry, na busca estruturada, nem na persistência.
- As opções dinâmicas continuam sendo descobertas progressivamente a partir dos recursos carregados; não existe ainda uma API de facets que enumere todos os tipos disponíveis sem percorrer o catálogo. Portanto, a lista não deve ser interpretada como inventário global antes de todas as páginas serem carregadas.
- Não foi criada nesta etapa uma consulta paralela para enumerar tipos: sem suporte de facets nos providers, isso exigiria varrer o catálogo completo em segundo plano e duplicaria trabalho de leitura. A implementação mantém sugestões incrementais, sem prometer completude antecipada.
- A revisão dos filtros combinados e dos totais por pasta continua em andamento; esta correção resolve a divergência de apresentação/valor, não substitui essa auditoria.


## 21. Paginação de referências Foundry e feedback de carregamento

A auditoria das pastas encontrou um caminho diferente da listagem normal: recursos atribuídos ou adicionados como atalhos são resolvidos por referências UUID. O provider Foundry resolvia todas as referências recebidas em uma única resposta e declarava `hasMore: false`, ignorando o limite e o cursor. Quando uma pasta continha mais referências do que a página visível, o registro podia cortar a resposta global sem receber um cursor para buscar o restante. Isso fazia recursos desaparecerem das páginas seguintes.

Correção:
- A resolução de referências Foundry agora aplica o mesmo limite e cursor usados na listagem normal.
- O total representa todas as referências válidas que passaram pelos filtros; cada página informa `hasMore` e `nextCursor` coerentes.
- A ordenação continua sendo aplicada antes do recorte da página, mantendo a ordem estável entre consultas.
- Foi adicionado teste de três páginas com cinco referências, verificando ordem, total, continuidade e ausência de duplicatas/perdas.

A camada de apresentação também foi ajustada:
- Quando a filtragem local de uma pasta ainda pode excluir recursos em páginas posteriores, o contador deixa de apresentar o total bruto como se fosse o total final. Ele informa que o total está em apuração até a paginação terminar.
- Em falhas durante a continuação, o Explorer preserva os recursos já exibidos e o cursor anterior, permitindo nova tentativa em vez de encerrar silenciosamente a paginação.
- O comando de continuação fica desabilitado e muda para “Carregando…” durante a consulta; após falha, o rótulo passa a “Tentar novamente”.
- O estado do contador continua usando a linguagem de ordenação global/parcial já estabelecida.

Limites:
- A descoberta de categorias e tipos continua progressiva, baseada nos recursos carregados; esta etapa não adiciona facets globais.
- A contagem exata de uma pasta só é apresentada depois que a filtragem local e a paginação terminam.
- Não houve alteração de tema, paleta, tokens visuais do Foundry ou aparência de cartões.

A validação automatizada do novo HEAD será registrada após a execução da CI. A inspeção visual e de teclado no Foundry permanece pendente.


### Limite de referências em pastas grandes

A primeira correção de paginação ainda preservava o teto de 500 referências por consulta, que era adequado aos lotes das smart views, mas podia truncar pastas com muitos atalhos ou atribuições. O limite foi elevado para 5.000 referências por consulta, mantendo a resolução Foundry em lotes de 50 UUIDs para evitar uma explosão de operações simultâneas. O provider NEXUS e o registro usam o mesmo teto. Um teste de integração com 501 referências protege contra a regressão do limite anterior.
