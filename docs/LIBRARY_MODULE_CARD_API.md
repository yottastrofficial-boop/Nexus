# Biblioteca NEXUS — módulos e cards universais

## Princípio

A Biblioteca é a superfície compartilhada de descoberta, organização, prévia e transferência. Módulos futuros devem contribuir com recursos tipados para o catálogo existente, não criar uma Biblioteca paralela.

Cada recurso deve ser representado como um card com metadados leves. O conteúdo completo é resolvido sob demanda pelo provedor. O card pode oferecer ações contextuais compatíveis com seu tipo e destino.

## Registro de módulo

Depois que o NEXUS inicializar, um módulo pode registrar seu domínio:

```js
const moduleLibrary = await game.nexus.library.registerModule({
  id: "nexus-magic",
  name: "Magias",
  folders: [
    ["Cards", "Magias"],
    ["Cards", "Rituais"],
    ["Assets", "Ícones"]
  ],
  folderMap: {
    spell: ["Cards", "Magias"],
    ritual: ["Cards", "Rituais"]
  },
  provider: {
    id: "nexus-magic-content",
    label: "Conteúdo de Magias",
    list: async options => ({
      items: await getSpellCardMetadata(options),
      total: 0
    }),
    resolve: async reference => getSpellCard(reference.id)
  }
});
```

O bridge cria uma pasta em **Biblioteca → Módulos → Magias** e subpastas declaradas. Cada recurso recebe `moduleId` e uma `libraryFolderId` padrão, salvo se o provedor já fornecer uma pasta. A pasta é organização pessoal; desregistrar o módulo remove somente seus provedores da sessão, nunca cards, pastas ou documentos do usuário. Os cards importados ficam na coleção pessoal universal `cards`, aparecem no mesmo catálogo e podem ser organizados em qualquer pasta.

O módulo também pode registrar mais de um provedor usando `moduleLibrary.registerProvider(provider)`, e obter as pastas com `moduleLibrary.getFolders()`. Para inserir recursos em uma pasta existente, use `game.nexus.library.getFolderId("Módulos/Magias/Cards/Magias")`.

## Card portátil

O formato `NEXUS-CARD/1` é um envelope JSON único, independente do domínio:

```js
const fileData = game.nexus.library.createCardPackage({
  id: "spell-arcane-light",
  moduleId: "nexus-magic",
  cardType: "spell",
  name: "Luz Arcana",
  data: { /* dados declarativos da magia */ },
  metadata: { tags: ["utility"] }
});
```

Use `game.nexus.library.parseCardPackage(json)` para validar um arquivo antes de apresentar a prévia de importação. O envelope valida versão, namespace, profundidade, tamanho e dados JSON simples. Não aceita funções nem executa HTML, JavaScript, macros ou comportamentos. A Biblioteca permite importar o arquivo pelo menu **Importar card** ou arrastando o JSON para a área principal; exporte cards, componentes e grupos pelo menu de contexto do item.

## Aplicação de cards de módulo

Um módulo pode registrar um handler depois de registrar-se na Biblioteca:

```js
moduleLibrary.registerCardHandler({
  cardType: "spell",
  validate: (data, context) => isValidSpell(data),
  apply: async ({ card, data, resource, sheet }) => {
    // Aplicação específica do módulo; conteúdo do card permanece dado inerte.
    return addSpellToActor(sheet.actor, data);
  }
});
```

O handler só é chamado quando a ação de inserir o card é solicitada. O NEXUS valida o card e delega a aplicação ao módulo confiável; não executa conteúdo recebido no JSON. `getCardHandler(moduleId, cardType)` permite consultar um handler registrado.

## Contratos para implementação gradual

- **Definição/card:** conteúdo reutilizável salvo na Biblioteca.
- **Instância:** cópia nova aplicada à ficha/destino; IDs internos são remapeados.
- **Grupo:** composição hierárquica de cards; importar deve preservar relações e layout.
- **Provedor:** pesquisa e resolve recursos, sem possuir a interface da Biblioteca.
- **Adaptador de transferência:** converte uma origem confiável para o pacote NEXUS, fornece prévia e só grava após confirmação.
- **Destino:** ficha/Canvas, coleção NEXUS ou documento/compêndio Foundry compatível.

Os provedores devem retornar metadados leves e não carregar mídia pesada durante a inicialização. A prévia é inerte; permissões do Foundry continuam sendo verificadas pelo próprio Foundry.

## Estado desta etapa

A etapa inicial disponibiliza o bridge de registro de módulos, o formato portátil de card, coleção universal de cards, importação/exportação individual em JSON, drop de arquivos para a Biblioteca e drag de componentes/grupos salvos para o Canvas. Permanecem para etapas posteriores o drag direto de componentes da ficha para a Biblioteca e adaptadores adicionais de origem/destino, sem alterar o envelope ou criar janelas específicas por módulo.
