# Auditoria e plano de evolução — Biblioteca / Explorer V2

**Branch de trabalho:** `feat/library-explorer-v2-workspace`  
**Base auditada:** `main` em `dd6e871bc490801990fb782523021bc63e115d85` (NEXUS 1.0.0.175)  
**Estado:** implementação integrada em candidata 1.0.0.176. CI automatizada aprovada no estado anterior à última validação de sessão; teste funcional no Foundry VTT 14 build 360 permanece manual.

## 1. Objetivo

Evoluir a Biblioteca para uma experiência de gerenciador de conteúdo inspirada no Explorador de Arquivos do Windows, preservando a semântica NEXUS e a integração Foundry. A interface deverá combinar árvore hierárquica, navegação por caminho, múltiplas visualizações, seleção e operações contextuais, Inspector e guias independentes. A infraestrutura de guias/janelas deve ser reutilizável por outros módulos.

## 2. Evidências da base atual

### Dados e taxonomia
- `scripts/core/library-preferences.js` mantém preferências pessoais em schema 5 e taxonomia padrão separada em versão 5.
- Pastas possuem IDs estáveis, `parentId`, escopo de coleção e aparência opcional. A normalização já remove IDs duplicados, repara referências inválidas, incompatibilidades de coleção e ciclos.
- A taxonomia padrão atual possui as raízes Campanha e Sistema. Favoritos, Recentes e atalhos são acessos rápidos, não pastas.
- `moveLibraryFolder()` já impede mover pastas padrão, mover para dentro da própria descendência, atravessar escopos e criar nomes duplicados entre irmãos.
- Pastas são metadados de organização lógica. Mover um recurso na Biblioteca não move arquivos físicos nem documentos Foundry.

### Persistência e compatibilidade
- `scripts/core/library-store.js` é o armazenamento canônico das definições pessoais, com schema e validação.
- A compatibilidade com flags antigas é intencional e documentada: as escritas canônicas são espelhadas para consumidores legados.
- A auditoria não identificou evidência suficiente para remover o espelhamento. A remoção exige inventário de todos os consumidores, testes de uso e plano de migração; portanto, fica fora da primeira etapa.
- `library-preferences.js` mantém pastas, atribuições, favoritos, recentes, coleções, atalhos e estado de expansão fora das definições de recursos.

### Interface e responsabilidades
- `scripts/library/library-application.js`: 146.995 bytes na base auditada; compõe ciclo de vida ApplicationV2, navegação, controles e interações.
- `scripts/library/catalog-explorer.js`: 118.004 bytes; concentra renderização e interação do catálogo.
- `styles/nexus-universal-library.css`: 168.619 bytes; camada aditiva carregada depois da folha histórica. Contém múltiplas revisões de regras de tabs, árvore, navegação e painéis.
- O tamanho, isoladamente, não prova acoplamento. A concentração de responsabilidades e as revisões CSS sobrepostas justificam extração orientada por contratos, sem reescrita indiscriminada.
- A classe de aplicação instancia `createLibraryTabManager()`; o gerenciador atual é específico da Biblioteca e não administra janelas independentes.

### Limitações identificadas no gerenciador anterior
- O histórico de voltar/avançar registra somente `smartView`, `folder` e `collectionId`, não um snapshot completo da navegação.
- `setActiveState()` guardava a referência recebida, permitindo que mutações externas afetassem o estado armazenado.
- Não existia propriedade de guia por janela, transferência entre janelas ou serialização de sessão.
- A árvore era renderizada pela interface da Biblioteca; operações de domínio não possuíam um modelo de árvore reutilizável independente do DOM.

## 3. Arquitetura-alvo

### Library Data Core
Mantém Registry/Providers, Store, Preferences, transferências e backups. É a fonte de verdade dos recursos e metadados persistentes. Não depende do DOM.

### Explorer UI Core
Consome dados por contratos e oferece Tree Model/Renderer, Breadcrumb/histórico, Grid/List/Details, seleção e navegação por teclado, Inspector/preview tipado, menus contextuais/comandos, drag-and-drop validado, clipboard lógico e operações em lote.

O Tree Model não decide permissões nem persiste dados por conta própria. A camada de domínio continua validando e salvando as operações.

### Workspace Core
Infraestrutura genérica, sem conhecimento de Biblioteca:
- Tab Manager: identidade, estado, ordenação, agrupamento e fechamento;
- Window Manager: propriedade das guias, criação, transferência e junção;
- Session Manager: serialização/restauração validada;
- Coordinator/Pop-Out Adapter: comunicação entre contextos e integração específica com ApplicationV2, em etapa posterior.

Uma guia tem um único proprietário. Transferir significa mudar sua propriedade, nunca clonar sua identidade. Duplicar é uma operação explícita com novo ID e snapshot independente.

## 4. Regras de integridade
1. Dados de recursos são compartilhados; estado de navegação é isolado por guia.
2. Expandir uma pasta na árvore não significa navegar para ela.
3. Pastas lógicas não são diretórios físicos.
4. IDs e referências de recursos existentes permanecem estáveis.
5. Nenhum payload importado é executado.
6. Nenhuma migração persistente destrutiva sem backup, compatibilidade e testes.
7. Nenhuma dependência circular entre ficha, Biblioteca, Explorer e Workspace.
8. Cada janela/controlador é dono de seus listeners e deve encerrar recursos no lifecycle.
9. Renderização grande deve usar paginação/lazy loading e, se medições justificarem, virtualização.
10. A restauração de sessão precisa validar IDs, referências, limites e versão do schema.

## 5. Plano por etapas
- **Etapa 0 — Auditoria:** concluir inventário de consumidores legados, import graph, CSS por domínio, eventos/listeners, contratos públicos e cobertura de testes.
- **Etapa 1 — Especificação:** definir contratos do Tree Model, estado de navegação, Explorer View, seleção, Inspector, comandos, drag-and-drop e Workspace.
- **Etapa 2 — Tree System:** extrair invariantes puros e testáveis; integrar normalização/movimentação; depois implementar renderer e interação sem misturar persistência.
- **Etapa 3 — Explorer Core:** separar renderers, seleção, pesquisa, filtros, Inspector e comandos por responsabilidade. Preservar providers e APIs atuais.
- **Etapa 4 — Workspace Core:** usar o gerenciador genérico como base do adapter da Biblioteca; evoluir para múltiplas janelas, transferência, junção e sessões. Pop-out real depende de teste das APIs públicas do Foundry V14 e das restrições do navegador.
- **Etapa 5 — Integração e migração:** ativar por etapas, manter fallback temporário, comparar comportamento e desativar somente código comprovadamente substituído.
- **Etapa 6 — Validação:** executar suíte, verificações de pacote, contratos e regressões. Testar no Foundry V14 build 360 operações de UI, lifecycle, permissões, persistência e janelas. O que não for testado no Foundry real permanece explicitamente pendente.

## 6. Critérios de conclusão
- Dados, IDs, atribuições e referências preservados.
- Árvore sem ciclos, referências inválidas ou duplicidade de irmãos.
- Guias sem estado compartilhado acidental.
- Transferência sem duplicar nem perder uma guia.
- Sessão com ordenação e guia ativa restauradas.
- Operações lógicas sem alterar arquivos/documentos originais.
- APIs e contratos antigos preservados enquanto houver consumidores.
- Suíte automatizada e validação de pacote aprovadas.
- Teste funcional no Foundry documentado separadamente.

## 7. Implementação inicial nesta branch
- Adicionado `scripts/core/explorer-tree-model.js`: normalização, consultas, índice, validação e movimentação imutável.
- `library-preferences.js` passou a reutilizar o Tree Model para normalização e movimentação de pastas, preservando as regras de negócio da Biblioteca.
- Adicionado `scripts/core/workspace-manager.js`: modelo puro de janelas/guias, estado isolado, ordenação, agrupamento, transferência, junção e sessões.
- `library-tab-manager.js` tornou-se adapter específico sobre Workspace Core, mantendo o contrato usado pela interface existente.
- A API pública `game.nexus.workspace.createManager()` expõe a fábrica genérica para módulos futuros.
- Testes unitários novos cobrem invariantes da árvore, gerenciador genérico e adapter da Biblioteca.

**Registro histórico:** no momento da auditoria inicial, a interface ainda usava uma única janela. As seções 8 e 10 registram a integração multi-janela implementada posteriormente; o funcionamento real do host continua dependente de validação manual.


## 8. Avanços posteriores na mesma branch

- Tree renderer extraído para `scripts/library/explorer-tree-renderer.js`, com roles ARIA, hierarquia, foco restaurado, scroll preservado e teclado.
- Expansão da árvore movida para `collapsedFolderIds` no estado de cada guia; a preferência global permanece como valor inicial para novas guias.
- Histórico do adapter agora mantém snapshots completos de navegação, além da localização compatível com a API antiga.
- Adicionado `scripts/core/explorer-selection-model.js` e integrado ao catálogo; seleção múltipla, intervalo, Ctrl/toggle e retenção de itens visíveis usam chaves estáveis.
- Seleção de recursos é salva no estado da guia e restaurada ao alternar guias.
- Adicionado `scripts/core/workspace-session-manager.js`: persistência por usuário Foundry, separação por módulo, limite de tamanho e fila de gravação compartilhada por usuário.
- Adicionado `scripts/core/workspace-window-coordinator.js`: coordenação genérica de aplicações host, transferência, destaque, reanexação, junção e recuperação quando uma janela fecha.
- O adapter da Biblioteca aceita um Workspace compartilhado e janelas independentes.
- A ApplicationV2 da Biblioteca passou a usar o Workspace compartilhado, restaurar sessões e criar instâncias para janelas restauradas.
- Guias agora têm ações de contexto para destacar/mover e suportam drag-and-drop entre barras de guias. Drag-out solicita uma janela ApplicationV2 destacada.
- A integração usa os métodos públicos `ApplicationV2.detachWindow()` e `attachWindow()` documentados para Foundry V14; a validação em runtime ainda está pendente.

## 9. Auditoria adicional da cascata CSS

Uma análise estática simples de `nexus-universal-library.css` identificou múltiplas regras para os mesmos seletores. Há poucos blocos exatamente duplicados, mas muitos seletores reaparecem com declarações diferentes. Isso sugere uma cascata de evolução/override, não uma lista de duplicatas que possa ser apagada mecanicamente.

**Decisão:** não remover blocos CSS em massa. A próxima limpeza deve comparar propriedades e condições (media queries, estados, escopo) e migrar por componente, com screenshots/testes de regressão no Foundry. A nova regra de foco da árvore foi adicionada de forma escopada.

## 10. Estado atualizado para a candidata 1.0.0.176

- **Etapa 0 — Auditoria:** parcialmente concluída. A leitura das flags legadas da ficha foi migrada para o Store canônico; os espelhos continuam por compatibilidade. A auditoria da cascata CSS foi feita em nível estático, mas o rastreamento por componente/propriedade e a consolidação visual permanecem pendentes.
- **Etapa 1 — Especificação:** contratos iniciais registrados em `docs/EXPLORER_V2_SPEC.md`; requisitos ainda não validados no cliente não são tratados como concluídos.
- **Etapa 2 — Tree System:** modelo, integração com preferências e renderer acessível implementados. A validação de foco, rolagem, drag-and-drop e acessibilidade no Foundry permanece manual.
- **Etapa 3 — Explorer Core:** seleção extraída e integrada ao catálogo; Inspector, renderers Grid/List/Details, comandos e clipboard ainda precisam de extração adicional. A extração ampla foi mantida fora desta entrega para evitar reescrita arriscada de uma superfície já existente.
- **Etapa 4 — Workspace Core:** manager, session store, coordinator, adapter multi-window e integração ApplicationV2 implementados em código. A restauração agora valida o grafo de propriedade das guias antes de substituir o estado em memória.
- **Etapa 5 — Integração:** Biblioteca usa runtime compartilhado, adapters por janela, transferência, destaque/reanexação, junção e persistência automática. A execução real entre janelas de navegador/Foundry ainda precisa de teste manual.
- **Etapa 6 — Validação:** suíte automatizada e empacotamento são gates de release; detach/attach, drag-out, fechamento/recuperação, reload e comportamento visual permanecem pendentes no Foundry VTT 14 build 360.

A candidata 1.0.0.176 não declara a Biblioteca Explorer V2 integralmente concluída. Ela entrega a fundação Tree/Selection/Workspace e a integração multi-janela em código, mantendo explicitamente as tarefas de modularização visual e validação do host.

**Verificação automatizada da release 1.0.0.176:** o HEAD da PR #153 passou com 297 testes aprovados e 0 falhas, 77/77 arquivos de teste e 90/90 arquivos JavaScript verificados. O pacote foi construído, a release `v1.0.0.176` foi publicada, o asset `nexus.zip` foi confirmado e o manifesto foi sincronizado no commit `0b74b6c9867d4d68c74c25c24b3cf03b0284635a`. Isso não substitui testes manuais no Foundry VTT 14 build 360.


## 11. Compatibilidade legada — consumidor da ficha

A auditoria localizou leituras diretas das antigas flags pessoais de coleções em `scripts/sheets/actor-sheet-v1.0.0.js`. Essas leituras foram migradas para `readNexusLibraryCollection()`, enquanto as gravações continuam usando `writeNexusLibraryCollection()`.

Isso estabelece o Store unificado como caminho de leitura da ficha, sem remover os espelhos antigos. A remoção desses espelhos continua bloqueada até confirmar que versões anteriores e integrações externas não dependem deles.


## 12. Correções priorizadas após a auditoria da release 1.0.0.179

**Base desta revisão:** `main` em `1a302e86b067727918116c7e064ae219d1e08cbf` (NEXUS 1.0.0.179). Esta seção substitui qualquer orientação anterior conflitante sobre os controles das abas.

### Requisitos confirmados
1. **Inspector da ficha:** manter o alvo do componente enquanto o usuário interage com qualquer painel inspector/behavior, com a ficha ou com áreas vazias. Só trocar o alvo ao selecionar outro componente; limpar ao fechar todos os painéis relevantes ou quando o alvo deixa de existir.
2. **Cores dos painéis:** definir estados base/ativo/hover/foco/desabilitado com tokens do tema NEXUS, incluindo janelas ApplicationV2 portaled.
3. **Camada e foco:** unificar o cálculo da camada dos controles flutuantes e considerar apenas o painel realmente focado, não qualquer painel aberto.
4. **Última aba:** fechar a janela Biblioteca quando sua última aba for fechada; não criar uma aba substituta automaticamente.
5. **Ações da Biblioteca:** não adicionar botão de reticências em cada aba. Manter o menu/ações gerais no cabeçalho da Biblioteca; qualquer uso de `.header-control` e `fa-solid fa-ellipsis-vertical` pertence exclusivamente ao cabeçalho global, nunca à barra de abas.
6. **Área clicável da aba:** a área de conteúdo/nome deve ocupar todo o espaço disponível da aba; o X permanece como ação separada. O realce visual ativo pertence ao contêiner da aba, não a um destaque independente do texto.
7. **Pesquisa:** mover `.nexus-library-search-wrap` para `.nexus-library-commandbar`, junto ao primeiro `.nexus-library-command-icon` adequado, mantendo filtros, limpar, acessibilidade e atalhos.
8. **Arrastar abas:** impedir conflito com o arraste nativo do cabeçalho ApplicationV2; tratar cancelamento/liberação/perda de foco; transferência deve preservar identidade e não duplicar janela/aba. Arrastar para fora continua sendo destacamento intencional, distinto de um drag cancelado.

### Sequência de implementação
- **A — Estado do Inspector e foco:** corrigir a detecção de interação interna/portaled e formalizar a persistência do alvo; adicionar testes de regressão.
- **B — Camadas e tema:** centralizar resolução de z-index/foco e consolidar tokens dos painéis sem apagar blocos CSS legados em massa.
- **C — Ciclo de vida da Biblioteca:** fechar janela ao remover última aba e alinhar manager, ApplicationV2 e coordinator.
- **D — Interface das abas e commandbar:** retirar controles individuais de menu; preservar apenas ações globais; ampliar área clicável, ajustar realce e reposicionar busca.
- **E — Drag-and-drop:** consolidar estado e limpeza de eventos, limiar de movimento, cancelamento e destacamento sem duplicação.
- **F — Validação:** atualizar testes e documentação; executar suíte completa, validação do pacote e CI. Teste visual/funcional no Foundry VTT 14 build 360 deve ser registrado separadamente e não presumido.

### Restrições de compatibilidade
- Preservar IDs, estado e histórico das abas durante transferência.
- Não alterar a semântica de destacar/reatar/juntar janelas já existente, exceto para corrigir duplicação e cancelamento indevido.
- Não remover compatibilidade de flags, APIs ou seletores sem inventário de consumidores e testes.
- Não reescrever a Biblioteca nem consolidar CSS indiscriminadamente; alterações devem ser escopadas e cobertas por contratos/regressões.
- Não publicar release antes de CI, testes e validação de pacote aprovados. A validação no Foundry real permanece pendente até execução documentada.

**Estado:** plano revisado e autorizado para implementação em branch própria. Nenhuma conclusão de validação manual deve ser inferida desta auditoria estática.


### Andamento da implementação (PR #163)
- **A — Inspector:** aplicado ajuste para preservar `inspectorTargetId` ao limpar seleção visual por clique externo; seleção de outro componente continua definindo o alvo. A remoção/invalidação do componente continua sob responsabilidade da reconciliação do estado.
- **B — Camadas e tema:** rails agora usam `resolveNexusFloatingLayer()` e somente o painel ativo participa do cálculo; foco recebido por painel atualiza a camada. Tokens de tema foram explicitados para os painéis ApplicationV2 portaled.
- **C — Última aba/janela:** o adapter não cria aba substituta; o handler fecha a ApplicationV2 ao ficar sem abas. Transferir/destacar a última aba também encerra a janela de origem, evitando manter uma Biblioteca vazia duplicada.
- **D — Abas e busca:** removido o menu de reticências por aba; menu contextual por clique direito preserva ações. O conteúdo da aba ocupa o espaço flexível e o X continua separado. Busca foi movida para a commandbar e os seletores do Design System foram adaptados ao novo local.
- **E — Drag-and-drop:** pointerdown/dragstart/dragend das abas não propagam para o header nativo; dragend limpa a classe visual e o destacamento externo mantém o fluxo existente. A validação de cancelamento e liberação de ponteiro ainda precisa de cobertura mais forte; não considerar esta etapa totalmente concluída.
- **F — Validação:** CI está em execução após correções dos contratos automatizados. Testes reais de foco, drag-out/cancelamento, fechamento e aparência no Foundry VTT 14 build 360 ainda não foram executados nesta sessão.

**Importante:** esta PR não deve ser mesclada nem publicada enquanto houver falha nos checks automatizados. A atualização de versão/manifesto para 1.0.0.180 será feita somente após os checks ficarem verdes.


## 13. Auditoria pós-publicação 1.0.0.258 — regressão de cascata e menus

### Causa confirmada

O bloco final de CSS da 1.0.0.258 usava seletores não escopados, por exemplo .nexus-library-application .nexus-library-body, enquanto regras históricas anteriores usavam html.nexus-design-system .nexus-library-application .nexus-library-body. Como a regra anterior tinha maior especificidade, o fato de o override estar no final do arquivo não garantia sua aplicação. Os testes existentes verificavam a presença textual do bloco, mas não a precedência real dos seletores.

### Correções aplicadas na branch de reparo

- O contrato final usa a especificidade do escopo html.nexus-design-system .nexus-library-application e substitui a distribuição antiga com colunas independentes.
- A navegação começa em 200px; o Inspector começa em 200px; a área de recursos usa minmax(0, 1fr).
- Os tokens de largura continuam herdados da raiz da janela ApplicationV2, para que os divisores de redimensionamento possam atualizar as dimensões sem serem anulados por declarações no elemento descendente.
- A commandbar passa a ter geometria e agrupamento coerentes; menus de criação e ações recebem superfície, dimensões, espaçamento, foco e camadas consistentes.
- O menu contextual compartilhado e seus submenus são posicionados com base nas dimensões efetivamente renderizadas e nos limites da viewport.
- NexusPanelWindow clona o objeto completo retornado por super._initializeApplicationOptions() antes da normalização de posição feita pelo ApplicationV2.
- Foram adicionados testes que simulam opções aninhadas congeladas e contratos para a especificidade do layout, proporções, menus e posicionamento.

### Limites de validação

A existência dos testes não comprova a interação no Foundry. O código deve passar pela CI e pelo empacotamento, e a interface ainda precisa ser aberta e testada no Foundry VTT 14.360, incluindo os botões, menus, redimensionadores, Inspector, pré-visualização e painéis flutuantes. Até essa homologação, a release estável e o manifesto permanecem na 1.0.0.258.
