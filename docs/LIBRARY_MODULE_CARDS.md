# NEXUS — Cards de módulos na Biblioteca

## Objetivo

A Biblioteca NEXUS é a camada compartilhada de recursos. Módulos futuros podem registrar seus próprios tipos de card (por exemplo, um módulo de Magias) sem criar um catálogo, armazenamento, sistema de pastas ou fluxo de transferência paralelo.

Os cards de módulos usam a coleção persistente `moduleCards` do armazenamento pessoal, o catálogo universal, pastas, favoritos, recentes, busca, seleção, importação/exportação e o mesmo contrato de drag-and-drop.

## Registro de módulo

O módulo registra uma identidade estável e seus tipos de card durante a inicialização. Cada tipo pode fornecer um callback `insert` para integrar o card à ficha NEXUS. O contrato modular aceita categorias de regras e personagem como magia, habilidade, regra, traço, característica, efeito, talento, condição e recurso; módulos registram subtipos com prefixos compatíveis.

```js
Hooks.once("ready", async () => {
  const library = game.nexus.library;
  const registration = library.registerModule({
    id: "spellbook",
    label: "Grimório",
    version: "1.0.0",
    cardTypes: [{
      id: "spell",
      label: "Magias",
      description: "Cards de magia do módulo",
      insert: async (card, sheet, context) => {
        // O módulo converte dados de regras do card em componentes NEXUS.
        // Não execute HTML, JavaScript ou macros importados do card.
        return sheet._addComponent("custom-card", {
          template: { customLabel: card.name, sheetContent1: card.data.description ?? "" },
          position: context.position
        });
      }
    }]
  });
  await registration.ready;
});
```

O registro cria uma pasta raiz de módulos, uma pasta para o módulo e uma subpasta para cada tipo de card. O ID da pasta é estável para que cards e atribuições possam continuar ligados após reiniciar o Foundry.

## Salvar e transferir cards

```js
const card = await game.nexus.library.saveModuleCard({
  moduleId: "spellbook",
  cardType: "spell",
  name: "Nome da magia",
  description: "Resumo",
  tags: ["magia"],
  data: { description: "Texto de regras" }
});

const json = await game.nexus.library.exportModuleCard(card.id);
const preview = await game.nexus.library.prepareModuleCardImport(json);
const result = await game.nexus.library.commitModuleCardImport(preview, {
  conflictMode: "duplicate"
});
```

O formato individual é `NEXUS-MODULE-CARD/1`. A importação valida o módulo e o tipo de card instalados, mostra uma prévia e por padrão cria uma cópia em caso de conflito. O backup completo da Biblioteca inclui a coleção `moduleCards`.

## Contrato de segurança e compatibilidade

- O payload de um card é JSON simples e limitado em profundidade e tamanho.
- Conteúdo importado é dado inerte; não executa scripts, HTML, macros ou código.
- O callback `insert` pertence ao módulo instalado e é o adaptador confiável entre os dados do card e a ficha.
- IDs de módulo e tipo são estáveis; mudanças incompatíveis devem ser tratadas pelo próprio módulo.
- Cards sem callback de inserção continuam organizáveis e exportáveis na Biblioteca, mas não são arrastados para a ficha como se fossem componentes compatíveis.
- O registro de módulos é público em `game.nexus.library.modules`; a fachada da Biblioteca oferece `registerModule`, `saveModuleCard`, `exportModuleCard`, `prepareModuleCardImport`, `commitModuleCardImport` e `applyModuleCard`.
