# Padrão visual dos menus — candidato (2026-12-23)

Estado: **candidato a padrão, não homologado.** Aplicado somente ao Estúdio de Aparência e ao painel Propriedades. Nenhuma renderização real (Foundry 14.360 ou navegador) foi feita; testes automáticos comprovam contratos de CSS, não qualidade visual.

## Decisões do padrão (fonte única: `styles/nexus-floating-panels.css`)
| Elemento | Decisão | Por quê |
|---|---|---|
| Abas | Sublinhado de 2px na cor de destaque, 38px de altura, 12px de fonte, 12px de margem interna, sem caixa nem arredondamento; fixas (sticky) no topo dos painéis | Uma forma só de indicar "onde estou" (cor + traço), sem competir com botões; texto à esquerda lê-se como título de seção; sem caixas nem raio a harmonizar em cada tema |
| Campo / seletor | 34px, raio do controle (6px), borda do tema, fundo `--nexus-panel-input` | É o alvo principal de toque/clique em formulários: o mais alto da tela |
| Botão de ação | 32px, mesmo raio | Um pouco menor que o campo: o formulário continua sendo o foco |
| Ação compacta (cabeçalho de seção) | 28px, fonte 11px | Fica na linha do título sem desequilibrá-lo |
| Controle de ícone | Ao lado de um campo, adota a altura do campo; em lista densa, a do botão | Alinha por contexto, não por número fixo |
| Hierarquia de texto | Título de subseção 12px/650 em cor primária; rótulo de campo 11px/550 em cor secundária | Antes o título e o rótulo eram ambos 11px secundários |
| Divisão | Separador fino só entre seções; sem cartões aninhados | Menos bordas, leitura contínua |
| Estúdio | Abas no topo, editor + prévia abaixo (prévia 34% da janela, entre 250 e 320px); janela estreita (<680px) empilha a prévia sob o editor | O trilho lateral de 130px espremia 7 abas; a prévia nunca é escondida |

## Aplicação aos demais menus
Cada painel usa `.nexus-panel-window .nexus-menu-panel`; basta classes de abas já cobertas (`.nexus-inspector-tabs`, `.nexus-data-mode`, `.nexus-design-studio-nav`) e tokens `--nexus-menu-*`. Regra de ouro: remover a camada antiga do painel em vez de sobrepor.

## O que a revisão crítica encontrou e corrigiu
1. As abas de Propriedades **não** usavam o padrão: uma camada "1.0.0.61" com `!important` (gap 14px, 34px, 11px, borda inferior) ainda vencia. Removida (23 `!important`) junto com outras duas camadas de abas.
2. `--nexus-panel-input-bg` não existia: campos dos painéis ficavam com cor fixa em todos os temas. Agora usam `--nexus-panel-input` (do tema).
3. Dois raios concorrentes para controles (6px e 7px); unificados em 6px para painéis e Estúdio. A Biblioteca mantém o seu.
4. Estúdio: grade redefinida 5 vezes (inclusive com `!important`) e responsividade por largura da tela; agora uma definição e `@container` pela largura da janela.
5. Alturas: 33/34/35/30/29/25px para a mesma função; agora campo 34, botão 32, compacta 28.

## Contraste (calculado nos 12 temas de `THEME_TOKENS`)
Sublinhado/painel: 6,2–10,2:1 (mín. exigido 3:1). Texto da aba ativa: 12,8–15,2:1. Inativa: 6,6–8,3:1 (mín. 4,5:1). Coberto por teste. **Atenção:** a borda dos campos sobre o painel é 1,9–2,8:1 (abaixo de 3:1 para limite de controle); é definida pelos temas e não foi alterada. Os temas "Steam" e "Linux" citados no pedido não existem no catálogo atual (existem `nexus-dark`, `color-*` e `style-*`).

## Problemas visuais que ainda considero abertos
- Borda de campo com baixo contraste em todos os temas (acima).
- Propriedades ainda tem um bloco de regras "1.0.0.61" com muitos `!important` (campos, subseções, valores); a composição não foi redesenhada, apenas alinhada ao padrão.
- A cor do título "h3" do painel vem de duas folhas (foundation oculta; v1 define 14px). Revisar na rodada dos demais painéis.
- Tokens `--nexus-inspector-*` e `--nexus-layer-depth` são usados sem definição (caem em fallback); fora do escopo, a limpar.
- Três famílias de token coexistem (`--nexus-menu-*`, `--nexus-ui-*`, `--nexus-panel-*`).

## Validação pendente no Foundry 14.360
1. Estúdio: abas sem corte, proporção editor/prévia, janela estreita (prévia abaixo), grades de cor/ajustes fluidas.
2. Propriedades e Estrutura de Dados: abas fixas no topo sem sobrepor conteúdo, cor de fundo correta em cada tema, nenhuma rolagem horizontal indevida.
3. Campos com a cor do tema (antes eram fixos).
4. Cada um dos 12 temas: sublinhado visível, hover, foco por teclado.
5. Ficha, Canvas e Biblioteca idênticos ao anterior.
