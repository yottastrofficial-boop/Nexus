# Fase 1 — correção inicial do movimento de grupos

**Branch:** `fix/canvas-group-mixed-lock-movement-2026-12-12`  
**Base:** `main`  
**Escopo:** interação de movimento de grupos na ficha Canvas.

## Alterações

- O movimento de um grupo deixa de ser recusado apenas porque um descendente individual está bloqueado.
- O grupo e seus ancestrais continuam atuando como limites estruturais: se o próprio grupo ou qualquer ancestral estiver bloqueado ou oculto, a operação não começa.
- Em uma seleção mista, os membros bloqueados ou ocultos permanecem selecionados visualmente, mas apenas os descendentes elegíveis entram no gesto de movimento.
- Se nenhum descendente for elegível, o gesto não é iniciado; portanto, não captura histórico nem salva alterações.
- A política de elegibilidade foi extraída para `getMovableGroupElements`, compartilhando os critérios de visibilidade e bloqueio já usados no movimento por teclado.
- Removida uma reconstrução duplicada e consecutiva da hierarquia durante `_saveCanvas`.

## Testes adicionados

O teste `tests/canvas-interactions-locks.test.mjs` cobre:
- grupo desbloqueado com descendentes elegíveis, bloqueados e ocultos;
- ancestral bloqueado;
- ancestral oculto;
- grupo diretamente bloqueado;
- seleção sem qualquer descendente elegível;
- contrato de integração de `beginGroupMove`, preservando a seleção completa e movimentando somente os elegíveis.

## Limites desta entrega

Esta alteração corrige uma inconsistência específica de interação; não implementa containers DOM e não substitui o renderer estável. Também não comprova, por si só, a homologação visual no Foundry VTT.

## Validação pendente

- Execução da suíte automatizada pelo CI da branch.
- Teste manual no Foundry VTT 14.360 com grupo de três ou mais níveis, incluindo descendentes bloqueados/ocultos.
- Conferência de Undo/Redo, persistência após reabrir a ficha e seleção por mouse/teclado.
