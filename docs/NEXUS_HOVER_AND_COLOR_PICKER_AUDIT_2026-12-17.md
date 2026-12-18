# Auditoria: filtros de hover, `nexus-color-picker` e revisão dos testes

Branch: `ui/slop-cleanup-1.0.0.260`. Sem validação visual no Foundry VTT 14.360; versão, manifestos e
`nexus-library-final-overrides.css` intactos.

## 1. `.nexus-panel-window nexus-color-picker`
- **Origem:** `nexus-color-picker` é um *custom element* (`customElements.define` em
  `scripts/sheets/actor-sheet-v1.0.0.js`), usado como tag em 10 pontos de `actor-sheet.hbs`
  (painel Aparência Global). O host tem Shadow DOM; a caixa visível é pintada de fora.
- **Conclusão:** o seletor está **correto** (seletor de tipo, não de classe). Não há `.nexus-color-picker`
  em nenhuma folha. Nada foi removido; a suspeita anterior de erro de digitação estava errada.
- **Teste:** a asserção de presença do texto virou contrato de comportamento (elemento registrado,
  nunca seletor de classe, indicador de foco por teclado `:focus-within`).
- **Problema real (não corrigido aqui):** ~25 regras sobre o mesmo host, em 12 camadas do `v1`.
  Em janelas de painel, `v1` 1968/1978 (`!important`: altura 30px, borda 0, fundo transparente, padding 0)
  vencem as regras não importantes de `nexus-floating-panels.css` (altura 34px, borda 1px, padding 2px),
  que portanto não têm efeito nesses atributos. No inspetor de componentes, 1793 impõe 42px.
  Reescrever sem ver o resultado corre o risco de mudar o visual; fica para a auditoria de `!important`.

## 2. Filtros de hover (`filter: brightness()`)
Inventário inicial: 8 regras no `v1` (1.06, 1.08, 1.12, 1.15), 1 genérica no Design System (1.08)
e 2 neutralizações em `nexus-floating-panels.css` (`filter: none` em painéis de menu).

Cascata (especificidade calculada):
- `nexus-design-surface` é aplicada ao elemento raiz de todo app NEXUS (`design-system.js`). O filtro
  genérico do DS (especificidade 0,4,1) vence todas as variantes do `v1` (≤ 0,3,1) dentro desses apps.
  Logo 1.12, 1.15 e 1.06 nunca valiam; as de 1.08 só duplicavam.
- O portal `.nexus-floating-ui` fica no `body`, **fora** da superfície do DS: os botões dos trilhos
  dependem do `v1`, onde valia 1.15 (resto do sistema: 1.08): inconsistência real.
- O filtro genérico também acendia botões `:disabled`/`aria-disabled` no hover.
- Painéis de menu têm hover explícito (fundo/borda) e `filter: none`; mantido.

Mudanças:
| Regra | Ação |
|---|---|
| `.nexus-panel-window button:hover` e `...:hover:not(:disabled)` (1.08) | removidas (duplicam o DS) |
| `.nexus-resource-actions button:hover` (1.12, 1.15), `.nexus-save-group-library:hover` (1.12), design studio (1.06), `[data-action]` | removidas (anuladas pelo DS) |
| trilhos `.nexus-floating-left/right button:hover` | 1.15 → 1.08 |
| `.nexus-floating-left-rail/add/.nexus-layer-controls` | filtro removido; borda de hover mantida |
| DS genérico | `:hover:where(:not(:disabled,[aria-disabled="true"]))`; `:where` mantém a especificidade |
Sem novos `!important`, sem novos seletores.

## 3. Revisão das alterações nos testes (vs `main`)
Todas as asserções removidas foram conferidas contra emissores: nenhuma das classes é emitida por JS,
templates ou idiomas, e o redimensionamento atual é por borda (`edgeAt`), sem elementos de alça.
Substituídas por equivalentes quando o comportamento ainda existe:
- seta decorativa em pastas → contrato negativo (`::before/::after` em `custom-folder`);
- cartões do trilho flutuante → borda e fundo próprios (a sombra era anulada);
- cor/seletor de cor → contrato de comportamento (acima);
- compressão vertical das pastas → agora aponta para `.nexus-library-custom-folders` atual.
Lacunas conhecidas (cobertura que não existe mais para a Biblioteca atual): miniaturas quadradas,
títulos de cartão em até duas linhas e densidade de linhas de pasta dependem de classes novas e do
`nexus-library-final-overrides.css` (fora de escopo); precisam de teste no Foundry.

## 4. Pendências
- Validar no Foundry o feedback de hover (trilhos, painéis, botões desabilitados).
- Consolidar as camadas do `nexus-color-picker` (auditoria de `!important`).
- Tipografia (`font-size` < 11px) e `!important` restantes.
