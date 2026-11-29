# Contrato de módulos da Biblioteca NEXUS

A Biblioteca é uma superfície universal baseada em cards. Um módulo futuro (por exemplo, Magias) deve contribuir para a Biblioteca existente, sem criar uma janela, catálogo ou sistema de importação paralelo.

## Registro de módulo

Durante a inicialização do módulo, use a API pública:

```js
const spells = game.nexus.library.registerModule({
  id: "spellcraft",
  label: "Magias",
  version: "1.0.0",
  folders: [
    ["Magias", "Feitiços"],
    ["Magias", "Rituais"],
    ["Magias", "Componentes"]
  ],
  cardTypes: [{
    id: "spell",
    label: "Magia",
    version: 1,
    folderPath: ["Magias", "Feitiços"],
    validate: data => typeof data.name === "string"
  }],
  provider: {
    label: "Cards de Magia",
    list: async options => ({ items: [], total: 0, hasMore: false }),
    resolve: async reference => null
  }
});
```

O exemplo é um contrato de integração, não um módulo de magias pronto. O provider deve devolver recursos com os metadados requeridos pelo registro universal e resolver o conteúdo completo sob demanda.

## Pastas

- A Biblioteca cria uma pasta raiz com o nome do módulo dentro de **Sistema**.
- As subpastas declaradas são criadas abaixo dessa raiz.
- `folderPath` de um tipo de card também gera a pasta necessária.
- A criação é idempotente e usa IDs estáveis, para não duplicar pastas a cada inicialização.
- O módulo pode obter o ID com `spells.getFolderId(["Magias", "Feitiços"])` e atribuir cards a essa pasta através das APIs de organização da Biblioteca.
- As pastas são organização lógica; não movem nem duplicam arquivos/documentos originais.

## Tipos de card

Os tipos são namespaced (`spellcraft.spell`) para evitar colisões entre módulos. `createCard(typeId, data, options)` cria um registro versionado de card e valida dados JSON inertes. O validador é código confiável do módulo; o payload do card não é executado.

## Recursos compartilhados

Módulos podem registrar:

- um provider no catálogo universal;
- adaptadores de origem/destino no registro de transferências;
- tipos de card e pastas iniciais.

A Biblioteca mantém busca, filtros, cards, Inspector/prévia, favoritos, pastas, atalhos, importação/exportação e pipeline de prévia/commit. Adaptadores específicos precisam declarar compatibilidade e validar seus formatos; não se deve presumir que todo tipo de card possa ser colocado em qualquer ficha.

## Ciclo de vida

O registro devolve `dispose()` para retirar provider, adaptadores e tipos registrados quando o módulo é descarregado. A preparação das pastas pode ser chamada explicitamente por `ensureFolders()`; o NEXUS também tenta prepará-las para módulos registrados durante a inicialização.

## Limites de segurança

Importações são dados, não código. Não executar HTML, JavaScript, macros, scripts ou callbacks vindos do arquivo importado. Validar schemas, tamanho e profundidade, mostrar prévia e confirmar antes de persistir. ID de módulo e tipo devem ser estáveis e versionados.
