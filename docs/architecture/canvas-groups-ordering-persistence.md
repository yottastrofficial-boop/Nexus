# Ordenação hierárquica, persistência e histórico do Canvas

**Base:** `fix/canvas-hierarchical-ordering`, encadeada à PR #263 e, por consequência, à PR #262.  
**Escopo:** corrigir a coerência das operações de camada e a preservação de ordem nos snapshots, sem alterar o renderer de produção nem introduzir novos campos persistidos.

## Modelo de ordenação confirmado

O Canvas possui três responsabilidades distintas:

1. **Ordem estrutural dos grupos:** a ordem das definições em `layout.groups` determina a sequência dos grupos irmãos na árvore.
2. **Ordem estrutural dos membros:** `group.componentIds` determina a sequência dos componentes diretamente pertencentes ao grupo; componentes sem proprietário aparecem conforme a coleção `layout.components`.
3. **Empilhamento visual:** `component.z` define a camada principal e `component.stackOrder` desempata componentes no mesmo nível. O renderer calcula `renderZ` a partir desses dois valores.

O campo `group.z` não é uma camada visual independente. Ele é derivado do menor `z` de todos os componentes descendentes e serve como resumo da subárvore.

Não foi adicionado um novo campo persistido de ordenação. As coleções e propriedades existentes cobrem o comportamento atual. Uma ordem única capaz de intercalar componentes e subgrupos como irmãos diretos exigiria um contrato adicional e permanece fora deste ajuste.

## Correções implementadas nesta branch

- A seleção de um componente agrupado é expandida para todos os componentes da subárvore do seu grupo proprietário mais próximo. Componentes soltos continuam sendo movidos individualmente.
- Reordenar um grupo antes/depois de um irmão altera a sequência da coleção `groups`; inseri-lo dentro de outro grupo acrescenta-o ao final dos filhos. Os descendentes permanecem ligados e ciclos são recusados.
- Operações mistas entre grupos e componentes não fingem uma posição relativa que o modelo de árvore atual não consegue representar.
- A ordenação de camadas atualiza a ordem visual, a sequência dos membros diretos e o `z` derivado de cada grupo.
- `stackOrder` é normalizado ao salvar e ao reordenar camadas, mantendo seu valor abaixo da faixa usada por `renderZ` e evitando que o desempate ultrapasse o nível `z`.
- Reordenações sem efeito retornam antes de capturar histórico.
- A mesclagem de snapshots preserva reordenações explícitas de `components` e `groups`, mantendo edições concorrentes em propriedades e registros adicionados por outro snapshot.
- Snapshots pendentes são disponibilizados ao histórico enquanto gravações estão enfileiradas.
- Undo/Redo é serializado; a entrada só é removida da pilha depois que a restauração é persistida com sucesso.

## Persistência e compatibilidade

`_readLayouts()` continua aceitando os formatos antigos já suportados: layout único, lista, coleção indexada e coleções legadas de componentes, cartões, elementos e grupos. A normalização continua trabalhando sobre cópias, preservando propriedades desconhecidas e sem executar migrações destrutivas.

A gravação continua passando por `_writeLayouts()` e sua fila por Actor. A ordem explícita é tratada como parte do snapshot, não como um novo campo de domínio.

## Testes adicionados

- Expansão de seleção para subárvore imediata e preservação de componentes soltos.
- Preservação de ordem de componentes e grupos durante a mesclagem de snapshots.
- Preservação de edições concorrentes e de registros adicionados em paralelo.
- Precedência da ordem mais recente quando o snapshot submetido não solicitou reordenação.
- Contratos de no-op e de restauração de histórico diante de gravações pendentes.

## Limites

- Esta branch ainda depende da PR #263 e da PR #262; nenhuma delas deve ser integrada fora de ordem.
- A CI desta branch ainda precisa ser executada após os commits.
- A homologação visual e funcional dentro do Foundry VTT 14.360 continua pendente.
- O renderer de produção permanece plano; esta mudança não reintroduz containers DOM.
