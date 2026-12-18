# NEXUS — Revisão tipográfica (2026-12-18)

Branch: `ui/slop-cleanup-1.0.0.260`. Sem alteração de `main`, versão, manifestos, release ou PR. `nexus-library-final-overrides.css` intacto (diff vs `main` = 0).

## 1. Inventário inicial
- 588 declarações `font-size`/`font:` nas 6 folhas (v1 332, universal 98, DS 43, floating 72, final-overrides 31, sheet-quality 12).
- **159 abaixo de 11px** (o "~240" do pedido vinha de contagem anterior à limpeza): 10px ×106, 9px ×45, 8px ×5, 7px ×2, 6px ×1.
- 118 declarações já usam tokens; as variáveis globais `--nexus-font-size`, `--nexus-secondary-font-size` e `--nexus-value-font-size` tinham só 12 consumidores (todos no v1). O resto do texto é px fixo e não acompanha a escala global do Design System.
- Escala compartilhada já existente (`--nexus-type-title/section/body/label/meta`, mínimo 11px) usada por floating-panels e parte do v1. **Não foi criado segundo sistema tipográfico**: só se reutilizaram `--nexus-type-meta` e `--nexus-secondary-font-size`.

## 2. Diagnóstico
| Grupo | Problema | Gravidade |
|---|---|---|
| Biblioteca (cards, filtros, abas, fluxo, grafo, inspetor) | rótulos, inputs, botões e metadados em 9–10px, muitos com `!important` | Alta (legibilidade de controles) |
| Editor/painéis (tool-panel, inspector, reset, binding, alias) | rótulos e botões 9–10px | Média |
| Ficha (skill-row, sheet-element, recursos, ring, proficiência) | metadados 9–10px fixos; já havia overrides em `actor-sheet-quality` para 11px (sinal de que o alvo era 11) | Alta: ignorava a escala secundária configurável pelo usuário |
| Declarações mortas | 15 abaixo de 11px sobrescritas por regra posterior do mesmo seletor | Baixa (ruído) |
| Miniaturas de pré-visualização | UI reproduzida em escala reduzida (design-preview, saved-group-card, component-preview, meter-card-preview, theme-swatch, specimen, typed-card-preview) | Intencional |

## 3. Correções (por grupo)
1. **Mortas removidas (15)**: tamanho < 11px anulado por regra posterior do mesmo seletor.
2. **Ficha (16)** → `var(--nexus-secondary-font-size, 11px)`: metadados passam a seguir a configuração global "texto secundário" (9–16px, padrão 11).
3. **Chrome do editor/biblioteca (93)** → `var(--nexus-type-meta, 11px)`, o mesmo padrão já usado no v1 (linhas ~1613, 1641).
4. `.nexus-resource-ring-values input`: piso do `clamp()` 9px → token meta (o valor continua fluido até 16px).
- Herança preservada: Tema global → Categoria → Componente → Exceção. Nenhum JS, `design-profile`, `theme.js` ou migração de tipografia foi alterado; `component.fontSize/fontFamily` continuam herdando do layout.
- Sem novos `!important` e sem novos overrides; `!important` existentes foram mantidos (auditoria é a próxima etapa).

## 4. Preservado de propósito
- **33 declarações de miniaturas** (< 11px) e **2 em `final-overrides`** (fora de escopo).
- Hierarquia 11/12/13/15 intacta; tamanhos maiores (títulos, valores) não foram tocados.
- Temas Steam/Linux/Medieval: nenhuma regra de fonte por tema foi alterada.
- Nenhuma mudança de largura/padding para compensar: se o texto 10→11px não couber, tratar como problema de layout (ver §6), não voltar ao tamanho pequeno.

## 5. Testes
- Contratos revisados para comportamento, não número: `actor-sheet-component-visual-contract` (metadados usam token secundário), `editor-data-panel-contract` (token meta), `design-system-visual-quality` (o teste "evita 8/9px" afirmava 9px; agora afirma tokens).
- **Novo** `typography-legibility-contract.test.mjs`: nenhum texto real abaixo de 11px fora da lista de miniaturas; metadados da ficha consomem a escala secundária.
- `node tests/run-all.mjs`: 153/153. `node tests/validate-package.mjs`: rc=0. Chaves CSS balanceadas.
- Resultado: 573 declarações; 35 < 11px (33 miniaturas + 2 final-overrides).

## 6. Pendências
- Tamanhos "estranhos" (12.5, 13.1, 13.6, 16.8, 18.4…) ainda não consolidados; `.78em`/`0.78rem` isolados.
- Ainda há muito px fixo de 11–13px fora dos tokens (≈ 400 declarações): migrar para `--nexus-type-*` exige decidir caso a caso entre corpo/rótulo/meta; deixado para etapa própria.
- Escala global (`--nexus-font-size`, `--nexus-value-font-size`) segue com poucos consumidores.
- Tokens `--nexus-type-*` são definidos no escopo DS; v1 usa fallback `11px`. Portais fora do `nexus-design-surface` dependem do fallback.

## 7. Validação visual necessária no Foundry 14.360 (NÃO realizada)
Subir de 9/10px para 11px pode causar quebra de linha ou corte em: linhas de perícia (skill-row) e proficiência na ficha; cards e lista da biblioteca (títulos de 2 linhas, badges de atalho, facts do recurso); abas de seção e filtros da biblioteca em janela estreita; toolbar/nós do grafo de fluxo; inspetor de componentes (reset, binding); ring de recursos. Conferir nos 3 temas e com "texto secundário" em 9, 11 e 16px.
