# API de módulos da Biblioteca NEXUS

## Objetivo

Módulos opcionais devem contribuir com recursos para a Biblioteca Universal existente, sem criar uma janela, catálogo ou sistema de pastas paralelo. O NEXUS mantém a navegação, busca, prévias, organização do usuário e o ciclo de transferência.

Cada módulo registrado recebe uma pasta própria em **Sistema → Módulos → <Nome do módulo>**. Os subdiretórios declarados pelo módulo são criados dentro dessa pasta. Recursos informam seu caminho relativo por `folderPath`; caminhos novos encontrados na listagem são criados sob demanda.

## Registro

O módulo registra-se quando o Foundry estiver pronto e o usuário ativo puder gravar preferências:

```js
Hooks.once("ready", async () => {
  const registration = await game.nexus.library.registerModule({
    id: "spell-workbench",
    name: "Criação de Magias",
    version: "1.0.0",
    folderPaths: ["Magias", "Magias/Escolas", "Rituais"],
    provider: {
      list: async ({ query, limit, cursor }) => {
        // Retorne metadados leves; não carregue o conteúdo completo de cada card.
        return {
          items: [{
            id: "spell-001",
            kind: "card",
            type: "spell",
            name: "Luz Arcana",
            description: "Uma magia de exemplo",
            tags: ["magia"],
            folderPath: "Magias"
          }],
          total: 1,
          hasMore: false,
          nextCursor: null
        };
      },
      resolve: async reference => {
        // Resolva o recurso completo somente quando o Inspector solicitar.
        return spellStore.get(reference.id);
      }
    }
  });
});
```

### Campos

- `id`: identificador estável do módulo em kebab-case, de 2 a 36 caracteres.
- `name`: nome apresentado na Biblioteca.
- `version`: versão informativa do módulo.
- `folderPaths`: caminhos relativos opcionais que devem existir desde o registro.
- `provider`: contrato do provedor universal; exige `list()` e aceita `resolve()`, `getActions()` e `executeAction()`.
- `sourceAdapters` / `destinationAdapters`: adaptadores confiáveis opcionais para o pipeline de transferência.

Os IDs de provedores e adaptadores são namespaceados pelo módulo para evitar colisões. O wrapper adiciona o contexto do módulo às chamadas e atribui `origin: "module"`. O conteúdo completo permanece sob responsabilidade do módulo e é resolvido sob demanda.

## Recursos e pastas

Cada item listado deve incluir `id`, `kind`, `type` e `name`. O campo opcional `folderPath` (ou `moduleFolderPath`) aceita uma string separada por `/` ou uma lista de segmentos, por exemplo `"Magias/Escolas"`.

- Sem caminho, o recurso vai para a pasta principal do módulo.
- Com caminho, o NEXUS cria/resolve a subpasta correspondente e define `libraryFolderId`.
- Uma atribuição de pasta feita pelo usuário continua sendo a organização pessoal dele; não altera o conteúdo original do módulo.
- O provedor deve paginar e retornar metadados leves. Não varra documentos ou compêndios completos durante a inicialização.

## Importação e exportação

Os adaptadores de origem convertem uma fonte para o pacote JSON tipado do registro de transferências. Os adaptadores de destino declaram compatibilidade, preparam uma prévia e só gravam após confirmação de `commit()`.

A Biblioteca não executa HTML, JavaScript, macros ou conteúdo importado. Um módulo deve validar seu próprio schema e manter os dados importados inertes até uma ação explícita e segura do usuário. Use os adaptadores para recursos de domínio; não crie botões globais permanentes por tipo.

## Ciclo de vida

`registerModule()` retorna um objeto com `providerId`, `folderId`, `getFolderId(path)` e `unregister()`. Ao descarregar o módulo, chame `unregister()` para retirar o provedor e seus adaptadores. As pastas e preferências do usuário são preservadas, pois contêm organização pessoal, não código do módulo.

A API pública disponível é:

- `game.nexus.library.registerModule(descriptor)`
- `game.nexus.library.getModules()`
- `registration.getFolderId(path)`

Este contrato é uma extensão da Biblioteca existente; não altera a identidade dos recursos NEXUS, dos documentos Foundry ou das instâncias colocadas nas fichas.
