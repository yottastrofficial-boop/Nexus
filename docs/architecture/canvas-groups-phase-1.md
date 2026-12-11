# Correção incremental — Reparentamento estrutural seguro em lote

**Base:** branch `fix/canvas-group-interactions`, após as correções de interação e desagrupamento. Este registro documenta uma correção incremental do roadmap; não substitui as etapas formais de apresentação, Inspector ou motor de layout da especificação principal.

## Diagnóstico

O fluxo anterior de `_setLayerParent` aplicava `reparentGroup` individualmente a cada grupo selecionado. Quando a seleção incluía um grupo e um descendente, ambos recebiam o destino diretamente, achatando a hierarquia. Em seleções mistas, componentes que já pertenciam à subárvore de um grupo movido também podiam ser reassociados individualmente e separados de seu proprietário original.

## Decisão

A movimentação em lote é uma transação estrutural. A seleção é reduzida às raízes mais altas selecionadas; somente essas raízes mudam de pai. Grupos descendentes mantêm suas relações. Componentes dentro das subárvores movidas acompanham o grupo e são excluídos da reassociação individual. Grupos irmãos podem ser movidos juntos sem alterar sua ordem relativa no array persistido.

## Implementação

- Adicionado `reparentGroups`, helper puro que valida a coleção inteira, rejeita IDs duplicados, grupos ausentes e ciclos, retorna raízes movidas e não muta a entrada.
- `_setLayerParent` passou a planejar todas as mudanças antes de capturar histórico ou gravar.
- Seleções de grupos e componentes são tratadas em conjunto, evitando separar componentes que já são carregados por uma subárvore selecionada.
- Operações sem mudança efetiva não gravam nem criam entrada de undo.
- A seleção é reconstruída com todos os descendentes dos grupos movidos após a persistência.

## Limites preservados

- Não foi introduzido um novo campo persistido de ordenação; a ordem relativa existente na coleção de grupos é preservada.
- A ordenação z dos componentes continua no modelo atual e será auditada separadamente.
- O renderer de produção continua plano: componentes permanecem filhos diretos do Canvas.
- Nenhuma migração ou escrita persistente é executada durante a preparação/renderização.

## Testes

- Grupo pai e descendentes selecionados juntos.
- Vários grupos irmãos selecionados.
- Ciclo e destino inexistente.
- ID duplicado e grupo inexistente.
- Imutabilidade da entrada e composição final dos descendentes.
- Ausência de histórico para no-op e uso do helper transacional pelo handler da ficha.

**Validação Foundry:** permanece pendente. CI e testes automatizados não substituem a homologação funcional/visual no Foundry VTT 14.360.
