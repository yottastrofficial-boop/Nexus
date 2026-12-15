# Reestruturação dos menus flutuantes da ficha

## Objetivo

Preparar a consolidação dos sete destinos atuais da barra lateral em uma experiência de Workspace com painel contextual, preservando as capacidades existentes e evitando uma migração visual que quebre os fluxos de edição.

Este documento define a direção e os critérios de migração. Não autoriza remover ou substituir os painéis atuais antes da estabilização funcional e dos testes de paridade.

## Estrutura atual observada

A ficha cria os destinos a partir de `panelKeys` em `scripts/sheets/actor-sheet-v1.0.0.js`:

| Chave | Rótulo atual | Responsabilidade |
|---|---|---|
| `style` | Aparência global | Tema e apresentação visual |
| `component` | Propriedades | Inspeção e edição do componente selecionado |
| `layers` | Organização | Camadas, grupos e hierarquia |
| `library` | Biblioteca de elementos | Inserção e reutilização de recursos |
| `aliases` | Estrutura de dados | Caminhos, aliases e propriedades |
| `settings` | Configurações do editor | Preferências e opções da ficha |
| `behavior` | Comportamento | Interações e fluxos |

A Biblioteca e Comportamento usam janelas mais largas. Propriedades e Organização dependem da seleção atual do Canvas. Aparência e Configurações têm escopo global da ficha.

## Direção proposta

### 1. Workspace

Uma área de trabalho principal, com navegação agrupada por intenção:

- **Design:** Aparência global e Propriedades.
- **Estrutura:** Organização e Estrutura de dados.
- **Automação:** Comportamento.
- **Sistema:** Configurações do editor.
- **Biblioteca:** continua como espaço amplo, com navegação e múltiplas abas próprias.

### 2. Inspector contextual

Um único painel de inspeção muda seu conteúdo conforme a seleção e o contexto:

- Sem seleção: orientação e ações gerais do Canvas.
- Um componente: propriedades, apresentação e comportamento do componente.
- Múltiplos componentes: operações em lote e propriedades comuns.
- Grupo selecionado: hierarquia, composição e operações do grupo.

O Inspector não deve duplicar estado de edição. Ele deve consumir os serviços e controladores já existentes.

### 3. Canvas e menus contextuais

O Canvas continua sendo a superfície central. O menu de contexto deve oferecer ações compatíveis com o alvo clicado (fundo, componente ou grupo), sem substituir os controles persistentes nem depender exclusivamente de menus de botão direito.

## Restrições de implementação

1. Não remover funcionalidades atuais durante a primeira etapa.
2. Preservar IDs, chaves de estado, permissões e persistência existentes.
3. Não criar duas fontes de verdade para seleção, layout, tema ou abas.
4. Manter a Biblioteca como workspace independente enquanto suas abas e janelas forem parte do fluxo.
5. Reutilizar os serviços de tema, seleção, hierarquia, interações e Workspace.
6. Cada destino migrado deve manter equivalência funcional antes da remoção do painel antigo.
7. A migração deve ser incremental e reversível por etapa.

## Sequência recomendada

1. Estabilizar abertura/fechamento da Biblioteca, persistência das abas e criação de fluxos.
2. Corrigir contraste e estados de seleção no Canvas para todos os temas.
3. Padronizar os menus contextuais de fundo, componente e grupo.
4. Definir o contrato de contexto do Inspector (seleção, grupo, layout e escopo).
5. Migrar Propriedades e Organização como primeira fatia, por compartilharem dependência da seleção.
6. Migrar Aparência, Estrutura de dados, Comportamento e Configurações em etapas separadas.
7. Só então remover a navegação redundante e validar a experiência completa no Foundry VTT 14.360.

## Critérios de aceite da futura refatoração

- Cada ação atualmente disponível continua acessível.
- Abrir uma ferramenta não cria janelas duplicadas.
- Seleção e foco permanecem coerentes ao trocar de painel.
- Mudanças de tema atualizam Canvas, Inspector, menus e janelas sem cores ilegíveis.
- Menus contextuais funcionam com mouse, teclado e alvos dinâmicos.
- A Biblioteca mantém abas independentes, fechamento, criação e restauração de sessão.
- Não há regressões nos testes automatizados e a validação manual no Foundry 14.360 cobre os sete destinos.


## Implementação incremental — primeira fatia

**Branch:** `feat/canvas-lateral-tools-workspace`  
**Escopo:** refinamento da navegação lateral sem alterar a arquitetura dos painéis.

- A ficha permanece como superfície Canvas; a navegação continua fora do DOM da ficha, no portal flutuante associado à janela proprietária.
- A barra esquerda foi reorganizada em três grupos: Editor e aparência; Estrutura e comportamento; Biblioteca.
- Os sete destinos existentes foram preservados: Configurações, Aparência, Propriedades, Camadas/Organização, Estrutura de dados, Comportamento e Biblioteca.
- A barra direita continua exclusiva para páginas/layouts e criação de página; não recebe menus gerais da aplicação.
- Os botões passaram a expor o estado ativo por `aria-pressed`, com hierarquia visual, separadores discretos, foco visível e respeito a movimento reduzido.
- Não foram removidos painéis, chaves, serviços, dados persistidos ou fluxos de edição.
- Foi adicionado o contrato automatizado `tests/floating-canvas-tool-rail.test.mjs`. A execução no ambiente completo e a homologação no Foundry VTT 14.360 ainda são necessárias.

### Próximas etapas

1. Validar os sete destinos e a barra de páginas no Foundry VTT 14.360, incluindo foco, fechamento e re-render da ficha.
2. Revisar menus contextuais de Canvas, componente e grupo, mantendo ações equivalentes por teclado.
3. Definir e testar o contrato do Inspector contextual antes de migrar Propriedades e Organização.
4. Migrar os demais destinos um por vez, preservando janelas e estados atuais até comprovar paridade funcional.
5. Só depois avaliar a remoção de navegação redundante ou a consolidação de painéis.


## Modernização da interface — fase 1 (em implementação)

**Branch:** `feat/editor-menus-modernization-phase-1`

A primeira fatia trata da usabilidade física das janelas flutuantes, sem consolidar nem remover destinos:

- Janelas dos editores passam a permitir redimensionamento pelo usuário.
- Limites mínimos de 320 × 360 px evitam painéis impraticavelmente pequenos.
- Grades densas passam a uma coluna em janelas estreitas, reduzindo compressão e rolagem horizontal.
- A Biblioteca permanece independente, com suas dimensões e fluxo próprios.
- A alteração não modifica IDs, dados persistidos, chaves dos painéis ou lógica de edição.

O redimensionamento é uma preferência de sessão da janela nesta etapa; persistência de dimensões e posições será avaliada separadamente, após validar o ciclo de vida ApplicationV2 e a restauração de janelas.


### Modernização incremental — Inspector contextual

A segunda fatia adiciona um resumo acessível do contexto atual ao painel Propriedades, derivado da seleção já mantida pela ficha:

- Informa o componente inspecionado, o grupo selecionado, a quantidade de componentes/grupos selecionados ou a ausência de seleção.
- A seleção de grupo tem precedência sobre os componentes descendentes, evitando apresentar o alvo errado.
- Seleção múltipla não escolhe silenciosamente um componente arbitrário.
- O resumo usa `aria-live="polite"` e não introduz estado persistido nem uma segunda fonte de verdade.
- A resolução do contexto foi isolada em função pura e coberta por testes.

Esta etapa melhora a orientação do usuário; edição em lote de propriedades continua fora do escopo e não é simulada pela interface.


### Modernização incremental — Organização e hierarquia (fase 2)

A próxima fatia de Propriedades/Organização começa pela navegação na hierarquia, sem alterar o modelo estrutural nem as transações de agrupamento:

- Adiciona busca textual para localizar componentes e grupos pelo rótulo.
- A busca ignora diferenças entre maiúsculas/minúsculas e espaços externos.
- Ao encontrar um descendente, mantém visíveis todos os grupos ancestrais necessários para preservar o contexto hierárquico.
- Exibe a quantidade de correspondências e um estado vazio quando nada corresponde.
- Limpar a busca restaura todas as linhas.
- A filtragem atua somente na apresentação das linhas existentes; não altera seleção, ordem, grupos, componentes, persistência, drag-and-drop ou histórico.
- O campo de busca fica no painel flutuante de Organização e usa a raiz ApplicationV2 proprietária, evitando depender do DOM original da ficha.

A busca expande visualmente, de forma temporária, apenas os ancestrais necessários para revelar correspondências descendentes. O estado persistido de expansão não é alterado: ao limpar a busca, grupos recolhidos voltam a ficar recolhidos, e o indicador visual de expansão acompanha esse estado.

**Validação adicionada:** testes unitários do filtro hierárquico e contratos de integração/estilo do painel. A homologação no Foundry VTT 14.360 ainda precisa confirmar a interação com grupos recolhidos, drag-and-drop, re-render e foco do campo.


### Modernização incremental — Estrutura de dados (fase 3)

A primeira melhoria funcional deste destino prioriza localizar propriedades sem alterar o modelo de dados:

- Adiciona busca independente para **Campos próprios** e **Dados do sistema**.
- A busca considera rótulo, identificador e caminho exibido no seletor.
- A correspondência ignora maiúsculas/minúsculas e espaços externos.
- A lista é filtrada no próprio seletor, sem reconstruir os dados nem persistir a consulta.
- A opção atualmente selecionada permanece visível durante a filtragem para não perder o contexto de edição.
- O resultado informa quantas propriedades correspondem à consulta; Escape limpa a busca.
- A lógica de correspondência é uma função pura e testada, separada dos listeners e do armazenamento do Actor.
- Os estilos ficam no CSS-base do editor para funcionar mesmo quando o Design System opcional está desativado.

Esta etapa deliberadamente não altera IDs, chaves, aliases, caminhos canônicos, flags do Actor, valores de propriedades, fórmulas ou migrações. Também não introduz exclusão em lote, agrupamento novo ou conversão de esquema.

**Validação necessária no Foundry VTT 14.360:** alternar entre Campos próprios e Dados do sistema, buscar por nome e caminho, selecionar resultados, editar/restaurar/excluir propriedades, trocar de modo e confirmar que foco e estado permanecem coerentes.


### Modernização incremental — Comportamento (fase 4)

A próxima fatia do editor de Comportamento melhora a descoberta e navegação de fluxos existentes sem alterar seu modelo nem o motor de execução:

- Campo de busca por nome do comportamento, tipo de gatilho e tipo/nome de ação.
- Correspondência sem distinção entre maiúsculas/minúsculas e com normalização de espaços externos.
- Exibe a quantidade de fluxos correspondentes.
- Escape limpa a busca.
- A consulta é preservada durante a reconstrução do editor para o mesmo componente.
- A filtragem apenas oculta cartões existentes; não exclui, reordena, desativa, altera IDs ou modifica a configuração dos fluxos.
- Estilos no CSS-base, sem dependência do Design System opcional.

A busca é deliberadamente limitada aos metadados de navegação do fluxo; não inspeciona configurações arbitrárias de ações nem expressões de condições, evitando resultados confusos e acoplamento a schemas de módulos.

**Validação no Foundry VTT 14.360:** testar busca com muitos fluxos, nomes semelhantes, gatilhos múltiplos, ações renomeadas, fluxo expandido/recolhido, alterações que provoquem re-render, limpar com Escape e verificar que a ordem e os dados persistidos permanecem intactos.


### Modernização incremental — diagnóstico de configuração (fase 5)

A quinta fatia acrescenta orientação não bloqueante para comportamentos incompletos:

- O cartão identifica ausência de gatilho ou ação e atalhos de teclado sem tecla definida.
- Ações habilitadas recebem verificações de preenchimento conforme seu tipo: fórmula, propriedade de destino, componente/documento ou operação/mensagem.
- Regras estruturadas parcialmente preenchidas recebem aviso; linhas inteiramente vazias continuam sendo ignoradas, conforme o contrato do motor.
- Valores válidos como `0` são preservados e não são classificados como ausência.
- As pendências aparecem no cartão do fluxo e não impedem salvar ou continuar editando.
- A análise é estática: não executa expressões, não prevê erros de runtime e não substitui a validação do executor ou dos módulos.
- Nenhum campo, ID, schema, dado persistido ou contrato do motor é alterado.

**Validação no Foundry VTT 14.360:** conferir avisos para cada tipo de ação, correção após editar/re-renderizar, fluxos desativados, condições antigas e configurações válidas com zero. Confirmar que avisos não bloqueiam edição nem alteram execução.


### Modernização incremental — sequência de ações (fase 6)

A sexta fatia torna a ordem de execução mais explícita no editor, sem alterar o motor:

- As ações são apresentadas em uma lista ordenada semanticamente, identificada como **Sequência de ações**.
- Cada cartão exibe sua posição como **Etapa 01**, **Etapa 02** etc.
- Uma orientação informa que as ações são executadas de cima para baixo.
- Os controles existentes de mover para cima/baixo permanecem disponíveis e continuam alterando a ordem real do array de ações.
- Os parâmetros ficam agrupados em um conjunto de campos próprio, com o rótulo **Parâmetros da ação**.
- Os controles de ativação e remoção permanecem no cartão de cada ação.
- Não foram introduzidos drag-and-drop, novos campos persistidos, IDs ou mudanças no contrato de execução.

**Validação no Foundry VTT 14.360:** testar fluxos com uma e várias ações, reordenar repetidamente, desativar ações intermediárias, alterar o tipo de ação, editar seus parâmetros e confirmar que a ordem persistida corresponde à sequência visual.


### Modernização incremental — resumo estrutural dos comportamentos (fase 7)

A sétima fatia melhora a leitura rápida de listas extensas de comportamentos sem exigir a expansão de cada cartão:

- O resumo de cada cartão informa a quantidade de gatilhos, condições preenchidas e ações.
- Condições completamente vazias não entram na contagem; condições parcialmente preenchidas continuam visíveis na contagem e são tratadas pelo diagnóstico de pendências já existente.
- A contagem inclui ações desativadas, pois elas continuam fazendo parte da estrutura configurada do fluxo.
- O estado ativo/desativado e o aviso de configuração incompleta permanecem no indicador já existente.
- A função de resumo é pura, tolera coleções ausentes e não executa expressões nem altera o fluxo.
- A apresentação continua compacta e acessível, com rótulo acessível equivalente ao resumo visual.
- Nenhum dado persistido, ID, ordem, gatilho, condição, ação ou contrato do motor é alterado.

**Validação automatizada:** testes cobrem contagens, exclusão de condições vazias, inclusão de ações desativadas e tolerância a estruturas ausentes. **Validação no Foundry VTT 14.360:** conferir cartões com muitos gatilhos, condições e ações, nomes longos, fluxos incompletos/desativados e leitura por tecnologia assistiva.


### Modernização incremental — conflitos de atalhos (fase 8)

A oitava fatia torna os conflitos de atalhos visíveis na lista de comportamentos, sem alterar o mecanismo de entrada ou a execução:

- Cada cartão sinaliza quantos gatilhos de teclado configurados colidem com outros comportamentos executáveis.
- O detalhe do cartão identifica o componente e o comportamento que compartilham o atalho.
- A busca também encontra cartões com conflitos pelos termos “atalho” e “conflito”, além dos nomes dos destinos envolvidos.
- A análise considera somente fluxos habilitados que possuam ao menos uma ação habilitada; fluxos desativados ou sem ações executáveis não geram alertas de colisão.
- keyDown e keyUp continuam sendo fases distintas, e a comparação preserva a normalização de tecla e modificadores já utilizada pelo motor.
- A detecção é informativa: não altera gatilhos, foco, prioridades, ordem ou política de execução e não escolhe automaticamente qual comportamento deve prevalecer.

**Validação automatizada adicionada:** colisões entre fluxos ativos, normalização de maiúsculas/minúsculas e modificadores, exclusão de fluxos desativados/sem ações ativas e distinção entre pressionar/soltar. **Validação no Foundry VTT 14.360:** conferir a leitura do aviso em cartões estreitos, edição/remoção de atalhos, ativação/desativação dos fluxos e busca por nomes dos destinos.


### Modernização incremental — integridade geral dos comportamentos (fase 9)

A nona fatia reúne os diagnósticos já existentes em um único estado de leitura rápida por cartão, sem introduzir uma segunda validação nem alterar o motor:

- **Regular:** comportamento ativo sem pendências de configuração ou conflitos de atalhos.
- **Revisar:** comportamento ativo com uma ou mais pendências de configuração e/ou conflitos de atalhos.
- **Desativado:** comportamento desativado; esse estado tem precedência visual mesmo quando há pendências.
- O estado acessível informa a quantidade e a natureza das ocorrências; o atributo de título também expõe o resumo.
- As pendências de configuração continuam detalhadas no cartão, e os conflitos continuam identificados junto aos respectivos gatilhos. O estado consolidado não substitui esses detalhes.
- A função de integridade apenas agrega os resultados de `getInteractionFlowIssues` e `getInteractionFlowShortcutConflicts`; não duplica critérios, executa expressões ou modifica fluxos.
- A desativação não apaga nem oculta diagnósticos de configuração. Conflitos de atalhos continuam limitados aos fluxos que podem executar, conforme a regra da fase 8.
- Nenhum campo persistido, ID, gatilho, condição, ação, ordem ou contrato do motor é alterado.

**Validação automatizada adicionada:** estados Regular/Revisar/Desativado, preservação das pendências em fluxos desativados, integração do resumo acessível no cartão e estilos dos três estados. **Validação no Foundry VTT 14.360:** conferir cartões estreitos, temas, leitores de tela, edição que resolve pendências, ativação/desativação e coexistência de pendências com conflitos.
