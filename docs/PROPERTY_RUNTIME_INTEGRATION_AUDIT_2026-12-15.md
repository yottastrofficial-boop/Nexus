# Auditoria de integração — Propriedades, Runtime e Fórmulas

**Data:** 2026-12-15  
**Branch:** `refactor/full-codebase-architecture-2026-12`  
**HEAD de referência:** `6cdec184f3087464688efc6166443e30086eef57`  
**PR:** #302 (empilhada sobre #301)

## 1. Objetivo e limites

Esta etapa investiga a integração entre o catálogo de propriedades, a resolução de valores de Actor, os resolvedores de fórmulas e o runtime de lógica.

O objetivo é estabelecer uma fonte coerente de resolução sem reescrever os motores existentes, alterar regras do NEXUS ou modificar dados persistidos.

Este documento é uma auditoria e uma proposta de implementação incremental. Os itens da seção 6 ainda não devem ser tratados como implementados.

## 2. Estado observado no código

### 2.1 Registro e catálogo

- `scripts/core/property-registry.js` implementa `createPropertyRegistry()`, com índices por ID e caminho, precedência de caminhos canônicos e resolução de referências legadas somente quando únicas.
- O registro é um read model imutável de definições. Não lê valores do Actor e não persiste dados.
- `scripts/core/property-catalog.js` constrói o catálogo do seletor a partir das definições do Core, propriedades nativas, aliases e caminhos externos.
- Portanto, o registro atualmente participa diretamente da descoberta e navegação de propriedades, mas não é o resolvedor universal dos valores consumidos pelo runtime.

### 2.2 Definições nativas e valores do livro-base

- `scripts/core/property-schema.js` mantém `NEXUS_RULEBOOK_PROPERTY_DEFINITIONS`, caminhos canônicos, fontes legadas e `getNexusRulebookPropertyValue()`.
- A leitura nativa trata casos específicos: atributos, perícias, recursos, metadados estáticos e caminhos com fontes persistidas legadas.
- O schema distingue propriedades armazenadas e metadados derivados. O Core não deve instalar fórmulas mecânicas padrão onde o contrato define valores armazenados.
- O schema de Actor documentado é a versão 4. Item documents permanecem fora desse registro.

### 2.3 Normalização de caminhos

- `scripts/core/property-paths.js` normaliza prefixos Actor/System, aliases de raiz, chaves antigas de perícias, caminhos agrupados por atributo e atalhos de fórmulas.
- `scripts/core/property-registry.js` possui seu próprio normalizador, mais restrito, voltado à validação de caminhos de definições.
- Os dois normalizadores têm finalidades parcialmente diferentes; não devem ser substituídos um pelo outro sem testes de compatibilidade.

### 2.4 Resolução efetiva na ficha

- `resolveNexusBinding()`, em `scripts/sheets/actor-sheet-v1.0.0.js`, coordena caminhos normalizados, propriedades virtuais do Actor, nome, imagem, metadados do livro-base, expressões persistidas, aliases e dados comuns de `actor.system`.
- O resolvedor também informa metadados necessários à edição, como caminho de origem, estado virtual, leitura e ambiguidade.
- O editor de propriedades já bloqueia gravações quando a resolução de um alias legado é ambígua.
- Essa função é hoje um ponto de integração importante, mas ainda concentra regras de vários domínios.

### 2.5 Fórmulas e runtime

Há mais de um avaliador, com responsabilidades distintas:

- `formula-engine.js`: avaliador síncrono restrito, usado por fórmulas de perícia, expressões da ficha e condições/interações.
- `nexus-expression-engine.js`: parser AST com execução assíncrona e adaptadores explícitos para referências UUID e rolagens, além de interpolação de templates.
- `skills.js`: `evaluateNexusSkillFormula()` usa o avaliador síncrono, mas implementa resolução contextual própria para perícias.
- `logic-runtime.js`: recebe `resolveProperty` por injeção; sem esse adaptador, sua leitura de fallback percorre diretamente o contexto fornecido.

Não há evidência suficiente para concluir que esses motores devam ser fundidos. A necessidade confirmada é compartilhar a semântica de resolução de referências onde os contextos forem compatíveis.

## 3. Divergências e riscos identificados

1. **Registro não é runtime:** a resolução canônica/legada do catálogo não é a mesma operação que resolve o valor efetivo do Actor.
2. **Normalização duplicada:** há normalizadores diferentes em registro, caminhos de fórmulas e ficha. Isso pode ser intencional em parte, mas precisa de contratos e testes explícitos.
3. **Resolução contextual de perícias:** atalhos como `for` são interpretados em relação ao atributo da perícia em `evaluateNexusSkillFormula()`. Essa semântica não pode ser globalizada inadvertidamente.
4. **Propriedades virtuais e persistidas:** caminhos como identidade/token, metadados derivados e expressões em flags não correspondem necessariamente a um campo direto em `system.*`.
5. **Aliases legados:** a precedência canônica e a rejeição de referências ambíguas precisam ser preservadas em todos os consumidores, não apenas no seletor e em partes da ficha.
6. **Runtime desacoplado:** `logic-runtime.js` aceita um resolvedor externo, mas o contrato de integração com propriedades do Actor precisa ser explícito e testado.
7. **Motores diferentes:** a semântica, os limites e os recursos dos dois avaliadores não são idênticos. Uma fusão prematura ampliaria o risco e o escopo da mudança.

## 4. Contrato-alvo proposto

Criar uma camada de resolução de propriedades do Actor, independente da interface, que receba dependências explícitas e retorne um resultado estruturado.

Formato conceitual:

```js
{
  found: true,
  value: 12,
  canonicalPath: "attributes.for.value",
  sourcePath: "attributes.for",
  origin: "core",
  valueType: "number",
  readOnly: false,
  virtual: false,
  ambiguous: false
}
```

O formato é uma proposta de contrato, não uma API já implementada.

Requisitos:

- Normalizar e validar referências sem acessar propriedades perigosas.
- Resolver primeiro caminhos canônicos reconhecidos.
- Preservar os adaptadores específicos de propriedades nativas e virtuais.
- Preservar a compatibilidade de aliases legados únicos.
- Rejeitar referências ambíguas; nunca escolher um destino arbitrariamente.
- Diferenciar ausência de propriedade de valores válidos como `0`, `false` e string vazia.
- Retornar o caminho canônico e o caminho real de origem separadamente.
- Não persistir, migrar ou modificar o Actor durante uma leitura.
- Não executar fórmulas implicitamente apenas porque uma definição foi encontrada.
- Permitir resolução contextual, como atalhos de fórmula específicos de uma perícia.
- Manter permissões e operações de escrita fora da leitura genérica.

O registro de metadados deve continuar separado do resolvedor de valores. O resolvedor poderá consultar o registro, mas não deve transformar o registro em um objeto que também persiste ou executa regras.

## 5. Estratégia para os avaliadores

**Não unificar os parsers nesta etapa.**

Manter inicialmente:

- `formula-engine.js` para expressões síncronas já utilizadas.
- `nexus-expression-engine.js` para expressões AST assíncronas e adaptadores.
- `logic-runtime.js` como executor de fluxos, recebendo o resolvedor por injeção.

A integração deverá fornecer adaptadores de referência para cada motor, compartilhando a resolução de propriedades quando o contexto permitir. Cada motor preservará sua gramática, limites, tratamento de erro e capacidades.

## 6. Sequência de implementação

### Etapa A — Caracterização e testes de contrato

Antes de alterar a resolução:

- Registrar resultados atuais de caminhos canônicos e legados.
- Cobrir propriedades nativas, personalizadas, aliases e propriedades virtuais.
- Cobrir aliases únicos e ambíguos.
- Cobrir valores zero, negativos, booleanos e textos vazios.
- Cobrir fórmulas de perícia com atributo contextual e proficiência.
- Cobrir expressões persistidas e referências desconhecidas.
- Cobrir leituras em paralelo com gravações serializadas sem modificar a política de escrita.

**Gate:** testes de caracterização aprovados sem alteração do comportamento existente.

### Etapa B — Contrato compartilhado de leitura

- Implementar o resolvedor puro/adaptável em módulo Core próprio.
- Injetar fontes de metadados, leitura nativa, aliases e contexto de fórmula.
- Preservar `resolveNexusBinding()` como fachada de compatibilidade durante a migração.
- Não mover a persistência de expressões ou aliases para dentro do resolvedor.

**Gate:** testes unitários do contrato e comparação com os resultados de referência.

### Etapa C — Integração progressiva

- Migrar a leitura de caminhos canônicos da ficha para o contrato compartilhado.
- Integrar o adaptador de fórmula de perícia sem perder a semântica contextual.
- Fornecer adaptador explícito ao `logic-runtime`.
- Avaliar o uso do mesmo contrato pelo motor AST sem impor dependências de Foundry ao parser.

**Gate:** testes de regressão por consumidor e ausência de mudanças nos dados persistidos.

### Etapa D — Dependências e atualização reativa

- Comparar os caminhos declarados nas fórmulas com os caminhos canônicos e de origem retornados pelo resolvedor.
- Preservar a atualização seletiva de componentes.
- Não introduzir polling.
- Não criar grafo global de dependências nesta etapa sem especificação, detecção de ciclos e testes próprios.

**Gate:** alterações em caminhos de origem atualizam os consumidores corretos, sem refresh indiscriminado.

### Etapa E — Remoção de duplicações

Somente após os consumidores terem migrado:

- Identificar normalizadores e resoluções redundantes.
- Manter wrappers públicos e aliases de compatibilidade necessários.
- Remover código duplicado apenas com cobertura equivalente.
- Atualizar documentação e matriz de ownership.

**Gate:** suíte completa, contrato de imports, sintaxe, validação do pacote e CI.

## 7. Matriz mínima de regressão

| Caso | Resultado esperado |
|---|---|
| Caminho canônico existente | Resolve a definição e o valor corretos |
| Caminho legado único | Resolve para a definição canônica |
| Caminho legado ambíguo | Retorna estado ambíguo/sem resolução |
| Valor numérico zero | Preservado como valor existente |
| Valor negativo | Preservado sem coerção para zero |
| Booleano falso | Preservado como valor existente |
| Propriedade virtual | Retorna valor e origem sem persistir |
| Fórmula de perícia | Mantém o atributo contextual correto |
| Propriedade derivada | Mantém leitura e política de edição corretas |
| Expressão inválida | Não substitui silenciosamente o valor válido |
| Caminho perigoso | Rejeitado antes da leitura |
| Atualização concorrente | Não perde gravações independentes |

## 8. Restrições de compatibilidade

- Não alterar a versão do schema de Actor.
- Não renomear caminhos persistidos.
- Não migrar dados como parte de uma leitura.
- Não modificar IDs, flags, layouts, backups ou a fachada pública `game.nexus.*`.
- Não alterar regras mecânicas ou instalar fórmulas padrão.
- Não remover a leitura legada antes de inventariar os consumidores e os dados existentes.
- Não alterar `main`, manifestos ou release durante esta etapa.

## 9. Critério de conclusão

A integração será considerada concluída somente quando catálogo, ficha, fórmulas de perícia e runtime utilizarem contratos compatíveis de resolução, com testes de regressão aprovados e sem divergência de semântica nos caminhos canônicos, aliases e propriedades virtuais.

A homologação no Foundry VTT 14.360 continua obrigatória para os fluxos que dependem de Actor real, permissões, edição e atualização visual.

**Estado desta auditoria:** diagnóstico estático concluído; contrato genérico de leitura implementado e testado em `scripts/core/actor-property-resolver.js`; resolvedor contextual extraído para `scripts/core/property-resolver.js` e integrado à ficha por meio da fachada `resolveNexusBinding()`. A integração com os consumidores de perícia e lógica ainda não foi iniciada. O serviço público de propriedades e o read model também permanecem pendentes.


## 10. Reconciliação com PRs históricas — revisão de 15/12/2026

A revisão de patches identificou uma implementação mais abrangente de propriedades na PR **#209** (`recovery/185-selective-sheet-remaster`), que não deve ser confundida com o contrato genérico introduzido nesta branch.

A PR #209 contém, entre outros arquivos:

- `scripts/core/property-resolver.js`: extração da lógica contextual hoje concentrada em `resolveNexusBinding()`, com injeção das dependências de fórmula, normalização, regra-base, aliases e token.
- `scripts/core/property-read-model.js`: composição de catálogo e valores em um modelo de leitura por Actor.
- `scripts/core/actor-property-service.js`: fachada de leitura, descrição, gravação serializada e assinatura de alterações.
- `scripts/core/actor-property-definitions.js` e testes específicos para definições, leitura, serviço e gravações.
- Integração em `scripts/sheets/actor-sheet-v1.0.0.js` e registro lazy em `game.nexus.properties`.

### Decisão técnica

Não importar a PR #209 inteira: ela também altera Canvas, hierarquia, listeners, lifecycle e transferências, áreas que se sobrepõem a #301/#302 e podem carregar regressões ou versões antigas de arquivos.

Também não substituir mecanicamente `resolveNexusBinding()` por `actor-property-resolver.js`: o contrato genérico atual não implementa, por si só, a semântica contextual da ficha, expressões persistidas, aliases, metadados virtuais ou regras de precedência.

A próxima integração deve comparar e, se os testes confirmarem equivalência, portar seletivamente a extração contextual de #209. O serviço público `game.nexus.properties` deve ser tratado como uma etapa separada, pois acrescenta uma nova API de leitura/gravação/assinatura e exige revisar todos os pontos de escrita e reatividade antes de ser ativado.

### Critérios adicionais antes de adotar o serviço

1. Confirmar que a escrita física continua usando a fila por Actor e as APIs de atualização do Foundry.
2. Confirmar que aliases personalizados continuam gravando em `flags.nexus.customData`, sem criar caminhos concorrentes em `system.*`.
3. Confirmar que propriedades virtuais com origem física mantêm a política de edição correta.
4. Confirmar que fórmulas e propriedades somente leitura não podem ser gravadas como valores físicos.
5. Confirmar que as assinaturas não duplicam eventos emitidos por `Actor.update`.
6. Confirmar compatibilidade da fachada `game.nexus.*` e ausência de alteração em flags, IDs e schema.
7. Executar a suíte completa e homologar em mundo descartável no Foundry 14.360.

**Conclusão da revisão:** #209 é uma fonte relevante para recuperar uma arquitetura de propriedades mais completa, mas ainda não foi incorporada à branch #302. O resolvedor genérico atual permanece isolado. Não declarar a integração de propriedades concluída até os gates acima passarem.


## 11. Atualização de execução — extração contextual

Na branch `refactor/full-codebase-architecture-2026-12`:

- `resolveNexusBinding` foi preservado como variável/fachada de compatibilidade.
- A implementação contextual foi extraída para `scripts/core/property-resolver.js`.
- A ficha injeta as dependências existentes: motor de expressão, normalizador, schema, aliases, dados personalizados e resolução da imagem padrão do token.
- A extração mantém a ordem de precedência: caminhos virtuais e identidade, schema do livro, expressões persistidas, aliases e leitura física.
- Foi adicionada uma proteção explícita para alias ambíguo: o resolver encerra a leitura sem cair para um caminho físico homônimo.
- Foram recuperados testes da PR #209 e ampliados para cobrir objetos dinâmicos completos, valores falsy, percentuais derivados, expressão persistida, alias ambíguo e origem do valor.

### Compatibilidade preservada nesta etapa

- A ficha continua chamando `resolveNexusBinding(actor, path)`.
- A assinatura aceita o argumento de profundidade usado por consumidores existentes.
- Nenhuma flag, caminho persistido, ID, schema ou fórmula padrão foi alterado.
- A escrita continua fora do resolvedor; a extração não adiciona migração nem gravação implícita.

### Validação

A execução de CI para o commit inicial da extração passou na verificação sintática (110/110 arquivos), mas falhou em dois testes estáticos que ainda esperavam encontrar a implementação antiga inline na ficha. Esses testes foram atualizados para validar o módulo extraído, e a regressão de alias ambíguo foi reforçada com teste comportamental.

**Ainda não há execução de CI confirmada para os commits de correção posteriores.** A conclusão desta etapa depende da suíte completa aprovada. Não declarar homologação em Foundry: ainda exige teste com Actor real, permissões, edição e atualização visual.

## Etapa seguinte — extração do provedor de definições do Actor

- Extraído para `scripts/core/actor-property-definitions.js` o provedor que compõe as definições nativas, propriedades escalares externas e aliases personalizados do Actor.
- A ficha mantém a mesma fachada de consumo: `getNativePropertyDefinitions`, `getAliasDefinitions`, `getCustomAliasData` e as funções de invalidação continuam disponíveis localmente por injeção do provider.
- A extração preserva o comportamento anterior do scanner: não redescobre campos centrais, caminhos legados de perícias, campos derivados ou propriedades virtuais; não inclui valores nulos/objetos como propriedades escalares externas; mantém zero e false.
- Os caches continuam separados para definições nativas e aliases, com invalidação explícita após alterações.
- Adicionado `tests/actor-property-definitions.test.mjs` para cobrir definição nativa, descoberta externa, exclusões de caminhos duplicados, normalização/ordenação de aliases e invalidação de cache.
- A validação estática foi atualizada para verificar o contrato no novo módulo, em vez de exigir a implementação dentro da ficha.
- Esta etapa é somente uma extração de leitura: não cria API pública `game.nexus.properties`, não altera persistência, flags, paths, IDs, fórmulas ou fluxo de escrita.
- O modelo de leitura composto ainda não foi integrado aos consumidores; essa é uma etapa separada que depende da revisão do contrato e dos testes atuais.
- A homologação funcional no Foundry VTT 14.360 continua pendente.

## 13. Etapa seguinte — modelo de leitura do Actor

A extração do modelo de leitura foi recuperada seletivamente da PR #209, revisada contra os módulos atuais e integrada à montagem do catálogo do seletor de propriedades.

### Implementação

- Criado `scripts/core/property-read-model.js` com `createActorPropertyReadModel()`.
- O modelo compõe definições Core, nativas, aliases personalizados e caminhos externos por Actor.
- O registro existente (`property-registry.js`) continua responsável por precedência, índices e resolução de chaves legadas.
- O resolvedor contextual (`property-resolver.js`) continua responsável pelo valor efetivo e pela semântica de propriedades virtuais, fórmulas e aliases.
- O catálogo (`property-catalog.js`) continua responsável pela organização visual e pela árvore do seletor.
- O novo modelo reúne os resultados e descreve o destino como `actorSystem`, `actorDocument`, `actorData`, `customData`, `virtual` ou `ambiguous`.
- Valores `0`, `false` e string vazia permanecem distintos de valor ausente.
- Alias ambíguo é marcado como somente leitura e recebe destino `ambiguous`; o modelo não inventa um caminho físico.
- O modelo é um snapshot imutável de leitura e não executa gravação, migração, coerção ou avaliação de fórmulas por conta própria.

### Integração na ficha

- A ficha injeta o construtor do modelo pela cadeia de listeners, sem remover a fachada `resolveNexusBinding()`.
- O seletor de propriedades agora obtém seu catálogo através do modelo de leitura.
- O snapshot fica associado ao portal do seletor; o catálogo visual é reutilizado quando a assinatura de caminhos/definições não muda.
- O snapshot é reconstruído quando muda o Actor, a referência de `system`, o `modifiedTime` do documento, as definições nativas ou os aliases.
- Essa cache evita recompor e resolver todas as propriedades a cada tecla digitada no seletor.
- A leitura de destinos físicos distingue dados em `Actor.system`, propriedades do documento e `prototypeToken`; aliases sem destino físico continuam apontando para `flags.nexus.customData`.

### Testes adicionados

- `tests/property-read-model.test.mjs`: composição, valores falsy, ausência, destinos de aliases, propriedades virtuais, ambiguidade, normalização, índices e imutabilidade.
- `tests/property-read-model-integration.test.mjs`: integração real entre schema, provider, resolvedor contextual, registro e catálogo; também verifica que a composição não modifica o Actor.
- `tests/property-read-model-wiring.test.mjs`: verifica a injeção do modelo e seu uso pelo seletor.

### Limites mantidos

- Não foi criado nem ativado `game.nexus.properties`.
- Não foi alterado o serviço de gravação, a fila por Actor, a persistência de aliases ou as flags existentes.
- Perícias e runtime de lógica ainda não foram migrados para consumir o read model.
- O snapshot atualmente é consumido pela montagem do seletor; não foi promovido a API pública.
- CI verde não substitui homologação funcional no Foundry VTT 14.360.

**Status:** implementação, integração inicial e validação automatizada concluídas na branch de consolidação. A homologação funcional continua pendente de teste em mundo Foundry descartável.


### Validação automatizada confirmada — commit eb25e05

- `Validate NEXUS` — execução #6345: sucesso.
- `Validate and Release` — execução #8866: validação do pacote aprovada; etapa de release ignorada por se tratar de PR.
- Suíte completa: **118/118 arquivos de teste aprovados**, sem falhas.
- A branch continua sem merge e a PR #302 permanece draft.
- O resultado confirma testes automatizados, não substitui a homologação manual no Foundry VTT 14.360.

## 14. Runtime compartilhado e API pública somente de leitura

A composição que antes era montada dentro da ficha foi extraída para um runtime reutilizável, permitindo oferecer uma API pública sem duplicar o resolvedor nem introduzir escrita implícita.

### Runtime compartilhado

- Criado `scripts/core/actor-property-runtime.js`.
- O runtime mantém providers isolados por Actor em `WeakMap`, compartilha a resolução contextual, os aliases, a avaliação de expressões e a construção do read model.
- A ficha passou a usar esse runtime, preservando a fachada local `resolveNexusBinding(actor, path, depth)` e os contratos consumidos pelos listeners.
- `collectActorPropertyPaths()` foi extraído para `actor-property-definitions.js`; o scanner continua limitado a caminhos seguros de `Actor.system`, mais os caminhos de regra e virtuais fornecidos pelo chamador.
- A resolução de aliases não trata caminhos externos auto-descobertos como declarações de alias quando sua chave coincide com o destino físico. Isso impede que um campo homônimo em `Actor.system` mascare uma reivindicação legada ambígua.
- A validação confirmou a preservação da resolução de atributos/recursos, incluindo destinos internos `.value` e `.max`, e da avaliação contextual de fórmulas de aliases.

### API pública

- Criado `scripts/core/actor-property-read-service.js`.
- `game.nexus.properties` é registrado como serviço lazy `actor.properties`: sua criação só ocorre quando a API é acessada.
- Métodos públicos atuais:
  - `read(actor, options)`: snapshot composto de leitura;
  - `get(actor, path)`: binding contextual resolvido;
  - `describe(actor, path, options)`: metadados e destino da propriedade;
  - `list(actor, options)`: entradas do read model;
  - `catalog(actor, options)`: catálogo para seleção;
  - `subscribe(actor, callback)`: acompanha `updateActor` e retorna função de cancelamento;
  - `invalidate(actor)`: invalida caches de definições e aliases.
- Objetos e arrays simples devolvidos pelo read model são copiados e congelados como snapshots; o serviço não congela estruturas pertencentes ao Actor.
- A API não possui método `write`, `update` ou `set`. A escrita continua no fluxo já existente, com fila por Actor, permissões e APIs Foundry próprias.

### Integração com LogicRuntime

- O serviço `logic.runtime` agora declara dependência de `actor.properties`.
- Condições de fluxos consultam o resolvedor do Actor quando há Actor no contexto; contextos sem Actor preservam a leitura segura do próprio contexto.
- Os testes cobrem propriedades canônicas e valores iguais a zero durante a avaliação de condições.
- O motor de perícias não foi fundido ao resolvedor genérico: seus aliases contextuais e fórmulas permanecem isolados até uma etapa específica de integração.

### Testes e validação

- Criado `tests/actor-property-runtime.test.mjs`.
- Criado `tests/actor-property-read-service.test.mjs`.
- Criado `tests/actor-property-public-api.test.mjs`.
- Criado `tests/logic-property-integration.test.mjs`.
- Atualizados testes de alias e validação estática para verificar as responsabilidades nos novos módulos.
- Read model e serviço retornam snapshots; a composição não persiste nem migra dados.
- Commit validado: `5cbe00609fa401f0fdededc9e0865cf8ad568390`.
- `Validate NEXUS` — execução #6406: sucesso.
- `Validate and Release` — execução #8896: validação aprovada; release ignorada por se tratar de PR.
- Suíte completa: **122/122 arquivos de teste aprovados**.

**Limites:** a API pública é deliberadamente somente de leitura. Ainda não há contrato público de escrita, fila pública, migração automática, nem notificações semânticas próprias de propriedades. A homologação real em Foundry VTT 14.360 continua pendente.

## 15. Integração contextual das fórmulas de perícia

A integração de perícias foi feita por injeção opcional, sem substituir suas regras específicas pelo resolvedor genérico.

### Alterações

- `evaluateNexusSkillFormula()`, `getNexusSkillRows()` e `getNexusSkillModifier()` aceitam um resolvedor opcional.
- A fórmula de perícia continua interpretando primeiro seus identificadores contextuais:
  - `for`, `forca`, `atributo` e `attribute` continuam apontando para o atributo associado à perícia avaliada;
  - `proficiencia`, `proficiency` e `proficient` continuam retornando o sinal do nível de proficiência;
  - `proficientLevel` continua retornando o nível numérico assinado;
  - `bonus`, `level` e `mb` mantêm seus tratamentos específicos.
- Depois desses casos, caminhos de atributo e propriedades gerais podem usar o runtime compartilhado; se não houver valor resolvido, o leitor legado continua como fallback.
- A ficha passou a usar adaptadores `getActorSkillRows` e `getActorSkillModifier`, injetando o runtime atual para os cálculos exibidos, atualizações e controles de perícia.
- Não houve alteração na estrutura persistida das perícias, nos níveis assinados, nos identificadores técnicos ou no motor de fórmulas.

### Testes

- Criado `tests/skills-property-integration.test.mjs`.
- Verifica que `for` continua contextual à perícia (por exemplo, Força em Atletismo e Destreza em Acrobacia).
- Verifica a resolução de aliases personalizados no mesmo cálculo.
- Verifica que `getNexusSkillRows` e `getNexusSkillModifier` propagam a dependência opcional.
- Verifica compatibilidade de chamadas antigas sem injeção do runtime.
- O adaptador da ficha também encaminha o resolvedor às leituras, aos modificadores, às rolagens e à validação de fórmulas do Inspector.
- Commit final desta integração: `b38a3a72ea283e0704d2d10bc96f0c3162d65f1f`.
- `Validate NEXUS` — execução #6420: sucesso.
- `Validate and Release` — execução #8903: validação aprovada; release ignorada por se tratar de PR.
- Suíte completa: **123/123 arquivos de teste aprovados**.

**Limite mantido:** `getNexusAttributeValue()` e `getNexusBaseModifier()` mantêm suas próprias regras de cálculo e leitura de expressões. O resolvedor genérico não substitui a semântica interna desses helpers nem resolve referências de perícia recursivamente por um motor diferente.

## 16. Auditoria do caminho de escrita existente

A escrita não foi promovida à API pública nesta etapa. A auditoria confirmou que os fluxos atuais da ficha já compartilham a fila por Actor, mas a regra de escrita ainda está distribuída entre adaptadores especializados.

### Fluxos confirmados

- Editor geral de propriedades: o evento `change` é executado dentro de `serializeActorPropertyWrite()`; expressões são atualizadas por `writePropertyExpressionInQueue()` dentro da mesma transação.
- Gerenciador de aliases/propriedades nativas: mutações de aliases, definições nativas e `customData` são executadas pelos handlers `bindSerialized()`; eventos de seleção/modo que apenas alteram estado visual não escrevem no Actor.
- Sliders/recursos: o listener delega para `_updateSystemValue()`, que entra na fila antes de ler o valor atual e gravar.
- Proficiência: o listener delega para `_setSkillProficientLevel()`, que normaliza o nível assinado e usa a fila.
- Inicialização e migração de dados: os testes de coordenação confirmam que compartilham a fila com alterações interativas.
- A fila usa um `WeakMap` por Actor e recupera-se de operações rejeitadas.

### Limites que impedem expor escrita genérica agora

- A fila é local ao cliente; não é um lock distribuído nem impede gravações concorrentes vindas de outros clientes ou módulos que não usem a fila.
- O editor de valores combina validação de tipo, expressão, fórmulas de perícia, estado read-only, aliases sem destino físico, flags `customData`, nome do Actor, imagem, textura do token e cor do anel.
- O gerenciador de aliases também edita definições, chaves legadas, dados personalizados e destinos físicos; isso não é equivalente a uma simples escrita de valor.
- `subscribe()` acompanha `updateActor`, não um evento semântico exclusivo de propriedade. Ainda não foi definido um contrato de notificações de propriedade com origem, destino e resultado.
- Expor `game.nexus.properties.write()` sem extrair e testar essas regras criaria uma segunda implementação de escrita, com risco de divergência da ficha.

**Decisão desta etapa:** manter `game.nexus.properties` somente para leitura e preservar os escritores atuais. A próxima etapa de escrita deverá extrair o contrato de escrita do editor para um serviço único, com validação, permissão, fila, invalidação e notificação próprias, antes de adicionar qualquer método público.

## 17. Serviço central de escrita e integração com a ficha

Após a auditoria dos fluxos existentes, a gravação de valores foi extraída para um serviço central. A API pública agora oferece leitura e escrita de valores, sem absorver a edição de definições de aliases.

### Implementação

- Criado `scripts/core/actor-property-write-service.js`.
- `createActorPropertyWriteService()` fornece `write(actor, path, value, kind)`.
- A escrita usa `serializeActorPropertyWrite()` e compartilha a fila por Actor com os demais fluxos serializados.
- A validação de permissão usa `actor.canUserModify(game.user, "update")` quando disponível; o próprio `Actor.update()` continua aplicando as permissões do Foundry.
- O serviço valida caminho, aliases ambíguos, tipo numérico/booleano, resultado de expressões, fórmulas de perícia, propriedades read-only, fontes de mídia e cores hexadecimais.
- Alias sem destino físico grava em `flags.nexus.customData`; alias com destino físico usa o destino canônico resolvido pelo runtime, sem confundir a chave do alias com o caminho de origem.
- Propriedades do documento (`name`, `img`, `prototypeToken.*`) são gravadas fora de `Actor.system`; demais caminhos físicos são gravados sob `system.`.
- Expressões continuam sendo armazenadas em `flags.nexus.propertyExpressions`, dentro da mesma fila da gravação. A expressão anterior só é removida depois que a nova gravação literal é concluída.
- Erros de validação são tipados como `ActorPropertyWriteError`; não geram o alerta genérico da fila e são apresentados pelo adaptador de UI.

### Integração

- `game.nexus.properties.write()` é exposto pelo serviço público, usando o mesmo runtime e as mesmas regras de leitura.
- `actor-property-value-listeners.js` tornou-se um adaptador de eventos e apresentação; não mantém uma segunda implementação de validação/gravação.
- `_updateSystemValue()` delega ao escritor, cobrindo os controles de valor de componentes e sliders de recursos.
- `_setSkillProficientLevel()` delega ao escritor após normalizar o nível assinado.
- O gerenciador de aliases continua usando a fila central para editar definições e metadados. Essas operações não foram confundidas com a escrita de valores e não foram movidas para `write()`.
- O serviço público invalida caches de definições/aliases ao receber `updateActor`; a invalidação não cria providers para Actors ainda não consultados.
- `subscribe()` continua acompanhando `updateActor` e retorna um cancelador. Ainda não há evento semântico separado para cada propriedade.

### Testes

- Criado `tests/actor-property-write-service.test.mjs`.
- Cobre valores `0` e `false`, aliases personalizados, destinos físicos de aliases, expressões e remoção de expressão, fórmulas contextuais de perícia, proficiência assinada, ambiguidade, read-only, permissões, mídia, cores e concorrência na fila.
- `tests/actor-property-read-service.test.mjs` cobre a composição opcional do método público `write` e a invalidação de caches por `updateActor`.
- Atualizados `tests/actor-aliases.test.mjs` e `tests/validate-package.mjs` para acompanhar a nova localização da lógica.
- Commit validado: `367cdd78c943af772b728a3d108f3b9098beb13a`.
- `Validate NEXUS` — execução #6474: sucesso.
- `Validate and Release` — execução #8930: validação aprovada; release ignorada por se tratar de PR.
- Suíte completa: **124/124 arquivos de teste aprovados**.

### Limites restantes

- A fila por Actor é local ao cliente, não um lock distribuído contra gravações simultâneas de outros clientes/módulos.
- `write()` grava valores de propriedades; edição de definições nativas, criação/renomeação de aliases e organização de `customData` continuam em operações específicas do gerenciador de aliases.
- `subscribe()` notifica atualizações do Actor em geral, não fornece ainda um evento semântico de propriedade com origem e destino.
- O serviço foi validado por testes automatizados, mas ainda precisa de homologação em mundo Foundry VTT 14.360, incluindo permissões, flags e atualização visual.

## 18. Reafirmação do contrato somente de leitura e integração segura com LogicRuntime

Esta seção atualiza a situação da seção 17: a implementação de escrita foi mantida isolada e **não faz parte da API pública**.

### Fronteira pública corrigida

- `game.nexus.properties` continua sendo um serviço lazy e exclusivamente de leitura.
- O bootstrap não instancia `createActorPropertyWriteService()` nem injeta um escritor no serviço público.
- `createActorPropertyReadService()` não recebe mais `writeService` e não expõe `write`.
- O módulo `actor-property-write-service.js` permanece isolado como implementação candidata/testável; sua existência não significa que esteja integrado à ficha ou autorizado como API pública.
- Os fluxos de edição existentes permanecem responsáveis por suas validações, permissões, serialização por Actor e atualização visual. Uma futura API de escrita exige uma etapa própria de equivalência e homologação.

### Resolução no LogicRuntime

- O adaptador consulta `game.nexus.properties.get(actor, path)` para Actors Foundry.
- Se o binding for ambíguo, retorna `undefined` ao motor de condições, em vez de transformar a ambiguidade em string vazia ou selecionar um destino.
- Valores válidos como `0` e `false` continuam sendo devolvidos sem coerção por truthiness.
- Propriedades virtuais continuam sendo resolvidas pelo runtime contextual.
- Contextos sem Actor preservam o fallback seguro de leitura do próprio contexto.

### Cobertura adicionada

- O teste de integração do LogicRuntime cobre propriedades canônicas, zero, booleano `false`, uma propriedade virtual de token e alias legado ambíguo.
- O teste público verifica que o bootstrap não instancia nem injeta um serviço de escrita.
- O teste do serviço de leitura verifica que a API não possui a propriedade `write`.
- O teste antigo que autorizava injetar um escritor opcional no serviço público foi removido.
- `ACTOR_PROPERTY_API.md` foi atualizado para documentar apenas os métodos de leitura, assinatura e invalidação.

### Estado de validação

- Commits desta correção incluem: `8c3a6cdc`, `802f0b6f`, `0dbb47ad`, `f1f7cecb`, `f50ad91a`, `63ee4652`, `0df3e9f5`, `a952c856`, `c4547865`, `fc208903`, `76c0169c` e `8d5fe9fc`.
- HEAD consultado: `8d5fe9fc6a3342567224810a1e41482174c845ed`.
- `Validate NEXUS` — execução #6535: sucesso.
- Suíte completa: **126/126 arquivos de teste aprovados**, sem falhas.
- A execução #6533 falhou porque um teste esperava a string `"skipped"` dentro de `conditionResults`; o contrato real retorna um booleano `false` para a condição não satisfeita e o fluxo recebe estado `skipped`. A expectativa foi corrigida e o HEAD atual passou.
- A homologação funcional no Foundry VTT 14.360 permanece pendente. A validação deste workflow não comprova o comportamento em um mundo Foundry real.
- PR #302 continua aberta e em draft; `main`, manifestos, versão e release não foram alterados.

**Status:** contrato público somente de leitura reafirmado; integração do LogicRuntime ampliada para casos-limite; suíte automatizada aprovada no HEAD consultado; homologação Foundry pendente.
