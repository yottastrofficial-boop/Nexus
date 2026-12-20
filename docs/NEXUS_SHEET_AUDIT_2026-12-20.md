# Ficha de personagem — auditoria e Lote 2 (tipografia) — 2026-12-20

Estado: implementado e coberto por testes (166/166, `validate-package` ok). **Sem validação visual no Foundry 14.360.** Documento histórico de uma etapa.

## Métricas antes (escopo: regras cujo seletor é da ficha — `.nexus-sheet`, `.nexus-canvas`, `.nexus-component`, `.nexus-design-surface`, `actor-sheet`, `nexus-token-`, `nexus-group-surface`, `nexus-resource`, `nexus-alias`, `nexus-property-picker`)
- 659 regras em 6 folhas (512 em `nexus-v1.0.0.css`, 77 em `nexus-design-system.css`, 45 em `nexus-floating-panels.css`).
- `!important`: 700 (557 em `nexus-v1.0.0.css`).
- `border-radius`: 95 declarações, 65 literais (15 valores distintos; dominam `0`, `2px`, `8px`, `4px`, `50%`).
- `font-size`: 69 declarações, 44 literais (14 valores; 11px ×18, 12px ×11).
- Cores: 124 fixas fora de `var()` (74 distintas; boa parte é a paleta do tema Steam) e 278 em fallbacks de `var()` (não são problema).
- Regras idênticas repetidas (mesmo seletor e corpo): 0. Regras de tema no escopo: 6.
- JS: `actor-sheet-v1.0.0.js` 269 KB (27 `addEventListener`, 36 `querySelectorAll`); `actor-sheet-listeners.js` 97 KB. Não auditado em profundidade nesta etapa.

## Lote 2 — tipografia (feito)
32 declarações `font-size` da ficha com 11/12/13/15px passaram a usar `--nexus-type-meta/body/section/title` (fallback = valor antigo). Os tokens só existem no Design System e nenhum script os altera, então o resultado visual é idêntico hoje; passa a haver ponto único de ajuste. Tamanhos de 16 a 22px (números e títulos grandes) ficam como estão. 3 contratos de teste que citavam o valor literal foram reapontados ao token.

## Adiado, com motivo
- Raios, espaçamentos e cores (Lotes 3–4): mudam a aparência por tema (o cyberpunk usa raios de 2–3px) e exigem captura de tela para decidir.
- Composição (Lote 5) e JavaScript (Lote 6): exigem leitura da estrutura real e, para o JS, métricas; não foram iniciados.
