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

**Estado desta auditoria:** diagnóstico estático concluído para os arquivos listados; contrato-alvo e sequência definidos; implementação do resolvedor compartilhado ainda não iniciada.
