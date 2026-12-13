# Reconstrução do Canvas — estrutura hierárquica ordenada

**Branch:** `rebuild/canvas-groups-from-zero-2026-12-13`  
**Estado:** etapa estrutural inicial integrada; substituição completa do subsistema antigo ainda não concluída.

## Decisão de arquitetura

A organização do Canvas passa a ser representada por uma árvore única de nós mistos:

- `group`: divisão estrutural que pode conter componentes e subgrupos;
- `component`: instância visual/funcional independente;
- raiz do Canvas: recebe grupos e componentes sem grupo.

Os registros de componentes e grupos permanecem separados para preservar compatibilidade com layouts e Actors existentes. A árvore é uma projeção estrutural determinística construída a partir desses registros.

## Contrato de persistência

O modelo legado continua sendo a fonte da relação de propriedade:

- `group.parentGroupId` define o grupo pai;
- `group.componentIds` lista os componentes diretamente pertencentes ao grupo.

A nova camada acrescenta ordenação mista opcional:

- `layout.rootOrder`: ordem dos nós diretamente na raiz;
- `group.childOrder`: ordem dos filhos diretos de cada grupo.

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

Quando os campos de ordem não existem, a camada cria uma ordem determinística compatível com os dados legados. Referências inválidas, obsoletas ou repetidas são ignoradas na projeção e registradas em diagnósticos; a leitura não altera os dados de origem.

## Implementação desta etapa

- `scripts/core/canvas-structure.js`: constrói a árvore mista, calcula pais, profundidade e descendentes, preserva grupos vazios e componentes soltos, registra inconsistências e oferece movimentação/reordenação transacional.
- `scripts/sheets/actor-sheet-v1.0.0.js`: o painel de organização consome as linhas da nova árvore. A movimentação grava `rootOrder` e `childOrder` sem alterar coordenadas e respeita visibilidade/bloqueio próprios e herdados. A importação de layouts remapeia IDs das referências de ordem.
- `scripts/sheets/actor-sheet-listeners.js` e `templates/actors/actor-sheet.hbs`: arrastar para o centro de um grupo cria relação de subgrupo/filho; soltar nas bordas superior/inferior de grupos ou componentes insere antes/depois; soltar no espaço vazio move para a raiz.
- O painel permite criar grupos vazios. Com um grupo selecionado, cria um subgrupo; sem grupo selecionado, cria na raiz. Grupos ocultos ou bloqueados não aceitam novos subgrupos.
- O agrupamento de uma seleção mista usa uma transação estrutural: normaliza nós selecionados para as raízes das subárvores, move grupos sem achatá-los, transfere componentes diretos e atualiza `rootOrder`/`childOrder` dos níveis afetados.
- `scripts/core/group-composition.js`: layouts automáticos respeitam a ordem mista de componentes e subgrupos. Layouts sem `childOrder` preservam a ordenação anterior.
- `tests/canvas-structure.test.mjs`: cobre compatibilidade legada, grupos vazios, componentes soltos, ordem mista, hierarquia aninhada, diagnósticos e movimentação.
- `tests/canvas-group-layout-order.test.mjs`: cobre ordem mista em layouts automáticos e compatibilidade de layouts legados.
- `tests/actor-sheet-editor-regressions.mjs`: cobre os pontos de integração da árvore, criação e drag-and-drop.

## Invariantes pretendidos

1. Um componente pertence diretamente a no máximo um grupo.
2. Um grupo tem no máximo um grupo pai.
3. Grupos não podem formar ciclos.
4. Grupos vazios permanecem nós válidos.
5. Componentes sem grupo permanecem na raiz.
6. A ordem mista não altera identidade nem propriedades dos componentes.
7. Construir a árvore não modifica dados persistidos.
8. Movimentar um nó altera relação estrutural e ordem, não coordenadas visuais.
9. A aparência do grupo não determina sua existência estrutural.
10. A árvore organizacional não substitui os dados/regras do Actor.

## Limites conhecidos

Esta entrega não representa ainda a substituição integral do subsistema legado. Os módulos antigos de hierarquia, geometria, renderização e composição continuam em uso por outras operações da ficha e da Biblioteca. Não foram removidos para evitar imports quebrados e perda de funcionalidades não migradas.

Ainda precisam ser migrados e validados:

1. Agrupamento/desagrupamento de seleções e operações em lote.
2. Duplicação de grupos e subárvores.
3. Biblioteca: salvar, inserir, importar e exportar grupos/layouts com IDs remapeados.
4. Histórico/undo-redo para todas as operações estruturais.
5. Separação explícita entre grupo organizacional e container espacial.
6. Renderer e geometria, com testes de integração no Foundry VTT.
7. Remoção dos módulos antigos somente quando todos os consumidores tiverem sido migrados.

## Validação

Os testes Node e o CI verificam a lógica e a integridade do pacote, mas não comprovam o funcionamento visual no Foundry VTT. A homologação manual continua necessária para árvore, drag-and-drop, seleção, movimento, resize, visibilidade, bloqueio, undo/redo, importação/exportação e reabertura de fichas.


## Transações de movimentação e desagrupamento — build 1.0.0.242

A camada estrutural agora oferece transações para operações em lote:

- `moveCanvasNodes`: normaliza seleções mistas, evita mover descendentes duas vezes, valida ciclos e atualiza simultaneamente a propriedade dos nós e a ordem dos pais de origem/destino.
- `ungroupCanvasNodes`: remove grupos selecionados e promove seus filhos na posição original, reconstruindo `rootOrder` e `childOrder` em todos os níveis sobreviventes. Grupos intermediários não selecionados permanecem intactos, mesmo quando contêm grupos selecionados mais abaixo.

Os comandos de reparentamento da árvore e de desagrupamento usam essas transações, evitando que caminhos legados alterem apenas `parentGroupId` ou `componentIds` e deixem a ordem persistida desatualizada.

A versão 1.0.0.242 passou pelas regressões automatizadas para movimento misto, ciclos, desagrupamento aninhado e preservação da ordem. A release e a sincronização do manifesto foram confirmadas; a homologação funcional no Foundry VTT 14.360 continua pendente.
