# Reconstrução do Canvas — estrutura hierárquica ordenada

**Branch:** `rebuild/canvas-groups-from-zero-2026-12-13`  
**Estado:** primeira etapa implementada; integração completa ainda em andamento.

## Decisão de arquitetura

A organização do Canvas passa a ser tratada como uma árvore única de nós mistos:

- `group`: divisão estrutural que pode conter componentes e subgrupos;
- `component`: instância visual/funcional independente;
- raiz do Canvas: recebe grupos e componentes sem grupo.

A árvore de organização é a fonte para apresentar a hierarquia. Os registros de componentes e grupos continuam separados para preservar compatibilidade com layouts e Actors existentes.

## Problema do modelo anterior

O modelo legado guarda a relação de duas formas separadas:

- `group.parentGroupId` define o grupo pai;
- `group.componentIds` lista componentes diretamente associados.

Isso representa parentesco, mas não consegue registrar uma ordem única que intercale componentes e subgrupos irmãos. O painel de camadas acaba precisando apresentar categorias de filhos em blocos, em vez de refletir exatamente a ordem visual/organizacional desejada.

## Novo contrato de ordenação

A estrutura ordenada introduz dois campos opcionais:

- `layout.rootOrder`: ordem mista dos nós diretamente na raiz;
- `group.childOrder`: ordem mista dos filhos diretos de cada grupo.

Cada referência tem o formato `{ type: "group" | "component", id: string }`.

Exemplo:

```js
{
  rootOrder: [
    { type: "group", id: "identity" },
    { type: "component", id: "inventory" }
  ],
  groups: [
    {
      id: "identity",
      parentGroupId: "",
      componentIds: ["name", "lineage"],
      childOrder: [
        { type: "component", id: "name" },
        { type: "group", id: "details" },
        { type: "component", id: "lineage" }
      ]
    },
    {
      id: "details",
      parentGroupId: "identity",
      componentIds: []
    }
  ]
}
```

Os campos antigos continuam sendo lidos. Quando `rootOrder` ou `childOrder` não existem, o adaptador constrói uma ordem determinística compatível com os dados legados. Referências inválidas ou repetidas são ignoradas no modelo de leitura e registradas em diagnósticos; os dados de origem não são mutados.

## Primeira implementação

Arquivos:

- `scripts/core/canvas-structure.js`: constrói a árvore mista, calcula ancestrais/descendentes, mantém grupos vazios, preserva componentes soltos, registra inconsistências e oferece uma operação transacional de movimentação/reordenação de um nó.
- `scripts/sheets/actor-sheet-v1.0.0.js`: o painel de organização consome as linhas da nova árvore ordenada; a movimentação transacional grava `rootOrder` e `childOrder` sem alterar coordenadas. A operação respeita visibilidade e bloqueio próprios/herdados. A importação de layouts remapeia as referências tipadas de ordem para os novos IDs.
- `scripts/sheets/actor-sheet-listeners.js` e `templates/actors/actor-sheet.hbs`: arrastar um nó para o centro de um grupo o insere como filho; soltar na borda superior/inferior de um grupo ou componente insere antes/depois do nó; soltar no espaço vazio da árvore move para a raiz. O painel usa feedback visual de destino.
- O painel permite criar grupos vazios. Se um grupo estiver selecionado, o novo grupo é criado como seu subgrupo; caso contrário, é criado na raiz. Grupos ocultos ou bloqueados não aceitam novos subgrupos.
- `scripts/core/group-composition.js`: layouts automáticos de grupos respeitam a ordem mista de componentes e subgrupos; layouts legados sem `childOrder` preservam a ordenação anterior.\n- O cálculo legado de estado efetivo de visibilidade/bloqueio permanece temporariamente como adaptador, para não alterar várias responsabilidades na mesma etapa.
- `tests/canvas-structure.test.mjs`: cobre compatibilidade legada, grupos vazios, componentes soltos, ordem mista, ordenação da raiz, hierarquia aninhada, diagnósticos e movimentação transacional.

## Invariantes

1. Um componente pertence diretamente a no máximo um grupo.
2. Um grupo tem no máximo um grupo pai.
3. Grupos não podem formar ciclos.
4. Grupos vazios permanecem nós válidos da árvore.
5. Componentes soltos permanecem na raiz.
6. A ordem mista não altera a identidade nem as propriedades dos componentes.
7. Construir a árvore não modifica os dados persistidos.
8. Movimentar um nó deve alterar somente a relação estrutural e a ordem; não deve alterar coordenadas visuais.
9. A aparência do grupo não determina sua existência estrutural.
10. A árvore de organização não substitui o modelo de regras/dados do Actor.

## O que ainda não está concluído

Esta etapa não removeu os antigos módulos de interação, renderização, geometria ou composição. Eles ainda são consumidos por outros caminhos da ficha e da Biblioteca. Removê-los agora, antes de migrar esses consumidores, deixaria imports e operações incompletos.

Próximas etapas:

1. Ligar as operações de arrastar/reordenar da árvore ao novo contrato `rootOrder/childOrder`.
2. Migrar seleção, movimentação e operações em lote para consumir o modelo estrutural único.
3. Concluir reordenação em lote e integração com operações de agrupar/desagrupar, duplicação e undo/redo.\n4. Separar Grupo organizacional de Container espacial, sem converter automaticamente dados legados.
4. Substituir o renderer antigo por um renderer novo, isolado e testável; qualquer reparentagem DOM requer teste específico no Foundry.
5. Migrar Biblioteca, duplicação, importação/exportação e undo/redo.
6. Remover módulos e testes antigos somente depois que não houver consumidores e os contratos substitutos estiverem cobertos.

## Validação necessária

Os testes Node e o CI verificam a lógica e a integridade do pacote, mas não comprovam o funcionamento visual no Foundry VTT. A homologação manual continua obrigatória para árvore, drag-and-drop, seleção, movimento, resize, visibilidade, bloqueio, undo/redo e reabertura de fichas.
