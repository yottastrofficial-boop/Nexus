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
4. Estúdio: grade redefinida 5 vezes (inclusive com `!important`) e responsividade por largura da tela; agora uma definição. (Correção 2026-12-24: a responsividade ainda era por `@media` da tela; só passou a ser por `@container` da janela no Lote 5c.)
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

## Lote 3 — consolidação de tokens, campos, seletor de propriedades (2026-12-23)

### Família oficial de tokens (nenhuma família nova)
| Papel | Família oficial | Observação |
|---|---|---|
| Cor (fundo, superfície, campo, texto, borda decorativa, hover) | `--nexus-panel-*` + `--nexus-highlight-color` | Saída dos temas (`theme.js`); as definições em CSS são só reserva |
| Geometria e tipografia dos menus | `--nexus-menu-*` (raio, alturas de campo/botão/compacta, aba, espaços) | Única fonte; definidos em `nexus-floating-panels.css` |
| `--nexus-ui-*` | Legado: alias de cor usado pelo chrome do Foundry e pela ficha | Não é mais consumido pelas regras dos menus; não remover (ficha) |
| `--nexus-menu-(text, border, muted, accent, field)` | Alias de cor legado | Sem uso nos menus; ainda lidos pelo bloco compartilhado com a Biblioteca (mantidos). `menu-surface` e `menu-raised` (sem uso) removidos |
Migrados nos menus: 69 usos de aliases/indefinidos (`--nexus-panel-highlight`, `-background`, `-input-bg`, `--nexus-menu-color`, `--nexus-ui-*`). Não eram definidos e caíam em cor fixa, ou seja, ignoravam o tema.
`--nexus-layer-depth` e `--nexus-layer-indent` **não são indefinidos**: são definidos inline em `actor-sheet.hbs`. `--nexus-inspector-*` (Biblioteca/inspetor de preview) e `--nexus-panel-highlight/-background/-canvas/-accent-soft` restantes ficam na Biblioteca e na ficha, fora do escopo.

### Contraste dos campos
Nova borda `--nexus-menu-field-border` = 42% do texto do tema sobre o fundo do painel; ≥ 3:1 nos 12 temas (calculado em teste). A borda decorativa do tema continua nas divisórias. Aplicada a 28 regras de campo e a busca, título de ação, captura de tecla e nome de fluxo. Altura de esses campos passou a `--nexus-menu-field-height`; raio, `--nexus-menu-radius`.

### Títulos
Escala única: título de seção 13px/650; subtítulo 12px/650; rótulo 11px. Removidos: `h3` de Configurações duplicado (15px × 13px), regra do primeiro título (12px) coberta por regras mais fortes, `h3` de Propriedades que repetia o título da janela, borda inferior do título do painel Aparência, e caixa alta com espaçamento de letras em 3 regras.

### Seletor de propriedades
35 regras em 4 camadas (177 `!important`) viraram **um** bloco: superfície, raio e sombra do menu de contexto universal, linhas planas sem divisórias, hover e foco por fundo do tema. Só posicionamento e `[hidden]` mantêm `!important`.

### Menus de contexto
O menu universal (`.nexus-universal-context-menu`) tem definição única, compartilhada com Canvas e Biblioteca; **não alterado**. O menu nativo do Foundry (`.context-menu`, `.application-menu`) passa a usar tokens do tema e `--nexus-popup-radius`.

### Pendente
- Revisão de composição visual dos painéis Organização, Aparência Global, Configurações, Comportamento, Estrutura de Dados e Propriedades **não foi feita com renderização**; o trabalho foi em tokens, camadas, alturas, títulos e bordas. Qualquer julgamento de beleza depende do Foundry.
- Tokens indefinidos que pertencem à Biblioteca/ficha.
- Janelas destacadas (sem `nexus-design-system`) usam só os valores de reserva.

## Lote 4 — cinco painéis, popups e mapa de Propriedades

Estado: implementado e coberto por testes de contrato. **Não validado visualmente no Foundry 14.360; nenhuma composição está homologada.**

### Avaliação e mudanças por painel
| Painel | Problemas encontrados | Implementado |
|---|---|---|
| Organização | Barra de ações em 4 camadas antigas em `nexus-v1.0.0.css` (cores fixas `#43546a/#263344`, 4 regras `!important`); itens do popup "Adicionar" caíam na regra genérica de botão do painel e apareciam como botões com borda de 32px dentro do popup | Definição única em `nexus-floating-panels.css` (botão padrão, popup no padrão do seletor de propriedades, ordenação em ícones de 28px); 4 camadas removidas de v1; popup e ordenação excluídos da regra genérica de botão |
| Configurações | Título interno "Organização" repetia o nome de outro painel; divisória em cada linha; campo numérico empilhado e limitado a 150px | Título "Grade e alinhamento"; divisórias removidas; linhas de 34px; número em linha (rótulo à esquerda, campo à direita) |
| Estrutura de Dados | 6 divisórias dentro do mesmo cartão de alias; texto literal "ORIGEM DO NEXUS" em caixa alta com letter-spacing | Divisórias de origem/vínculo/fórmula removidas (mantidas: criação/lista, lista/editor, ações); "Origem no NEXUS"; sem letter-spacing |
| Comportamento | ~10 divisórias aninhadas (fluxo > grupo > condição > ação > configuração); cor fixa `#e5b66d` em avisos | Divisórias por linha de condição, passo de ação, configuração de ação e cabeçalho de fluxo removidas (espaçamento agrupa; mantidas as de fluxo, grupo e execução). `#e5b66d` mantida: não há token de aviso e a regra proíbe nova família de tokens |
| Aparência Global | Divisória em cada uma das ~14 linhas; lista de 10 cores em coluna única | Divisórias removidas; grade de cores `auto-fit minmax(260px,1fr)` (2 colunas quando a janela comporta) |

### Popups internos auditados
- `.nexus-layer-add-options`: reconstruído (acima).
- `.nexus-property-options`: já consolidado no lote 3.
- `.nexus-text-font-menu`: já é uma camada única com tokens; mantido.
- `.nexus-universal-context-menu`: compartilhado com Biblioteca/Canvas; fora de escopo.

### Mapa das camadas de Propriedades (nada removido nesta etapa)
1. `nexus-v1.0.0.css` ~1330–1564 (44 regras, 42 `!important`): base do inspector — wrapper/abas ocultas, grid, campos, subseções, picker de cor, campo+reset, vínculo de dados.
2. `nexus-v1.0.0.css` ~1856–1934 (14 regras, 16 `!important`): ajuste de densidade/tamanho de janela — padding, gaps, fonte e altura de campos, grid de 2 colunas, reset e picker em linha.
3. `nexus-v1.0.0.css` ~2106–2431 (64 regras): seletor de propriedades, apresentação/representação de propriedades (em uso; já parcialmente consolidado).
4. `nexus-v1.0.0.css` ~2501–2546: bloco de grupo (`nexus-group-inspector-block`) e regra de apresentação, sem `!important`.
5. `nexus-floating-panels.css`: regras de fundação `html.nexus-design-system …` + a definição única (ex-bloco 1.0.0.61) no fim do arquivo.
As camadas 1 e 2 redefinem as mesmas propriedades (grid, campo, subseção, h5, reset) entre si e com a fundação. A consolidação exige decidir o vencedor de cada propriedade por `!important` → especificidade → ordem e confirmar o resultado renderizado; por isso **não foi executada sem validação visual**. Proposta: um passo com captura de tela do inspector (todos os temas) antes e depois, removendo primeiro as camadas 1+2 já cobertas pela definição única.

## Lote 5 — revisão estática dos menus e estados de edição do Estúdio (2026-12-24)

Estado: implementado e coberto por testes de contrato. **Sem renderização real (Foundry 14.360 ou navegador); nada aqui está homologado visualmente.**

### Revisão dos menus (auditoria de CSS, sem renderização)
Foram inspecionadas as regras de `nexus-floating-panels.css` dos painéis Estúdio, Propriedades, Estrutura de Dados, Comportamento e Organização. Inconsistências corrigidas com tokens compartilhados:
- Raios fora da escala (4px nos itens de componente e na navegação do Estúdio; fallback de 5px em 4 regras) agora usam `--nexus-menu-radius`.
- Alturas fora da escala: ações da paleta (30px) → compacta; ações do cartão de alias e botão de interação (30px) → altura de botão.
- Itens de componente e navegação do Estúdio passam a usar as alturas compacta e de controle.
- Cor fixa `#e5b66d` (4 regras de Comportamento) → `--nexus-state-warning`; a tecla em captura deixou de usar fundo/texto fixos e acompanha o tema.
- Nenhum `!important` novo (142 no arquivo, igual a antes).
Mantidos de propósito: linhas densas da lista de camadas (26px) e janela/abas da Biblioteca (fora do escopo).

### Estados de edição do Estúdio
A prévia é aplicada a cada edição; não há botão Aplicar. Estados:
| Estado | Condição | Indicador |
|---|---|---|
| Salvo | sem alterações pendentes | "Salvo"; Salvar e Descartar desabilitados |
| Prévia aplicada | prévia reflete o rascunho, ainda não persistido | "Prévia aplicada · não salvo" |
| Rascunho | há CSS inválido digitado que a prévia não reflete | "Rascunho · CSS inválido não aplicado" |
- O indicador atualiza ao vivo (antes só mudava ao renderizar e mostrava "Salvo" com alterações pendentes).
- CSS inválido não altera o último CSS válido; salvar fica bloqueado até corrigir ou descartar.
- Trocar de categoria ou de componente preserva o rascunho; recarregar os campos descarta apenas o texto inválido.
- Fechar o Estúdio com alterações pendentes pede confirmação; confirmar desfaz a prévia.
- Descartar e trocar de destino restauram o perfil salvo e voltam a "Salvo".

### Lote 5b — alturas que ignoravam os tokens
Verificação de cascata: duas regras antigas de `nexus-floating-panels.css` com `!important` fixavam campos em 34px e botões em 32px (e as linhas de checkbox em 30px), vencendo os tokens `--nexus-menu-*`; a altura configurada em `--nexus-control-height` não chegava a esses controles. Passaram a usar `--nexus-menu-field-height`, `--nexus-menu-button-height` e `--nexus-menu-compact-height` (checkbox: 30px → 28px por padrão), sem novo `!important`. O Estúdio (`.nexus-design-studio`) não é alcançado pelas regras genéricas de botão dos painéis, então suas regras próprias (especificidade menor) valem de fato. Guardado por `tests/menu-metrics-tokens.test.mjs`. Continua sem renderização real.

### Lote 5c — responsividade do Estúdio por largura da janela e herança viva no Inspetor
- **Estúdio:** o layout respondia à largura da **tela** (`@media`), então uma janela estreita numa tela larga nunca reorganizava os painéis. `.nexus-design-studio-shell` agora é um contêiner de tamanho (`nexus-design-studio`) e os pontos de quebra (850px: categorias sob o editor; 600px: uma coluna) usam `@container`. Teste: `tests/design-studio-container-layout.test.mjs`.
- **Inspetor:** os rótulos "Herdar do perfil (valor)" passaram a ser reaplicados quando o Design System anuncia mudança de perfil (`nexusDesignApplied`: salvar, prévia ou limpar prévia), sem precisar selecionar o componente de novo. A lógica está em `applyInheritedSheetUIAppearanceLabels` (`design-system.js`).
- **Ainda por `@media` (tela), de propósito não alterado:** os painéis flutuantes (`.nexus-panel-window`, largura padrão 400px) têm regras em 420/520/600/640px. Convertê-las para contêiner mudaria o layout padrão de 400px (ficaria em coluna única) e exige renderização real para decidir os pontos de quebra. Fica como pendência de homologação.

### Lote 6 — painéis restantes e responsividade dos painéis flutuantes (2026-12-24)
Estado: implementado e coberto por testes de contrato (`tests/menu-metrics-tokens.test.mjs`). **Sem renderização real; nada homologado visualmente.**

**Decisão de responsividade dos painéis flutuantes.** `NexusPanelWindow` é **não redimensionável** (`resizable: false`, largura definida por quem abre o painel, padrão 400px; comentário em `panel-window.js`: o redimensionamento quebra em ApplicationV2 desta build). A largura da janela só fica menor que o padrão quando a **tela** é menor (o CSS limita a `100vw - 12px`). Para esses painéis, `@media` pela largura da tela é portanto a medida correta; **não foram convertidos para `@container`**, e o layout padrão de 400px foi preservado. O Estúdio (redimensionável) usa `@container` (Lote 5c). Se os painéis passarem a ser redimensionáveis, essa decisão precisa ser revista.

**Problemas encontrados e corrigidos (Comportamento / Organização):**
- Botões de ação do cabeçalho de grupo ("+ Adicionar") e botões de ícone (`.is-icon`, ferramentas do cartão de comportamento) tinham regras compactas **sem efeito**: a regra genérica de botão do painel (especificidade maior) forçava altura de botão e fonte de 12px. Os ícones de 27–28px saíam em retângulos altos (largura 27px × altura 32px). Foram incluídos na lista de exclusão da regra genérica, assim como já estava `.nexus-inspector-section-heading button`, e passam a usar `--nexus-menu-compact-height` (também no lugar de 26/27/28px fixos).
- Itens do popup "Adicionar" (Organização) usavam a altura de botão de formulário (32px) enquanto o menu de contexto e os menus da Biblioteca usam `--nexus-popup-item-height` (34px). Passam a usar os tokens de popup (altura e raio).

**Revisados sem alteração (nenhum defeito concreto encontrado por análise de CSS):** Propriedades, Estrutura de Dados, Biblioteca (menus "novo"/ações), menu de contexto universal. Não houve ajuste de composição visual nesses painéis, pois isso exige renderização para decidir.
