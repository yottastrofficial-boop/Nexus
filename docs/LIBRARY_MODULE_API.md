# API de módulos da Biblioteca NEXUS

## Objetivo

Módulos do NEXUS devem reutilizar a Biblioteca universal em vez de criar catálogos, pastas ou fluxos de importação/exportação independentes. A Biblioteca continua sendo a interface comum; módulos contribuem com recursos, tipos de card e adaptadores tipados.

## Registro de módulo

Durante o hook `init`, um módulo pode registrar sua integração em `game.nexus.library`:

```js
const unregister = game.nexus.library.registerModule({
  id: "nexus-spells",
  label: "Magias",
  version: "0.1.0",
  folderPath: ["Módulos", "Magias"],
  provider: {
    list: async options => ({ items: [], total: 0, hasMore: false }),
    resolve: async reference => null,
    getActions: () => [],
    executeAction: async () => null
  },
  exportCard: (reference, resource) => ({ type: "nexus-spells:spell", name: resource.name, data: resource.data }),
  cardTypes: [{
    id: "spell",
    label: "Magia",
    version: 1,
    validate: data => Boolean(data && typeof data.name === "string")
  }],
  sources: [],
  destinations: []
});
```

- `id` deve ser estável e único.
- `provider` é opcional; quando presente, sua lista é integrada ao catálogo universal.
- Os itens do provedor recebem a pasta do módulo como destino padrão, salvo se fornecerem `libraryFolderId` explícito.
- `folderPath` cria a árvore de pastas do módulo no espaço pessoal do usuário. As pastas são persistentes e podem ser reorganizadas/renomeadas pelo usuário.
- `cardTypes` registra tipos versionados com validação própria do módulo.
- `exportCard(reference, resource)` pode serializar um recurso do provedor para `NEXUS-CARD/1`; o callback retorna `{ type, name, data, metadata? }`.
- `sources` e `destinations` registram adaptadores no pipeline universal de transferência. Seus IDs são prefixados pelo ID do módulo.
- A função de retorno desfaz o registro do módulo e de seus provedores, adaptadores e tipos de card.

## Cards e intercâmbio

Recursos pessoais do núcleo (componentes/cards, grupos e layouts) podem ser exportados individualmente pelo menu contextual do item e importados pelo comando **Novo → Importar card, grupo ou layout**. O pacote interoperável do núcleo usa `NEXUS-PACK/1`; a importação valida o schema, mostra uma confirmação e cria um novo registro, sem sobrescrever o item existente. O backup completo da Biblioteca continua separado.

O contrato de card define conteúdo estruturado como dados, não como HTML ou código executável. Cada tipo fornece `validate(data)` e pode opcionalmente fornecer `serialize(data)` e `deserialize(data)`.

A exportação individual usa o formato `NEXUS-CARD/1`. O arquivo registra módulo, tipo, versão do tipo, nome, metadados e payload validado. `game.nexus.library.exportCard({ type, name, data, metadata })` exporta; `game.nexus.library.parseCard(text)` valida e retorna uma estrutura inerte. A importação para um destino real passa pelo adaptador de destino registrado pelo módulo e pela prévia/confirmação de transferência. A interface identifica destinos compatíveis e deixa o módulo realizar o commit em seu armazenamento. Cards sem destino compatível não são importados silenciosamente.

## API pública adicionada

- `registerModule(descriptor)`
- `registerCardType(moduleId, descriptor)`
- `getModules()`
- `getCardTypes()`
- `canExportCard(providerId)`
- `exportResourceCard(providerId, reference, resource)`
- `exportCard(options)`
- `parseCard(text)`

Esta API é uma fundação de compatibilidade. Ela não substitui os provedores e adaptadores existentes nem implica que todos os destinos de importação estejam conectados à interface nesta etapa.
