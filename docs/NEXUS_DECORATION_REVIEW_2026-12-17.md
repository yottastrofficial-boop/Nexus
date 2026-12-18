# Revisão de gradientes, sombras e efeitos decorativos — NEXUS 1.0.0.260

Branch: `ui/slop-cleanup-1.0.0.260` (base: `main` 1.0.0.260). Versão, manifestos e
`nexus-library-final-overrides.css` não foram alterados. **Nada foi validado visualmente no
Foundry VTT 14.360**; os testes automatizados cobrem contratos de texto/estrutura, não aparência.

## Método
1. Inventário de cada declaração `background` com gradiente, `box-shadow`, `filter`,
   `backdrop-filter`, `transform` de elevação e `animation` nas folhas vivas.
2. Prova de emissão: classe só é "viva" se aparecer como token inteiro em JS, templates ou idiomas
   (ou em prefixo que realmente monta classes). Substring não vale.
3. Prova de cascata: uma declaração só foi removida por estar sobreposta quando havia outra regra
   `!important` de mesma ou maior especificidade, ou carregada depois com o mesmo seletor, que
   a anulava para todos os elementos que a regra alcança.
4. Cada grupo foi testado (`node tests/run-all.mjs`, `tests/validate-package.mjs`) antes do commit.

## Classificação
| Categoria | Exemplos | Decisão |
|---|---|---|
| Função/dados | grade de pontos do canvas, anel de recurso (`conic-gradient`), progresso do chat, linha de redimensionar coluna, indicadores de drop, anéis de foco/seleção, barras ativas (`inset`), marcadores de drop da árvore | Preservado |
| Identidade de tema | cabeçalho de ficha Linux/Medieval, fundo e botões "vidro" do Steam em janelas, bordas duplas Medieval | Preservado |
| Sobreposição (já invisível) | sombras de janela/grupo/componente/abas/trilhos, blur dos trilhos, gradientes de janelas de tema, fundos de `.nexus-library-details` e `.nexus-sheet-element` | Removido (sem efeito visual esperado) |
| Decoração viva | gradiente do medidor de ativo, blur em `#controls` nativo, 8 sombras diferentes em menus | Simplificado ou unificado |
| Sobreposição de CSS morto | cartões da Biblioteca antiga, preview legado, pastas antigas | Removido (sem emissor) |

## Mudanças com efeito visual esperado
- `.nexus-asset-meter-fill`: gradiente claro→escuro vira cor sólida do recurso.
- Menus/popovers/listas flutuantes: uma única sombra (`--nexus-shadow-overlay`), em vez de 8 valores.
- `#controls` (Foundry nativo): sem `backdrop-filter` (o fundo já é 94% opaco).
- Botões laterais do Steam: sem gradiente (o Design System já definia o fundo).

## Números (main 1.0.0.260 → branch)
| Folha | Linhas | `!important` | `box-shadow` | Gradientes |
|---|---|---|---|---|
| `nexus-v1.0.0.css` | 8473 → 6295 | 3849 → 2540 | 188 → 141 | 42 → 10 |
| `nexus-design-system.css` | 2335 → 1931 | 769 → 526 | 57 → 52 | 0 |
| `nexus-universal-library.css` | 5532 → 4512 | 1387 → 1257 | 82 → 75 | 3 |
| `nexus-floating-panels.css` | 2095 → 2072 | 118 | 29 → 28 | 0 |
Os números medem remoção de CSS morto e sobreposto; **não** são o critério de qualidade.

## Pendências
- Homologação visual no Foundry (todos os temas, estados e larguras).
- `filter: brightness()` em hover: há sobreposição entre `v1` e Design System; não foi possível provar
  quais são anuladas sem inspeção visual.
- Botões "vidro" do Steam (`!important`) e gradiente de fundo da ficha Steam: mantidos como identidade.
- Fontes abaixo de 11px (~240 no `v1`) e ~2500 `!important` restantes no `v1`.
- Sombras de `.nexus-library-component`/cartões salvos e demais regras da Biblioteca dependem da
  camada `nexus-library-final-overrides.css` (fora de escopo).
- `.nexus-panel-window nexus-color-picker` é um seletor de elemento correto (custom element); a suspeita de erro de digitação registrada antes estava errada. Ver `docs/NEXUS_HOVER_AND_COLOR_PICKER_AUDIT_2026-12-17.md`.
