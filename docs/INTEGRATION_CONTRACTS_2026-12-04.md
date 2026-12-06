# Contratos de integração e inicialização — 2026-12-04

> **Atualização de 06/12/2026 — estado histórico:** as referências deste documento a menus/painéis embutidos da ficha, Inspetor contextual, janelas internas, barra flutuante de ferramentas e listeners de edição descrevem uma arquitetura anterior. A decisão vigente é remover integralmente essa interface e suas rotas; consulte [LEGACY_SHEET_MENUS_REMOVAL.md](./LEGACY_SHEET_MENUS_REMOVAL.md). Os contratos de dados, persistência, schemas e runtime continuam válidos, salvo quando explicitamente indicado como UI removida.


## Estado

**Fase 1 — Contratos e inicialização: em andamento.**

Base de código: branch `refactor/phase-0-architecture-audit-2026-12-04`, derivada da auditoria da versão 1.0.0.185. Este documento registra o grafo de serviços observado no bootstrap, os contratos públicos preservados e as primeiras correções de dependências e ciclo de vida.

A inspeção é estática. Os testes automatizados serão executados pela CI; não há, nesta etapa, sessão real do Foundry VTT 14.360 para validar a inicialização visual e funcional.

## 1. Fronteira pública

- O container existente é `game.nexus.services`, implementado por `scripts/core/service-registry.js`.
- A fachada pública `game.nexus.*` permanece como contrato de compatibilidade.
- Os serviços são identificados por nomes estáveis no container; as fachadas continuam expondo os objetos e métodos esperados pelos consumidores.
- A ficha não deve receber o container como repositório de estado visual. O container coordena serviços compartilhados, não seleção, viewport ou estado transitório de UI.
- O bootstrap usa dois padrões: `registerService` para resolver serviços síncronos durante `init`, e `registerLazyService` para definir accessors de resolução sob demanda.

## 2. Grafo observado no bootstrap

| Serviço | Fachada/uso público | Dependências declaradas | Inicialização |
|---|---|---|---|
| `system.diagnostics` | `game.nexus.diagnostics` | nenhuma | lazy |
| `design` | `game.nexus.design` | nenhuma | resolvido em `init` |
| `design.library` | `game.nexus.design.library` | `design` | resolvido em `init` |
| `design.studioClass` | `game.nexus.design.Studio` | `design`, `design.library` | resolvido em `init` |
| `resources` | `game.nexus.resources` | nenhuma | lazy |
| `documents` | `game.nexus.documents` | nenhuma | resolvido em `init` |
| `audio` | `game.nexus.audio` | nenhuma | lazy |
| `expressions` | `game.nexus.expressions` | nenhuma | lazy; limpa cache no dispose |
| `chat` | `game.nexus.chat` | `expressions`, `documents`, `audio` | lazy; remove Hooks no dispose |
| `chatComposer` | `game.nexus.chatComposer` | `chat` | lazy; remove Hooks no dispose |
| `library.resources` | `game.nexus.library.resources` | nenhuma | lazy |
| `library.registry` | `game.nexus.library.registry` | `documents` | resolvido em `init` |
| `library.transfers` | `game.nexus.library.transfers` | nenhuma | lazy |
| `library.modules` | `game.nexus.library.modules` | `library.registry`, `library.transfers` | lazy |
| `library.backup` | `game.nexus.library.backup` | nenhuma dependência de serviço; usa catálogos/configurações do Core | lazy |
| `library.applicationClass` | `game.nexus.library.Application` | `library.registry` | resolvido em `init` |
| `media.formats` | `game.nexus.media.formats` | nenhuma | lazy |
| `media.capabilities` | `game.nexus.media.capabilities` | `media.formats` | lazy |
| `media.pipeline` | `game.nexus.media.pipeline` | `media.capabilities`, `resources` | lazy |
| `media.storage` | `game.nexus.media.storage` | nenhuma | lazy |
| `media.cache` | `game.nexus.media.cache` | nenhuma | lazy, somente quando IndexedDB existe |
| `logic.registry` | `game.nexus.logic.registry` | nenhuma | lazy |
| `logic.runtime` | `game.nexus.logic.runtime` | `logic.registry` | lazy |
| `logic.foundryIntegration` | `game.nexus.logic.foundryIntegration` | `logic.runtime` | registrada no `init`, resolvida no `ready` |

A integração Foundry da Lógica é uma exceção intencional ao helper `registerService`: seus Hooks são instalados no `ready`, não durante a resolução síncrona geral do `init`.

### Adapters e serviços com lifecycle

Os serviços `audio`, `expressions`, `chat` e `chatComposer` agora integram o grafo do Service Registry e preservam as fachadas públicas existentes. A criação é lazy; `chat` recebe explicitamente `expressions`, `documents` e `audio`, enquanto `chatComposer` recebe `chat`.

O encerramento segue a ordem inversa de dependência: compositor → chat → adapters compartilhados. O serviço de expressões limpa seu cache; chat e compositor removem os Hooks que instalaram. Se outra integração já tiver publicado uma implementação em uma dessas propriedades antes do bootstrap, ela é preservada e publicada no registro, em vez de ser substituída.

O adaptador de transferência da Sidebar já é gerenciado por `library.sidebarTransfer`, descrito na seção 6.5.

## 3. Correção aplicada: dependência explícita da Biblioteca

Antes desta alteração, a factory de `library.modules` lia `game.nexus.library.transfers` diretamente, mas declarava somente `library.registry` como dependência. A resolução funcionava por efeito colateral do accessor da fachada, porém o grafo não representava toda a relação entre os serviços.

A factory agora recebe ambos os serviços por injeção:

- `library.registry` → `library.modules`;
- `library.transfers` → `library.modules`.

Isso torna o grafo verificável, permite detectar ciclos reais e garante que o Service Registry conheça a ordem de inicialização/encerramento.

Também foi adicionado `dispose()` ao registro de módulos da Biblioteca. O encerramento remove os módulos em ordem reversa e executa os disposers de provedores e adaptadores de transferência, evitando deixar registros ativos depois do encerramento do serviço.

A fachada pública `game.nexus.library.modules` e os métodos de registro continuam iguais. Nenhum ID persistido, formato de card, provider ou adapter foi renomeado.

## 4. Contratos de eventos

O contrato compartilhado existente é `scripts/core/logic-events.js`:

- `INTERACTION_EVENTS`: eventos de interação de componentes;
- `INTERACTION_MODIFIERS`: modificadores de entrada;
- `INTERACTION_ACTIONS`: operações suportadas;
- `INTERACTION_OPERATORS`: operadores de condição;
- `FOUNDRY_LOGIC_EVENTS`: eventos de documentos e combate do Foundry.

Os módulos legados reexportam os identificadores existentes. Não foram criados nomes substitutos nem renomeados eventos persistidos. A próxima etapa é inventariar emissores e consumidores por evento antes de acrescentar novos contratos.

### Mapeamento Foundry → Lógica confirmado

O adaptador `foundry-logic-integration.js` registra 15 Hooks e os converte para os IDs estáveis abaixo:

| Hook Foundry | Evento NEXUS |
|---|---|
| `createActor` / `updateActor` / `deleteActor` | `actor.created` / `actor.updated` / `actor.deleted` |
| `createItem` / `updateItem` / `deleteItem` | `item.created` / `item.updated` / `item.deleted` |
| `createToken` / `updateToken` / `deleteToken` | `token.created` / `token.updated` / `token.deleted` |
| `createCombat` / `updateCombat` / `deleteCombat` | `combat.created` / `combat.updated` / `combat.deleted` |
| `combatStart` / `combatRound` / `combatTurn` | `combat.started` / `combat.round` / `combat.turn` |

O arquivo `tests/foundry-logic-integration.test.mjs` já valida o reconhecimento dos eventos nos schemas e o despacho de atualização de Actor. Esta etapa acrescenta um teste comportamental que emite os 15 Hooks e verifica a correspondência completa, inclusive ordem e IDs. O bridge mantém a instalação idempotente, a remoção dos Hooks e as proteções de reentrada/encadeamento já existentes.


## 5. Consumidores e acoplamentos observados

### Ficha principal

`scripts/sheets/actor-sheet-v1.0.0.js` já delega partes importantes para módulos separados, incluindo:

- tipos e modelos de componentes;
- Store e modelos da Biblioteca;
- tema e constantes do Design System;
- janela de painel e foco;
- catálogo e renderização do seletor de propriedades;
- listeners e gravações de propriedades;
- mídia e viewport;
- renderização e interações do Canvas;
- hierarquia e composição de grupos;
- migrações, aliases e merge de layouts;
- perícias, schema de propriedades, caminhos e motor de fórmulas;
- interações e compartilhamento.

A fachada ainda importa diretamente várias implementações internas. Isso é um hotspot confirmado, mas não é motivo para extração automática: cada import precisa ser classificado como contrato estável, helper puro ou responsabilidade que deve migrar para serviço.

### Listeners da ficha

`actor-sheet-listeners.js` já delega subdomínios de valores, seletor, aliases, perícias e recursos para listeners especializados. Ainda coordena operações da Biblioteca e integrações com Canvas/Actor. A ordem dos eventos e o ownership do cleanup precisam ser preservados.

### Canvas

`canvas-interactions.js` consome geometria pura, hierarquia de grupos, escopo de listeners, menu contextual e payload de transferência. A ficha continua sendo responsável por invocar o controlador e fornecer dependências explícitas.

### Biblioteca

`scripts/library/library-application.js` é uma ApplicationV2 independente. Consome serviços/registries e módulos especializados; a ficha atua como adaptador de destino, não como dona do catálogo.

**Limite do inventário:** este mapa registra o bootstrap e os consumidores diretos confirmados nas fachadas principais. Não declara uma busca exaustiva de cada referência em todos os arquivos. A migração de qualquer contrato deve incluir a verificação de referências, leitores, escritores e testes do domínio correspondente.

## 6. Cobertura automatizada do Service Registry

O arquivo `tests/service-registry.test.mjs` já cobre:

- resolução lazy e instância compartilhada;
- deduplicação de resolução concorrente;
- dependências e ordem de criação;
- ciclos na resolução assíncrona;
- falha de factory e nova tentativa;
- publicação idempotente e colisões;
- encerramento reverso e idempotente;
- resolução síncrona e rejeição de factory assíncrona;
- encerramento enquanto uma factory está pendente;
- cleanup assíncrono;
- accessors de fachada e override anterior à resolução.

Esta etapa acrescenta cobertura explícita para `initializeSync` e ciclos na resolução síncrona. Os testes de integração da Biblioteca verificam que o bootstrap declara as duas dependências e que o encerramento do registro remove provedores e adaptadores em ordem reversa.

O runner `tests/run-all.mjs` descobre automaticamente os arquivos `.mjs`; não é necessário manter uma lista manual de testes.

## 6.1. Fluxo de propriedades confirmado para a próxima fase

A leitura do código mostra que o domínio de propriedades ainda não está concentrado em uma única API pública. Os papéis atuais são diferentes e precisam continuar distintos:

| Camada | Responsabilidade confirmada | Consumidores observados |
|---|---|---|
| `property-schema.js` | Schema canônico NEXUS, metadados e resolução de valores de regra-base por Actor/caminho | `actor-sheet-v1.0.0.js` importa `getNexusRulebookPropertyValue` e o usa em `resolveNexusBinding` |
| `property-registry.js` | Read model imutável: normaliza e combina definições Core, nativas, personalizadas e externas | `property-catalog.js` |
| `property-catalog.js` | Constrói árvore/lista para o seletor; cria um registry para organizar as opções, sem persistir Actor | Ficha e listeners do seletor |
| `actor-aliases.js` | Normalização de aliases, chaves seguras, valores personalizados, migração de chaves e referências de layout | Ficha e `actor-alias-listeners.js` |
| `actor-property-writes.js` | Serialização das gravações por Actor e persistência de expressões de propriedade | Ficha, listener de valores e listener de aliases |
| `actor-property-value-listeners.js` | Coordena edição de valores/fórmulas; utiliza a fila serializada e operações `Actor.update` | Chamado pelo controlador geral de listeners |
| `actor-property-picker-listeners.js` | UI do autocomplete/seletor; recebe catálogo e definições por dependências injetadas | Chamado pelo controlador geral de listeners |
| `actor-sheet-resource-listeners.js` | Interação de sliders/barras no modo de jogo; delega persistência ao fluxo da ficha | Chamado pelo controlador geral de listeners |

### Leitura e escrita não são a mesma operação

- A leitura da ficha passa por `resolveNexusBinding`, que combina caminhos normalizados, propriedades do schema, expressões, aliases e alguns valores virtuais do Actor/Token.
- O `property-registry.js` não é o leitor final do valor mecânico; é um catálogo imutável de definições/metadados.
- O seletor monta seu catálogo com `buildPropertyPickerCatalog`, que combina definições Core, nativas, aliases e caminhos externos.
- A escrita de valores utiliza `serializeActorPropertyWrite` para serializar operações por Actor; os listeners ainda executam operações `Actor.update` para caminhos específicos.
- `writePropertyExpression` grava expressões na flag `nexus.propertyExpressions`; isso não substitui a gravação dos valores mecânicos.
- A fila em memória é por Actor e por cliente; não é um lock distribuído entre usuários.

**Consequência para a Fase 2:** não criar uma API genérica de leitura/gravação que apenas encapsule chamadas atuais sem resolver ownership. Primeiro definir contratos separados para descrição/resolução, leitura de valor, validação de gravação e persistência serializada. A fachada futura deve compor as implementações existentes, não copiar schemas, aliases ou dados.

## 6.2. Validação automatizada desta etapa

No commit `1d15c65501c37c7f99cdfea64b41a598bdc90495`, o workflow `Validate NEXUS` concluiu com sucesso:

- Sintaxe: 97/97 arquivos JavaScript.
- Suíte: 86/86 arquivos de teste.
- Execução: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47437532076

A aprovação cobre os gates automatizados do repositório. Não substitui a validação de inicialização, janela, foco, transferências e múltiplas fichas em uma instância real do Foundry VTT 14.360.

## 7. Pendências antes de encerrar a Fase 1

1. Inventário estático dos consumidores/imports por domínio concluído; manter atualizado durante as próximas fases.
2. Contratos de propriedades delimitados; implementar a fachada pública após extrair a resolução completa de valores da ficha, sem criar um segundo registry.
3. Adapters `audio`, `expressions`, `chat` e `chatComposer` migrados; falta validar o lifecycle real em Foundry V14.360.
4. Contratos de eventos mapeados e dependência da UI em relação aos adapters removida.
5. CI automatizada executada e aprovada nos commits registrados.
6. Validar inicialização, abertura da Biblioteca, integração de transferências, chat, foco e encerramento em Foundry V14.360.

A Fase 1 está concluída no trabalho estático e automatizado. A validação funcional em Foundry V14.360 continua como gate manual antes de declarar a modernização funcionalmente validada.


## 6.3. Consistência do índice do Property Registry

A revisão do read model identificou um caso em que uma definição de origem posterior substituía outra no mesmo caminho, mas o índice por ID ainda mantinha a referência à definição anterior. Assim, getById() podia divergir de getByPath() e resolve().

A correção remove do índice o ID anterior somente quando ele ainda aponta para a definição substituída. A identidade Core continua prevalecendo sobre definições nativas e personalizadas; a precedência e a normalização de caminhos não foram alteradas.

O novo arquivo tests/property-registry.test.mjs cobre:
- substituição de definição nativa por personalizada e remoção do ID obsoleto;
- preservação de identidade e metadados Core;
- normalização de caminhos e aliases legados;
- rejeição de segmentos inseguros.

No commit e7429f656c64b77c168783d297dda06d071b6793, a CI concluiu com sucesso:
- Suíte: 87/87 arquivos de teste.
- Pacote Foundry: validação e build aprovados.
- Execução de regressões: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47440737650
- Validação/build do pacote: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47440737672

A falha observada no commit imediatamente anterior foi o resultado esperado do teste de regressão antes da correção; o commit seguinte passou com a implementação aplicada.


## 6.4. Contratos de leitura e gravação — linha de base

Antes de introduzir uma fachada pública de propriedades, foram adicionados testes de contrato para os comportamentos já existentes:

- A leitura do schema distingue valor zero, booleano false, string vazia e propriedade ausente.
- A fila de gravação serializa operações do mesmo Actor na ordem solicitada.
- Actors diferentes mantêm filas independentes.
- Uma gravação rejeitada não impede a próxima operação daquele Actor.
- A gravação de expressões clona os dados atuais, preserva caminhos irmãos e remove somente a expressão solicitada quando recebe null.

Esses testes não declaram que existe uma API única de propriedades. Eles fixam semânticas que a futura fachada deverá preservar. A leitura canônica do schema, a resolução completa da ficha (incluindo expressões e aliases), o read model de definições e a persistência continuam sendo responsabilidades distintas.

A atualização otimista da interface também não foi introduzida nesta etapa: o listener atual confirma no evento change e atualiza os componentes após a persistência. Mudar para apresentação imediata exige política explícita de rollback/reconciliação e teste de interação no Foundry, não apenas alterar o momento de Actor.update.

No commit 4eb7de817bbd0f79d91e589fe051aa9a3b0c6abf:
- Suíte: 89/89 arquivos de teste aprovados.
- Validação do pacote Foundry e build: sucesso.
- CI: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47441215786
- Validação/build: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47441225622

### Limite do teste funcional local

O Foundry Testing Bridge existente é um harness Playwright local: exige Foundry V14 acessível no mesmo computador, sistema NEXUS instalado, mundo descartável, acesso GM e sessão preparada manualmente. Não é um executor remoto e não foi executado nesta sessão. Portanto, abertura real da ficha, interação do Canvas, Biblioteca e ciclo de vida das janelas continuam como validação manual pendente.


## 6.5. Transferência da Biblioteca para a sidebar — ciclo de vida explícito

O instalador de destinos nativos do Foundry (`installFoundrySidebarTransfer`) adiciona três listeners delegados ao documento: `dragover`, `dragleave` e `drop`. Antes desta etapa, o bootstrap chamava o instalador diretamente e descartava a função de cleanup retornada.

A instalação agora pertence ao serviço `library.sidebarTransfer`:
- depende explicitamente de `documents` e recebe o bridge pela factory;
- permanece eager durante `init`, pois os destinos precisam estar ativos antes de qualquer arrasto do usuário;
- publica a mesma funcionalidade na fachada aditiva `game.nexus.library.sidebarTransfer`;
- envolve o cleanup retornado pelo instalador em `dispose`, para que o Service Registry remova os listeners ao encerrar o serviço/registro.

A dependência declarada faz o encerramento reverso do registro remover o destino de sidebar antes do bridge de documentos. O comportamento de importação, os seletores nativos, os tipos aceitos e as notificações não foram alterados.

### Revisão e validação

- O teste existente `tests/foundry-sidebar-transfer.test.mjs` verifica que os três listeners são removidos pelo cleanup do adaptador.
- `tests/bootstrap-lazy-services-contract.test.mjs` agora verifica o registro do serviço, a injeção de `documents`, a declaração da dependência e a exposição do cleanup.
- Commit de implementação: `ed523c88e1139f3841532470e3d194ee05fbfa90`.
- HEAD validado: `dbb1a9f2f0a10375fa464566568967e57f8ff517`.
- Suíte: 89/89 arquivos de teste aprovados; validação e build do pacote Foundry aprovados.
- CI: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47441994273
- Pacote: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47441994301

A validação confirma a integração e o cleanup automatizado. Não comprova, por si só, a interação visual de arrastar/soltar em uma sessão real do Foundry V14.360.


## 6.6. Chat, expressões e áudio — integração ao Service Registry

A migração dos quatro adapters conclui a decisão arquitetural do item 3 da Fase 1:

- `audio` e `expressions` são resolvidos sob demanda;
- `chat` declara dependências explícitas em `expressions`, `documents` e `audio`;
- `chatComposer` declara dependência em `chat`;
- as propriedades públicas `game.nexus.audio`, `game.nexus.expressions`, `game.nexus.chat` e `game.nexus.chatComposer` permanecem com o mesmo formato e nomes;
- o helper de registro publica uma implementação preexistente antes de definir o accessor, preservando overrides de módulos/integradores;
- o cache de expressões é limpo no encerramento; os serviços de chat e compositor usam seus métodos `destroy()` para remover Hooks.

Nenhuma lógica de renderização, envio de mensagem, avaliação de expressão, permissões UUID ou controle de Playlist foi alterada. O trabalho é restrito à composição e ao lifecycle dos serviços.

O teste `tests/bootstrap-lazy-services-contract.test.mjs` verifica a declaração das dependências, a resolução lazy, a preservação das fachadas e a publicação de overrides preexistentes. Os testes `nexus-chat-service.test.mjs` e `nexus-chat-composer.test.mjs` também verificam a remoção dos listeners DOM, a liberação dos marcadores de vínculo, a remoção do painel e o cleanup dos Hooks.

No commit `573889faced90f5ea684bdcd3956c4b21480d885`, a CI `Validate NEXUS` concluiu com sucesso (90/90 arquivos de teste, sintaxe e pacote aprovados): https://api.github.com/repos/yottastrofficial-boop/Nexus/actions/runs/47442354464

A criação lazy reduz trabalho no `init`, mas a abertura do chat e o teardown de Hooks ainda precisam ser observados em Foundry V14.360.


## 6.7. Contratos de eventos — emissores, consumidores e IDs

Os identificadores de eventos são mantidos em `scripts/core/logic-events.js`, sem depender de Foundry nem da interface. Existem dois conjuntos distintos:

**Eventos de interação** — 15 IDs destinados a gatilhos de interface: `click`, `doubleClick`, `rightClick`, `middleClick`, `pointerDown`, `pointerUp`, `hold`, `hover`, `change`, `submit`, `focus`, `blur`, `keyDown`, `keyUp` e `interact`.

- Definição: `logic-events.js`.
- Consumo/normalização: `interactions.js`.
- Validação dos schemas: `logic-schemas.js`.
- Seleção no editor: `library/logic-editors.js`.
- Testes: `logic-schemas.test.mjs`, `logic-editors.test.mjs`.

**Eventos de ciclo de vida do Foundry** — 15 IDs:
- `actor.created` ← `createActor`
- `actor.updated` ← `updateActor`
- `actor.deleted` ← `deleteActor`
- `item.created` ← `createItem`
- `item.updated` ← `updateItem`
- `item.deleted` ← `deleteItem`
- `token.created` ← `createToken`
- `token.updated` ← `updateToken`
- `token.deleted` ← `deleteToken`
- `combat.created` ← `createCombat`
- `combat.updated` ← `updateCombat`
- `combat.deleted` ← `deleteCombat`
- `combat.started` ← `combatStart`
- `combat.round` ← `combatRound`
- `combat.turn` ← `combatTurn`

O adapter `foundry-logic-integration.js` é o emissor desses eventos: escuta os 15 Hooks, constrói o contexto com documento, Actor, snapshot de alterações/opções e usuário, e despacha para o runtime. A execução de eventos de documento é restrita ao GM ativo; há proteção contra reentrada por documento/evento e limite de profundidade encadeada. O cleanup remove cada Hook inscrito.

O schema consome os mesmos IDs para validar comportamentos; o editor apenas os apresenta. A UI não deve importar o adapter Foundry para obter nomes de eventos. Essa dependência foi removida: `logic-editors.js` agora importa ambos os conjuntos diretamente de `logic-events.js`. Os IDs não foram renomeados nem alterados.

A cobertura existente verifica os 15 eventos reconhecidos, os 15 Hooks registrados, o dispatch, a restrição ao GM e o cleanup. A mudança de import do editor possui teste de contrato para impedir regressão de dependência.

## 6.8. Inventário de propriedades e contratos de ownership

O inventário dos 96 módulos JavaScript de `scripts/` identificou as seguintes fronteiras:

| Módulo | Responsabilidade que mantém | Consumidores diretos relevantes |
|---|---|---|
| `property-schema.js` | Definições canônicas do livro de regras e leitura canônica de propriedades do Actor | `property-catalog.js`, `migration-manager.js`, `actor-sheet-v1.0.0.js` |
| `property-registry.js` | Read model indexado por caminho e ID; não persiste dados do Actor | `property-catalog.js` |
| `property-catalog.js` | Projeção de definições para busca/autocomplete e picker | `actor-sheet-v1.0.0.js`; listeners recebem a função por injeção |
| `property-paths.js` | Normalização de caminhos e identificadores de fórmulas | `interactions.js`, `actor-sheet-v1.0.0.js`; listeners recebem funções por injeção |
| `actor-aliases.js` | Normalização, cópia, leitura e migração de aliases personalizados | `migration-manager.js`, `actor-sheet-v1.0.0.js`, `actor-alias-listeners.js` |
| `actor-property-writes.js` | Serialização local de gravações por Actor e persistência de expressões | `actor-sheet-v1.0.0.js`, `actor-sheet-listeners.js`, `actor-property-value-listeners.js`, `actor-alias-listeners.js` |
| `skills.js` | Definições e cálculos de atributos/perícias | `property-schema.js`, `property-paths.js`, `property-catalog.js`, `migration-manager.js`, `interactions.js`, ficha e listeners por injeção |
| `formula-engine.js` | Parser e avaliador seguro de fórmulas/expressões | `skills.js`, `interactions.js`, `logic-schemas.js`, `foundry-logic-integration.js`, ficha |
| `actor-sheet-v1.0.0.js` | Composição da ficha; hoje concentra a resolução completa de valores, fórmulas, aliases e apresentação | Consumidor principal dos módulos de propriedades |
| Listeners da ficha | Eventos de UI e coordenação de persistência | Recebem parte dos resolvers/catálogos por injeção; os listeners de gravação ainda importam o serializador diretamente |

**Ownership decidido:**

- O schema é a fonte canônica das definições do livro de regras; não deve ser reconstruído no registry ou no catálogo.
- O registry é um índice/read model de definições, não um segundo armazenamento de propriedades.
- O catálogo é uma projeção de UI, não autoridade de dados.
- Aliases personalizados são dados do Actor e não devem ser promovidos ao schema canônico.
- O serializador de gravação é a fronteira de concorrência local por Actor; não é lock entre clientes.
- A leitura completa da ficha inclui contexto do Actor, valores derivados, expressões e aliases. Parte dessa resolução ainda está encapsulada em `actor-sheet-v1.0.0.js`; portanto, uma fachada pública não deve fingir que `getNexusRulebookPropertyValue` substitui essa resolução.

**Contrato da fachada futura `game.nexus.properties`:**

1. Expor separadamente schema/definições, consulta do registry, catálogo, resolução de valor e gravação.
2. Manter a distinção entre leitura canônica de schema e leitura contextual da ficha.
3. Delegar ao registry, catálogo, aliases e serializador existentes; não duplicar estruturas nem criar um segundo índice.
4. Preservar semânticas de `0`, `false`, string vazia, ausência, precedência de aliases e fila de gravação por Actor.
5. Só publicar `read` contextual depois de extrair e testar a resolução completa atualmente pertencente à ficha; não criar um getter parcial com o mesmo nome.

A fachada ainda não foi publicada. A extração do resolver e a migração gradual dos consumidores pertencem à Fase 2; não serão antecipadas com uma API de fachada que apenas renomeie imports.


## 6.9. Teardown de chat e compositor — listeners e interface

A revisão do ciclo de vida encontrou dois recursos que não eram cobertos pelo cleanup anterior:

- O serviço de chat removia os Hooks do Foundry, mas os listeners `click` delegados diretamente aos elementos das mensagens continuavam vinculados.
- O compositor removia o Hook `renderChatLog`, mas deixava o painel inserido no formulário nativo, mantendo a interface e as closures do serviço acessíveis.

As correções agora fazem o serviço de chat registrar os listeners DOM junto ao mesmo conjunto de disposers dos Hooks. O encerramento remove os listeners e libera os marcadores `data` usados para evitar vínculos duplicados. Isso permite que uma nova instância do serviço vincule novamente o mesmo elemento, se necessário.

O compositor mantém referência aos painéis que montou. Seu `destroy()` remove o Hook, remove todos os painéis ainda montados e limpa o conjunto de referências. Os listeners internos dos controles deixam de permanecer acessíveis junto com o painel removido.

Também foi explicitado `documentRef` como dependência opcional do serviço de chat, com fallback para `globalThis.document`, pois a atualização de referências pode precisar criar uma miniatura quando a mensagem ainda não contém uma imagem.

### Testes e validação

- `tests/nexus-chat-service.test.mjs`: confirma que a vinculação é idempotente e que o encerramento remove os dois listeners delegados e libera seus marcadores.
- `tests/nexus-chat-composer.test.mjs`: confirma que o encerramento remove o painel montado e o Hook `renderChatLog`.
- HEAD validado: `a4bde092234da9665b41d2c9c1ef5b3e0d7314f7`.
- Suíte: 89/89 arquivos de teste aprovados.
- Validação e build do pacote Foundry: sucesso; etapa de release ignorada por se tratar de PR.
- CI: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47443371580
- Pacote: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47443371783

A cobertura confirma o teardown em testes isolados. A montagem/desmontagem visual e o ciclo de vida real do ChatLog ainda precisam ser observados em Foundry VTT 14.360.


## 6.10. Hardening da persistência de expressões de propriedades

A revisão de `actor-property-writes.js` identificou que `writePropertyExpression` clonava os dados antes de persistir, mas aceitava qualquer caminho recebido. Isso deixava a função menos restritiva que os normalizadores de caminhos usados pelo restante do domínio e permitia tentar gravar segmentos reservados como `__proto__`, `prototype` e `constructor`.

A função agora:
- valida o Actor e a disponibilidade de `setFlag`;
- aceita somente caminhos hierárquicos com segmentos iniciados por letra e compostos por letras, números, `_` ou `-`;
- rejeita caminhos vazios, maiores que 300 caracteres e segmentos reservados;
- preserva o clone do armazenamento atual antes da alteração;
- não substitui silenciosamente um valor escalar/array intermediário por um objeto ao gravar um caminho descendente;
- mantém o limite de 500 caracteres para a expressão e a semântica de `null` para remover somente a expressão solicitada.

A validação foi mantida na fronteira de persistência, além da validação existente no listener. Isso protege também chamadas futuras que não passem pela interface da ficha. A gravação continua sendo serializada pelo chamador no fluxo atual; esta mudança não cria uma segunda fila nem altera o ownership da concorrência.

### Testes e validação

- `tests/actor-property-writes.test.mjs` cobre caminhos vazios, inválidos, excessivamente longos e segmentos reservados.
- O teste também confirma que um caminho conflitante não sobrescreve um valor intermediário nem persiste dados parciais.
- HEAD: `aba223d726442c877cc7d20b65a3d022efc995f3`.
- Sintaxe: 97/97 arquivos JavaScript aprovados.
- Suíte: 89/89 arquivos de teste aprovados.
- Workflow de regressão: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47446048148
- Validação e build do pacote: sucesso; release ignorada por se tratar de PR: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47446054569

A validação automatizada não substitui o teste de gravação/remoção de fórmulas em um Actor real no Foundry VTT 14.360.


## 6.11. Extração do resolver contextual de propriedades

A resolução contextual completa de valores estava concentrada em `actor-sheet-v1.0.0.js`. Ela combina responsabilidades que precisam permanecer distintas, mas que podem ser compostas fora da classe da ficha:

- normalização de caminhos e identificadores;
- avaliação segura de expressões;
- leitura do schema canônico;
- aliases nativos e personalizados;
- dados virtuais do Actor/Token;
- expressões persistidas em flags do Actor.

A função foi extraída para `scripts/core/property-resolver.js` como `createNexusPropertyResolver`. O módulo recebe essas capacidades por injeção explícita e retorna `resolve(actor, expression, depth)`. Ele não cria schema, registry, catálogo, cache, armazenamento ou fila de gravação.

A ficha mantém sua função local `resolveNexusBinding` como referência de compatibilidade interna, agora delegada ao resolver extraído. Assim, os consumidores atuais não precisam ser migrados todos de uma vez e o formato dos resultados continua preservado: valor, caminho, origem física, alias, estado virtual, somente leitura e expressão aplicada.

A extração também preserva:
- o limite de profundidade de resolução;
- o tratamento de valores válidos como `0`, `false` e string vazia;
- os caminhos virtuais de retrato, token e moldura;
- a precedência do schema canônico antes dos aliases;
- a leitura de expressões persistidas e a avaliação contextual de aliases.

### Testes e limites

`tests/property-resolver.test.mjs` cobre leitura comum, valor zero do schema, alias booleano `false`, expressão persistida e interpolação explícita, expressão do nome do Actor, precedência do schema, alias com destino físico, fallback de `exib` para `exibicao`, caminhos virtuais, IDs somente leitura, caminhos inválidos e limite de profundidade.

Os testes unitários isolados cobrem os principais ramos do resolver extraído, mas ainda não substituem a comparação funcional de uma matriz ampla de propriedades/aliases com a ficha no Foundry. Próxima etapa: testar mais combinações reais de aliases nativos/personalizados e caminhos legados, então publicar `game.nexus.properties` como composição dos módulos existentes, sem duplicar suas responsabilidades.


### Validação automatizada da extração

- HEAD de código validado: `6260e06ade9539d46a715b329bc77d44713bf2e7`.
- Sintaxe: 98/98 arquivos JavaScript aprovados.
- Suíte: 90/90 arquivos de teste aprovados.
- CI: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47446957294
- Validação e build do pacote Foundry: sucesso; release ignorada por se tratar de PR: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47446957363

Os testes automatizados aprovam a extração e a validação estática do pacote. Ainda falta executar os casos de paridade no Foundry V14.360, sobretudo combinações de aliases, caminhos legados, fórmulas, propriedades virtuais e gravação/reabertura de expressões.


## 6.12. Extração e cobertura da resolução de caminhos de aliases

A resolução de caminhos de aliases também estava embutida na ficha. A regra foi movida para `resolveActorAliasPath()`, em `scripts/core/actor-aliases.js`, mantendo a ficha como compositora: ela continua obtendo as definições nativas e personalizadas existentes e injeta o normalizador canônico de caminhos e o leitor de propriedades.

O helper não mantém definições, cache ou dados. Ele apenas converte um caminho consultado no destino físico ou no sufixo virtual correspondente. Foram preservadas as regras de:
- atributos cujo destino é um objeto com `value`, sem substituir o objeto inteiro;
- atributos armazenados como escalares;
- campos de metadados de atributos e recursos, que permanecem virtuais;
- recursos com campos físicos `value` e `max`, além do caminho de percentual;
- aliases personalizados sem destino físico;
- chaves legadas, normalizadas com a mesma função canônica antes da comparação.

A extração revelou e corrigiu um detalhe importante: o sufixo do caminho precisava remover corretamente o separador inicial. A cobertura também confirmou que chaves legadas singulares, como `attribute.*`, devem ser normalizadas antes da comparação com caminhos canônicos plurais, como `attributes.*`. Sem isso, um alias podia deixar de corresponder embora a entrada já fosse normalizada.

### Testes e validação

- Novo arquivo `tests/actor-alias-path.test.mjs`: nove cenários para destinos de atributos/recursos, metadados virtuais, aliases personalizados, chaves legadas e dependências obrigatórias.
- `tests/validate-package.mjs` passou a verificar a implementação extraída em `actor-aliases.js`, em vez de exigir que a lógica permaneça dentro da ficha.
- HEAD validado: `de2c4fcb08b4cbc64fea9e02509cd1773f0216f4`.
- Sintaxe: 98/98 arquivos JavaScript aprovados.
- Suíte: 91/91 arquivos de teste aprovados.
- CI: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47453498968
- Validação e build do pacote Foundry: sucesso; release ignorada por se tratar de PR: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47453498938

A validação automatizada confirma a extração e os contratos unitários. A comparação final de aliases com Actors reais, dados legados de campanhas e edição/reabertura de propriedades continua pendente no Foundry VTT 14.360.


## 6.13. Leitura de dados personalizados com fallback de chave legada

A revisão de integração entre o resolver contextual e `actor-aliases.js` encontrou uma divergência: o resolver consultava diretamente `customData` pelo caminho canônico, enquanto o domínio de aliases já oferecia `getActorAliasCustomValue()` para localizar o payload pela chave atual ou por uma chave legada preservada após conflito de migração.

Isso significava que um alias cuja definição já havia sido renomeada, mas cujo payload antigo precisou permanecer no caminho legado para evitar sobrescrita, podia ser encontrado como definição e ainda assim retornar valor ausente.

O resolver agora recebe `getCustomAliasValue` como dependência explícita. A ficha compõe essa dependência com `getActorAliasCustomValue(getCustomAliasData(actor), alias)`; o resolver aplica o sufixo solicitado ao payload retornado. Dessa forma, a regra de fallback permanece centralizada no módulo de aliases, sem duplicação de leitura de chaves legadas.

A alteração mantém a distinção entre:
- localizar o payload da definição pelo caminho canônico ou legado;
- selecionar o campo solicitado (`value`, `max`, `exibicao` etc.);
- avaliar fórmulas de aliases quando a definição declara modo de cálculo por fórmula.

### Testes e validação

- `tests/property-resolver.test.mjs` cobre payload legado com valor zero e leitura de campo de um alias do tipo recurso.
- HEAD de código validado: `35fdb882b778f3b3f546c68b45f1f9d29d26a630`.
- Sintaxe: 98/98 arquivos JavaScript aprovados.
- Suíte: 91/91 arquivos de teste aprovados.
- CI: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47453792184
- Validação e build do pacote Foundry: sucesso; release ignorada por se tratar de PR: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47453798595

A leitura de payloads legados está coberta por testes unitários com a função canônica de acesso. Ainda falta validar o caso de conflito de migração em Actors reais no Foundry VTT 14.360.


## 6.14. Provedor de definições de propriedades por Actor

A ficha concentrava a montagem das definições nativas, a descoberta de propriedades escalares adicionais em `actor.system`, a normalização dos aliases do Actor e a leitura do payload personalizado. Essa lógica foi extraída para `scripts/core/actor-property-definitions.js`, por meio de `createActorPropertyDefinitionProvider()`.

O provedor recebe suas dependências de domínio por injeção:
- definições do schema oficial;
- catálogo de perícias e atributos;
- scanner de caminhos do Actor e leitor de caminhos;
- normalizador de aliases e validador de chaves.

O provedor entrega quatro operações de leitura/controle:
- `getNativePropertyDefinitions(actor)`: monta definições do schema Core com os overrides nativos já salvos e descobre propriedades escalares adicionais do Actor;
- `getAliasDefinitions(actor)`: normaliza aliases salvos, elimina chaves duplicadas e ordena os caminhos mais específicos primeiro;
- `getCustomAliasData(actor)`: lê o flag existente `nexus.customData`;
- `invalidateNativePropertyCache(actor)` e `invalidateAliasDefinitionCache(actor)`: invalidam apenas o cache da fonte correspondente.

### Fronteiras preservadas

- O provedor não grava flags, não migra dados e não cria armazenamento alternativo.
- `property-schema.js` continua sendo a origem das definições Core.
- `actor-aliases.js` continua sendo a origem da normalização e da leitura de payloads personalizados com fallback legado.
- `property-registry.js` continua responsável pela precedência e pelos índices por ID/caminho.
- `property-catalog.js` continua responsável pela árvore de seleção.
- `property-resolver.js` continua responsável por resolver o valor contextual.
- `actor-property-writes.js` continua responsável pela serialização das gravações.

As propriedades descobertas em `actor.system` permanecem identificadas com `category: "external"` e com a origem compatível já usada pela ficha. O filtro continua excluindo caminhos cobertos pelo Core, estruturas legadas, campos derivados e duplicações conhecidas. A extração não altera IDs, chaves, destinos físicos ou formato dos flags.

A ficha instancia o provedor com as dependências atuais e mantém os mesmos nomes locais consumidos por `_prepareContext`, pelo seletor e pelos listeners. Isso permite extrair o ownership da leitura sem migrar todos os consumidores de uma só vez.

### Testes e validação

- Novo módulo: `scripts/core/actor-property-definitions.js`.
- Novo arquivo: `tests/actor-property-definitions.test.mjs`, com oito cenários para schema Core, propriedades externas escalares, overrides, filtros de caminhos, normalização/deduplicação, cache, invalidação, flags e dependências.
- O validador estático agora verifica o filtro de caminhos legados no módulo extraído, não mais dentro da ficha.
- HEAD de código validado: `6e82d0225cef521c01650c0abff7e6fad6a3fea7`.
- Sintaxe: 99/99 arquivos JavaScript aprovados.
- Suíte: 92/92 arquivos de teste aprovados.
- CI: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47478842241

A extração confirma os contratos unitários e a compatibilidade estática. A cobertura também fixa explicitamente a compatibilidade existente: propriedades descobertas em `actor.system` conservam `origin: "native"` para o registry, enquanto `category: "external"` identifica sua natureza. O build do pacote Foundry passou em https://github.com/yottastrofficial-boop/Nexus/actions/runs/47478842221. Ainda é necessário testar Actors reais com flags antigas, overrides nativos e propriedades externas no Foundry VTT 14.360.


## 6.15. Composição integrada do Actor Property Read Model

Foi adicionado um teste de integração que compõe os módulos reais já extraídos, sem criar um serviço ou armazenamento paralelo:

- `actor-property-definitions.js`: definições Core, aliases e descoberta de propriedades externas;
- `actor-aliases.js`: normalização, resolução de caminhos e fallback de payload legado;
- `property-resolver.js`: resolução contextual dos valores;
- `property-schema.js`: precedência e leitura das propriedades canônicas;
- `property-read-model.js` e `property-registry.js`: composição e indexação por identidade/caminho.

O teste cobre:
- alias nativo de atributo apontando para um objeto físico com `value`;
- alias nativo de recurso apontando para `value/max`;
- alias personalizado cujo payload continua em uma chave legada de `nexus.customData`;
- propriedades externas com `false`, `0`, string vazia e `null`;
- identidade do Actor e ausência de mutação dos dados durante a composição.

O catálogo e o avaliador de expressões permanecem substituídos por doubles simples neste teste. Portanto, ele valida a integração dos contratos de propriedade, não a execução do editor visual nem a avaliação completa de fórmulas.

### Testes e validação

- Novo arquivo: `tests/property-read-model-integration.test.mjs`.
- Workflow `Validate NEXUS`: sucesso no commit `15bb441ced5746b67db57c6203328e0d5af709aa`: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47487657323
- Workflow `Validate and Release`: validação do pacote e build concluídos com sucesso; etapa de release ignorada por se tratar de PR: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47487660835

A matriz integrada reduz o risco de divergência entre os módulos extraídos, mas ainda não valida o comportamento com Actors reais no Foundry VTT 14.360.

### Revisão dos sufixos de alias e destinos de gravação

A revisão separou os sufixos em três grupos:

- `name`, `exib`/`exibicao`, `checkbonus` e `roll`: metadados armazenados no payload existente de `nexus.customData` quando o alias não possui destino físico para esses campos. O sufixo curto `exib` continua sendo persistido como `exibicao` por compatibilidade.
- `value` e `max`: valores mecânicos. Para aliases com destino físico, a gravação aponta ao membro correspondente do objeto; para aliases personalizados, aponta ao campo correspondente no payload do alias.
- `percentage`: valor derivado de `value/max`. Não é um destino de gravação. O resolver agora o calcula para aliases personalizados e nativos e o identifica como virtual e somente leitura. Máximo ausente, não numérico ou menor/igual a zero produz `null`, sem tentar substituir o objeto do recurso.

A fila `serializeActorPropertyWrite` continua sendo a fronteira de serialização. O Read Model apenas descreve o destino; ele não persiste nem altera o Actor.

### Testes e validação

- `tests/property-resolver.test.mjs` cobre percentuais de aliases personalizados e nativos, incluindo máximo inválido.
- `tests/property-read-model.test.mjs` confirma que o percentual derivado recebe destino virtual e somente leitura.

### Próxima etapa

Com a semântica dos sufixos revisada, a próxima etapa é formalizar a API pública como composição das operações existentes de descrição, leitura e gravação serializada. A fachada não deve aceitar gravação em destinos virtuais ou somente leitura e deve preservar as rotas específicas de `Actor.update` e `nexus.customData`.


## 6.16. Fachada pública de propriedades do Actor

A API pública é registrada sob demanda em \`game.nexus.properties\`, usando o Service Registry. Ela compõe o mesmo Read Model e o mesmo resolver contextual usados pela ficha; não mantém um segundo schema, índice ou cache de valores.

Operações expostas:

- \`read(actor, options?)\`: compõe o Read Model atual do Actor.
- \`list(actor, options?)\`: retorna as entradas atuais do Read Model.
- \`catalog(actor, options?)\`: retorna o catálogo de seleção derivado do mesmo conjunto de definições.
- \`describe(actor, path)\`: retorna a definição/destino quando registrado; para caminhos resolvíveis fora do catálogo, retorna uma descrição contextual mínima.
- \`get(actor, path)\`: resolve o valor efetivo sem coerção de tipo.
- \`write(actor, path, value, options?)\`: serializa gravações por Actor. Destinos físicos passam por \`Actor.update\`; aliases sem destino físico preservam o payload em \`nexus.customData\`; fórmulas usam \`writePropertyExpression\`. Propriedades virtuais e somente leitura não aceitam gravação direta.
- \`subscribe(actor, callback)\`: observa atualizações externas do Foundry e gravações feitas pela API, sem notificar duas vezes a mesma gravação da API. Retorna uma função de cleanup.
- \`invalidate(actor)\`: invalida os caches de definições nativas e aliases; o Read Model é recomposto sob demanda.

A gravação de expressões é explícita: \`write(actor, path, expression, { expression: true })\`. A validação de caminhos bloqueia segmentos de protótipo, e a persistência permanece na fila serializada já existente. A fachada emite \`nexusPropertyUpdated\` após a conclusão bem-sucedida.

O seletor de propriedades e o Inspector agora consultam/persistem pelo serviço público, mantendo fallback para a composição e os caminhos de gravação anteriores caso a fachada ainda não esteja disponível durante a inicialização. O Inspector mantém suas validações específicas de tipo, fórmulas, imagens e cores antes de delegar a persistência à API. A ficha também assina as alterações pelo serviço público e remove a inscrição no teardown; gravações feitas pela própria API carregam uma opção de origem para evitar notificações duplicadas entre `updateActor` e `nexusPropertyUpdated`.

### Testes e validação

- Novo módulo: \`scripts/core/actor-property-service.js\`.
- Novo teste: \`tests/actor-property-service.test.mjs\`, cobrindo leitura/descrição, gravação física, aliases personalizados, bloqueio de percentuais, expressões, caminhos inseguros e inscrições/cleanup.
- O validador de pacote verifica o registro lazy, a composição canônica, o uso pelo seletor e a fronteira de gravação serializada.

A API fornece uma fronteira estável para consumidores, mas não substitui o teste de integração no Foundry VTT 14.360 nem comprova reatividade de todos os componentes visuais do Canvas.
