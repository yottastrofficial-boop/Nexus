# NEXUS — Padronização de espaçamento e geometria da Biblioteca (2026-12-20)

Sem acesso ao Foundry VTT 14.360: **nada abaixo foi visto em tela**. Só foi verificado por testes automatizados (165/165, `validate-package` rc=0), que não provam aparência.

## Pedido
Padding de 8px em todos os menus e interfaces; painéis esquerdo e direito da Biblioteca com 200px; problema de hierarquia na Biblioteca; padronização visual dos menus da ficha/cartões sem "AI slop".

## O que foi feito
1. **Token único `--nexus-space: 8px`** (`nexus-design-system.css`, junto dos raios). Todo `padding` com valor solto de 5 a 16px (e equivalentes em `rem`) nos seis CSS e no CSS interno do seletor de cor da ficha passou a `var(--nexus-space, 8px)` (cerca de 700 declarações; formas curtas recomprimidas). O fallback garante 8px mesmo sem a classe `nexus-design-system`.
   - **Preservado de propósito:** `0`, valores compactos de até 4px (chips, marcadores, ícones), deslocamentos funcionais acima de 16px (espaço para ícone em campos de busca, recuos de lista) e `calc()/var()` existentes (recuo da árvore).
   - Número de `!important` inalterado (3780).
2. **Painéis laterais da Biblioteca com 200px:** havia cinco fontes concorrentes (196/264/270/232/clamp) e um piso de 190px na grade da navegação, enquanto o JS permitia 180px. Removidas as concorrentes; grade usa só `--nexus-library-navigation-width`/`--nexus-library-inspector-width` (padrão 200px); mínimo da navegação passou de 180 para 200 (`LIBRARY_PANEL_LIMITS`), igual ao do inspetor. Os painéis ainda podem ser alargados até 360/460px; larguras salvas abaixo de 200 são elevadas a 200.
3. **Hierarquia da árvore de pastas:** a indentação por nível era anulada por `padding-left: 0 !important` e substituída por `margin-left: 8px` por aninhamento — 8px por nível, metade da largura do botão de expandir (16px), o que deixava filhos e pais visualmente quase no mesmo nível. Agora cada linha recua `profundidade × 16px`, alinhando o ícone do filho sob o do pai; dois blocos com `!important` foram removidos.
4. **Teste novo** `spacing-and-library-geometry-contract` (3 testes; falham no CSS anterior). Contratos antigos com valores literais (3 arquivos de editor/Biblioteca) foram reapontados ao token/200px.

## Não feito, e por quê
- **Raios de borda:** variam por tema (`--nexus-radius-small/-panel` vêm do tema; ciberpunk 2–3px, medieval etc.). Uniformizar às cegas apagaria a identidade dos temas. Decisão pendente do responsável.
- **Hierarquia da área de resultados (cartões/lista/inspetor) e estilos de abas dos painéis do editor:** não consigo avaliar sem ver a tela; qualquer ajuste seria chute.
- **Cores, tipografia e `gap`:** fora do pedido.

## Riscos (só a homologação resolve)
- Controles com altura fixa que tinham padding vertical menor que 8px (5–7px) ganham até 3px; uma varredura automática de regras com `height` + `padding` não encontrou casos de corte, mas não cobre altura herdada/grade.
- Menus/linhas antes com 10–16px ficam mais densos.
- Navegação mais larga (mínimo 200) em janelas estreitas deixa menos espaço à lista.

## Homologação (Foundry 14.360; temas Padrão, Steam, Linux, Medieval)
Biblioteca: medir navegação e inspetor (200px), árvore com 3+ níveis, lista/cartões, janela estreita. Editor: Aparência global, Propriedades, Organização, Estrutura de dados, Configurações do editor, seletor de cor. Ficha: cartões, abas, menus. Verificar texto cortado em botões/campos e estados hover/foco/selecionado/desabilitado.

## Versão
`system.json` e `manifest.json` permanecem em 1.0.0.261, **já publicada**. Estas alterações não estão nela; para publicá-las é preciso uma nova build (1.0.0.262), decisão do responsável.
