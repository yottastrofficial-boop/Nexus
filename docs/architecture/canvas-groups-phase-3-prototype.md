# Fase 3 — protótipo isolado de containers DOM

**Base:** NEXUS 1.0.0.232 + fases 0–2 integradas  
**Branch:** `prototype/canvas-group-dom-containers-phase-3-2026-12-11`

## Auditoria de integração antes do protótipo

- O Canvas é `position:relative`; componentes são `position:absolute` com coordenadas em pixels.
- Não foram encontrados seletores de filho direto do tipo `.nexus-canvas > .nexus-component` na folha principal, no template e nos módulos centrais examinados.
- O controlador coleta componentes com `canvas.querySelectorAll(".nexus-component")`, portanto a consulta alcança descendentes aninhados.
- A árvore do template coloca guias e marquee antes dos componentes; a restauração do protótipo reinsere os componentes nessa região e preserva a ordem original por um índice temporário.
- O wrapper experimental ocupa o plano inteiro do Canvas, com origem (0,0), sem transform, filter, contain, isolation, opacity reduzida ou z-index próprio. Isso evita deslocar o sistema de coordenadas e evita criar stacking contexts desnecessários.
- Eventos continuam delegados no Canvas; superfícies e componentes mantêm pointer-events próprios.

## Risco legado identificado

A folha principal ainda contém regras antigas para `.nexus-group-container`: há uma regra de posicionamento e outra regra posterior que define `display:none !important`. Essa classe não deve ser reutilizada. O protótipo usa `.nexus-group-dom-layer`, nome novo e não incluído em seletores antigos.

## O que o protótipo entrega

- `buildGroupContainerPlan` cria uma árvore de renderização sem manipular DOM.
- Grupos vazios permanecem nós explícitos.
- Componentes sem grupo continuam na camada raiz do Canvas.
- A montagem rejeita hierarquias com referências inválidas ou propriedade duplicada.
- `renderCanvasGroupContainersPrototype` move os mesmos nós DOM para wrappers aninhados em uma chamada experimental opt-in.
- `flattenCanvasGroupContainersPrototype` desfaz a estrutura e restaura os componentes como filhos diretos do Canvas.
- Wrappers não criam stacking contexts próprios e ocupam a mesma origem global do Canvas.

## Limites e gates

Este módulo **não é chamado pela ficha de produção** e não é incluído no manifesto. Os testes automatizados verificam o plano lógico e contratos estáticos, mas não substituem um teste de navegador real no Foundry.

Antes de qualquer integração:
1. Executar o protótipo em uma página/harness de teste com Canvas real do Foundry.
2. Verificar coordenadas, stacking, seleção, hit-testing, inputs e foco.
3. Verificar rerender, múltiplas fichas, hidden/locked, movimento e restauração.
4. Repetir o teste com grupos aninhados de pelo menos três níveis.
5. Só então avaliar a troca do renderer estável.

O hotfix 1.0.0.232 continua intacto; este protótipo é reversível e não altera dados persistidos.
