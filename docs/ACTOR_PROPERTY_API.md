# API de propriedades do Actor — NEXUS

A API pública é disponibilizada em `game.nexus.properties` e é carregada sob demanda. Ela compartilha o runtime contextual usado pela ficha do Actor.

## Leitura

### `read(actor, options?)`

Retorna um read model composto para o Actor, incluindo entradas, registro, catálogo e consultas por caminho/ID.

### `get(actor, path)`

Resolve o valor atual pelo runtime contextual e retorna um binding com valor, caminho de origem, flags de virtualidade, expressão, leitura e ambiguidade.

```js
const binding = game.nexus.properties.get(actor, "resources.pv.value");
console.log(binding.value);
```

### `describe(actor, path, options?)`

Retorna a entrada do read model com metadados e destino físico/virtual. Caminhos externos válidos podem ser incluídos na consulta mesmo quando não fazem parte do catálogo inicial.

### `list(actor, options?)` e `catalog(actor, options?)`

- `list` retorna as entradas do read model.
- `catalog` retorna a estrutura preparada para o seletor de propriedades da ficha.

## Escrita

### `write(actor, path, value, kind?)`

Grava um valor de propriedade usando o mesmo resolvedor, validação e fila por Actor utilizados pela ficha.

```js
await game.nexus.properties.write(actor, "resources.pv.value", 0, "number");
await game.nexus.properties.write(actor, "custom.focus", false, "boolean");
```

Tipos aceitos para validação explícita:

- `number`: aceita números finitos; string vazia é normalizada para zero.
- `boolean`: aceita `true` ou `false`; string vazia é normalizada para falso.
- `string`: valida expressões cujo resultado seja textual.

Expressões são informadas como texto entre `{{ }}`. Para fórmulas de perícia, use o caminho `skills.<chave>.formula`; os identificadores contextuais da perícia continuam preservados.

A escrita:
- verifica `actor.canUserModify(game.user, "update")` quando disponível;
- rejeita caminhos inválidos e aliases ambíguos;
- respeita propriedades read-only e permissões;
- valida expressões, fórmulas de perícia, imagens e cores;
- grava aliases sem destino físico em `flags.nexus.customData`;
- grava aliases com destino físico no caminho canônico;
- usa `serializeActorPropertyWrite()` para serializar alterações por Actor;
- só remove uma expressão anterior depois que a nova gravação literal é concluída.

A API grava valores; ela não cria, renomeia ou remove definições de aliases e propriedades nativas. Essas operações continuam no gerenciador específico da ficha.

Erros de validação são rejeições com um campo `code` e, quando aplicável, `fallbackValue`. Códigos atuais incluem `permission-denied`, `invalid-path`, `ambiguous-alias`, `invalid-expression`, `invalid-skill-formula`, `read-only`, `invalid-number`, `invalid-boolean`, `invalid-media` e `invalid-color`.

## Atualizações e cache

### `subscribe(actor, callback)`

Inscreve-se em atualizações `updateActor` do Actor e retorna uma função para cancelar a inscrição.

```js
const unsubscribe = game.nexus.properties.subscribe(actor, event => {
  console.log(event.changes);
});

// Quando não precisar mais:
unsubscribe();
```

O evento contém `actor`, `changes`, `options`, `userId` e `source: "foundry"`.

### `invalidate(actor)`

Invalida manualmente os caches de definições nativas e aliases. O serviço também invalida esses caches automaticamente em `updateActor`.

## Limites

- A fila é por Actor e por cliente; não é um lock distribuído contra gravações simultâneas de outros clientes ou módulos que não usem a API.
- `subscribe` acompanha atualizações do Actor em geral; ainda não há evento semântico exclusivo por propriedade.
- A API foi coberta por testes automatizados. A homologação funcional em Foundry VTT 14.360 continua necessária antes de considerar o contrato estável.
