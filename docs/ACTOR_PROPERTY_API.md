# API de propriedades do Actor — NEXUS

A API pública é disponibilizada em `game.nexus.properties` e carregada sob demanda. Ela compartilha o runtime contextual utilizado pela ficha do Actor.

**Esta API é exclusivamente de leitura.** Ela não expõe métodos para alterar valores, definições, aliases ou dados persistidos. As operações de gravação permanecem nos fluxos internos responsáveis por permissões, validação, coordenação por Actor e atualização da interface.

## Consultas

### `read(actor, options?)`

Retorna um modelo de leitura composto para o Actor, incluindo entradas, registro, catálogo e consultas por caminho/ID.

### `get(actor, path)`

Resolve o valor atual pelo runtime contextual e retorna um binding com o valor, caminho de origem, virtualidade, expressão, estado de leitura e ambiguidade.

```js
const binding = game.nexus.properties.get(actor, "resources.pv.value");
console.log(binding.value);
```

### `describe(actor, path, options?)`

Retorna a entrada do modelo de leitura com metadados e destino físico/virtual. Caminhos externos válidos podem ser incluídos mesmo quando não fazem parte do catálogo inicial.

### `list(actor, options?)` e `catalog(actor, options?)`

- `list` retorna as entradas do modelo de leitura.
- `catalog` retorna a estrutura preparada para o seletor de propriedades da ficha.

## Atualizações e cache

### `subscribe(actor, callback)`

Inscreve-se nas atualizações `updateActor` do Actor e retorna uma função para cancelar a inscrição.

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

## Garantias e limites

- A leitura não persiste, migra ou modifica dados do Actor.
- Valores válidos como `0` e `false` são preservados e não são tratados como ausência.
- Propriedades virtuais e aliases ambíguos mantêm seus metadados de origem; uma ambiguidade não deve ser convertida em destino físico arbitrário.
- A API não executa gravações nem substitui os fluxos internos de edição.
- `subscribe` acompanha atualizações gerais do Actor; ainda não existe evento semântico exclusivo por propriedade.
- A suíte automatizada não substitui a homologação funcional no Foundry VTT 14.360.
