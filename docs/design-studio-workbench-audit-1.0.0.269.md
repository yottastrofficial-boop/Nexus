# Design Studio — auditoria pós E1–E7 e bancada central (branch `audit/design-studio-post-e1-e7-1.0.0.269`)

Base: `main` @ 31c5d948 (NEXUS 1.0.0.269). Sem alteração de versão, manifest, schema (continua 8) ou dados persistidos.

## Diagnóstico (provado em código + renderização local)
- Dados/cascata corretos: `systemUI` é a fonte visual, `systemComponentOptions` só comportamento, 26 componentes com cascata.
- A apresentação nunca foi reconstruída: a coluna central era uma pilha única (~3100 px) com demo, matriz, código, exemplos, aparência e propriedades.
- Bug: restaurar herança / resetar nível só funcionava no Button (guard de piloto não removido).
- 16 props e 9 valores de enum dos componentes da E6 sem rótulo pt-BR; dicionários de rótulos duplicados em 3 lugares.

## Mudanças desta branch
1. Rótulos de props/valores agora pertencem ao catálogo (`getSystemUIPropLabel`, `getSystemUIChoiceLabel` em `system-ui-components.js`); duplicatas removidas de `design-studio.js`.
2. Coluna central = visualizador fixo + bancada com abas (Aparência, Comportamento, Comparar*, Código*, Exemplos). *Só quando o componente tem. Aba escolhida é lembrada na sessão; troca de aba não re-renderiza.
3. Restaurar herança / resetar nível funcionam em todo componente com cascata.
4. Testes comportamentais novos: `tests/design-studio-workbench.test.mjs` (abas por componente, painel visível, troca sem re-render, restaurar em todos os componentes — com verificação por mutação do guard antigo).

## Etapa 2 (mesma branch)
5. Janela própria do Estúdio: 1200×760 iniciais, limitados à viewport (margem de 32 px), redimensionável, sem mínimos fixos. A Biblioteca continua 900×600 (`scripts/library/library-application.js`, intocada).
6. Árvore à esquerda dirige o escopo: "Toda a família" › Componente › Variantes (as variantes aparecem sob o componente selecionado; a variante em edição é a exibida na prévia). Os selects "Escopo de edição" e "Variante da prévia" foram substituídos por "Editando: Família › Componente › Variante".
7. Largura curta: as consultas de container existentes (≤720 px: 2 colunas; ≤520 px: empilhado) foram mantidas; as abas da bancada quebram linha.

## Etapa 3 (mesma branch)
8. Código gerado para todos os componentes (`scripts/core/system-ui-component-code.js`): roda o adapter real sobre um nó gravador montado a partir do catálogo e serializa HTML + CSS; Button mantém gerador próprio. Um único painel "Código" na bancada.
9. Raio global coerente: só os 8 componentes cujo padrão do catálogo é o raio global (button, icon-button, button-group, card, panel, popover, window, floating-panel) declaram herdá-lo; a UI e o DOM concordam. Campos nativos (text-field/textarea/select) agora recebem `borderRadius` na prévia (baseline dourado regenerado só para essas três chaves).
10. Tokens de chrome fixos (`--nexus-chrome-font-family/-font-size/-small-font-size/-control-height/-gap` em `nexus-design-system.css`): janelas e menus do NEXUS não variam com tema/perfil/densidade. Conteúdo de ficha e prévias de componentes continuam seguindo o perfil. `tests/chrome-size-independence.test.mjs` impede regressão (com exceções documentadas). Fonte monoespaçada para o chrome: **não aplicada**; é a troca de um token (`--nexus-chrome-font-family`), pendente de decisão.
11. Aba "Estrutura" na coluna direita: `container`/`border` (button, icon-button) e `tabStyle` (tabs: sublinhado, pílula, caixa, só texto) como props de estilo no nível **família** do cascade, sem variantes e sem novo formato (schema 8). Componente/variante ainda sobrescrevem. O adapter só escreve `data-*` quando o valor foge do padrão.
12. Árvore agrupada como a navegação do Material UI (`SYSTEM_UI_NAV_GROUPS`: Entradas, Exibição de dados, Feedback, Superfícies, Navegação, Utilitários). É só apresentação: a família do cascade continua sendo `category` (chave dos overrides salvos). "Toda a família <X>" e as variantes ficam sob o componente selecionado.
13. Layout: as 5 definições de `grid-template-columns` viraram 1 (efetiva anterior: 168–190 / 320+ / 250–310 px); blocos `@container` ≤720/≤520 preservados. O piso `min-width` do Estúdio caiu de 720 para 480 px (antes impedia alcançar os layouts adaptativos); no ≤520 o catálogo ganhou altura mínima.

## Etapa 4 — revisão geral da PR #336 (mesma branch)
Problemas encontrados e correções:
14. **Variante de prévia gravada no perfil.** Escolher uma variante na árvore gravava `systemComponentOptions.<c>.variant` e marcava o perfil como modificado. Agora há `_previewVariants` (por componente, só em sessão), `_effectiveVariant()` e `_viewProfile()` (cópia usada só por prévia e código; o rascunho nunca é mutado). O painel de comportamento mostra a variante persistida; mudar a variante configurada descarta a temporária; `_selectScope()` valida tudo antes de alterar qualquer estado.
15. **Gerador genérico não representava a prévia.** Emitia `<input type="checkbox">` para qualquer input, perdia `value/min/max/step/type/rows`, `<option>`, aninhamento (track>thumb) e raízes `<label>`. Reescrito: o HTML parte da **marcação real da prévia** (fonte única, sem tabela paralela de estrutura), o adapter real roda sobre essa árvore e o resultado é serializado; atributos nativos são atributos reais. `_prepareContext` renderiza a prévia antes e passa o HTML ao gerador.
16. **Button exportado sem slots.** Os `<span>` não tinham `data-nexus-ui-slot`, então `:slot(label)` não tinha alvo. Corrigido (ícones vazios continuam omitidos).
17. **Densidade não chegava aos componentes.** `layout.density`/`layout.spacing` só geravam tokens sem consumidores. Agora `layout.density` é um token global de **escala** (mesmo fator do tema) aplicado ao `padding` herdado dos componentes (override explícito vence; escala 1 não muda nada, baseline dourado intacto).
18. **Texto auxiliar do checkbox fora da raiz** (não atualizava nem exportava). Movido para dentro da raiz, oculto quando vazio.
19. **Prévia/código obsoletos ao editar opções estruturais** (`error`, `clearable`, `selected`, `defaultExpanded`, `showCloseButton`, `placement`, chip `selectable/label`). `PREVIEW_STRUCTURAL_OPTIONS` marca a prévia como obsoleta; ao confirmar (`change`) o Studio re-renderiza uma vez e devolve o foco. Um teste deriva a lista do comportamento real (falha se surgir uma opção nova obsoleta).

Testes novos/convertidos (Node + DOM mínimo, sem Playwright): `system-ui-generic-code` (estrutura = prévia nos 25 genéricos, atributos nativos, CSS por slot nos 26), `design-studio-preview-behavior` (26 raízes, nenhum controle morto, ARIA, estado nativo, abas, menu, classes sem CSS), `design-studio-global-preview` (paleta, tipografia, raio, densidade e limpeza; verificado por mutação), `design-studio-component-library` (reescrito de regex para comportamento), `design-studio-workbench` (variante de prévia, estrutura, re-render). 9 testes de leitura de fonte do `design-studio-preview` foram substituídos pelos comportamentais equivalentes.

Verificado: schema 8, `manifest.json`, `system.json` e versão inalterados.

## Etapa 5 — última revisão técnica da PR #336 (mesma branch)
20. **Parser estrito** (`parseSystemUIMarkup`): lança erro para tags abertas e não fechadas, fechamento que não corresponde à tag aberta, fechamento sem abertura, fechamento de elemento void (`</input>`), `<` solto, aspas de atributo sem fim e marcação vazia; void (`input, hr, img, br, source`) e `<x/>` fecham sozinhos. 8 testes novos (árvore balanceada, abertas, fechamentos incorretos, void, self-closing, inválidos/vazio, comentários/atributos com `>`, as 26 prévias reais).
21. **Raio `sharp` unificado em 0px**: o catálogo (`RADIUS_TOKENS`) usava 2px enquanto tema, inspetor da Biblioteca e o rótulo "Angular" usavam 0px. Agora painéis (tokens do tema) e componentes (catálogo) leem o mesmo valor; `soft` 5px e `rounded` 8px inalterados. Testes que fixavam 2px foram atualizados (não enfraquecidos); novo assert cruza `--nexus-radius-small` com o raio dos componentes.
22. **Alvo de checkbox/radio/switch ≥ 24px**: o `<label>` que envolve o controle ganhou `min-width/min-height: 24px` (o glifo nativo de 13/16/19px não muda). O clique no label aciona o controle. Teste verifica a regra CSS e que o controle está dentro do label. O verificador local ainda reporta o `<input>` de 16px porque mede o elemento nativo, não o label.
23. **`nexus-demo-button` x `nexus-system-button`**: decisão = **manter separados**. A classe de prévia depende da folha de estilos e dos tokens do NEXUS; o código exportado precisa funcionar fora dele. Os *valores* já vêm da mesma fonte (resolver + `resolveSystemUIButtonStructure`); só a casca de apresentação difere. Teste novo garante que o CSS exportado não usa token NEXUS sem fallback literal nem a classe da prévia.
24. **Coluna direita**: cada propriedade nomeia o nível exato da origem ("Herdado da família Ações", "Personalizado em Button", "Personalizado na variante Contained", "Herdado das configurações globais", "Padrão do catálogo") e há uma legenda da ordem da cascata. Teste cobre os 5 níveis e a leitura de outra variante.

## Pendente / decisões
- `button-group.spacing` só tem efeito com `attached: false` (documentado no teste).
- Fonte monoespaçada para o chrome: **não aplicada** (decisão do dono; é um token só).
- O verificador local ainda marca o `<input>` nativo (16px) como alvo pequeno; a área clicável real é o label (24px por CSS + teste), **não medida no Foundry**.
- Homologação manual no Foundry 14.360 **não realizada** (renders locais são aproximação).
- Triagem das outras PRs/branches do repositório não feita (nada foi fechado ou excluído).

## Etapa 6 — Estúdio compacto, linguagem do protótipo "Estilos de menu" (branch `design-studio/visual-refresh-1.0.0.270`)
25. A árvore de componentes lista só componentes; as variantes (Texto/Preenchido/Contornado) deixaram de ser itens de navegação e viraram estilos internos, escolhidos num seletor segmentado compacto no topo da prévia (Família · Componente · variantes).
26. Painel de propriedades sem texto explicativo: só o caminho do escopo, "Restaurar" e os campos. A origem de cada valor é um ponto (preenchido = definido; anel = herdado da família/global; apagado = padrão) com o nome no `title`; restaurar herança é um botão ↺.
27. Cabeçalho redundante da prévia do Button removido; coluna direita estreitada (190–220px).
28. Lógica, cascata e gerador de código inalterados; testes de estrutura atualizados para a nova interface.
Pendente: homologação visual no Foundry 14.360. `tests/validate-package.mjs` falha na `main` (README ainda cita 1.0.0.269 como estável com o pacote em 1.0.0.270), independente desta branch.

## Etapa 7 — botões e menus globais seguem a cascata de personalização
Diagnóstico: botões, campos e menus dos painéis, das janelas do Foundry e da barra lateral usavam só `--nexus-ui-*` e as 5 categorias legadas (`components.buttons/panels/…`); a cascata nova (família › componente) só atingia elementos `data-nexus-system-ui` (Estúdio/Biblioteca).
29. `getSystemUIThemeTokens(profile)` (resolver) → `--nexus-ui-button-radius`, `--nexus-ui-field-radius`, `--nexus-ui-select-radius`, `--nexus-ui-panel-radius`, `--nexus-menu-item-height/-min-width`, lidos de Button, Text Field, Select, Panel e Menu nos níveis componente/família (variante nunca vira global). Sem personalização o token é `initial` e o `var(token, fallback)` mantém a aparência atual.
30. `profileToThemeLayout` entrega os tokens; `applyThemeTokens` os grava (nome e valor validados) e os devolve a `initial` ao remover a personalização.
31. CSS: regra global de botões, campos, selects, cadeias legadas de botões/painéis/campos, mensagens do chat da barra lateral e menus/popups consomem os tokens; as abas da barra lateral (aplicações NEXUS) entram pela regra global de botões. O token da cascata tem prioridade sobre a categoria legada só quando foi personalizado.
Decisão: a **altura** do Button não é token global nesta etapa (botões de ícone, ações de recurso, trilhos, abas, controles de janela e Biblioteca têm dimensões próprias); será estudada à parte, separando Button, Icon Button e componentes especializados. O raio segue global.
Pendente: o restyle visual "Grafite" dos painéis do editor, da barra lateral e da Biblioteca ainda não foi feito; nada foi validado no Foundry 14.360.

## Etapa 8 — chrome do Estúdio no estilo "Grafite" (PR empilhado sobre #337)
Captura real do Foundry mostrou botões largos e preenchidos em todas as listas, texto centralizado, abas em blocos, texto explicativo e título duplicado. Agora: listas planas (28px, texto à esquerda, seleção em tinta), navegação direita em lista vertical, abas do centro com sublinhado, propriedades em grade compacta (rótulo pequeno + controle de 28px, valor só no campo), rodapé com ações planas e "Salvar" como única ação preenchida; removidos título duplicado e parágrafos descritivos. Só template/CSS; lógica, cascata e testes de comportamento intactos. Pendente: conferir no Foundry 14.360 (o renderizador local só aproxima o CSS base do Foundry).

## Etapa 9 — identidade padrão Grafite + ciano, árvore recolhível e topo útil (PR #338, sobre `main` 1.0.0.271)

**Diagnóstico.** O aspecto "azulado" vinha do único preset `nexus-dark` em `THEME_TOKENS` (`scripts/core/theme.js`), que alimenta `createDefaultDesignProfile`, `DEFAULT_LAYOUT` e, por cópia, todo perfil salvo (`normalizeDesignProfile` grava a paleta completa). O CSS não usa os hexes antigos fora de fallbacks `var(--x, #hex)`; portanto a fonte correta é o preset, não exceções no CSS.

**Padrão novo.** `nexus-dark`: painel `#1d252e`, superfície/cartão/menu `#242e39`, campo/canvas `#171c22`, elevado/hover/botão `#2b3743`, borda `#35424e`, texto `#e5ebf0`, secundário `#a0adb9`, destaque ciano `#68c5d8`. Botões comuns passam a ser grafite neutro; o ciano fica para seleção, foco, Salvar e o Button primário.

**Migração.** `LEGACY_NEXUS_DARK_PALETTE` (congelada) só reconhece perfis `nexus-dark` cuja paleta é *exatamente* o padrão antigo (e categorias de `components` ainda iguais ao padrão antigo derivado): recebem a nova identidade. Qualquer cor diferente = personalização e o perfil fica intacto. Idempotente, sem mudança de `schemaVersion`. Outros presets não mudam.

**Hierarquia do Button.** `primary` = `--nexus-highlight-color` (texto escuro); `secondary` = `--nexus-button-color` (grafite) com texto claro. Efeito colateral declarado: quem personalizou a cor de botões vê essa cor no `secondary` (antes, no `primary`) do componente Button.

**Família, Componente, Variante (implementação real).** *Família* = `category` do catálogo (Ações, Campos, Seleção…): é um nível real da cascata (`familyOverrides`), vale para todos os componentes daquela categoria. Não é o agrupamento da árvore (`SYSTEM_UI_NAV_GROUPS`: Entradas, Feedback…), que é só navegação e tem ids que coincidem por acaso (`inputs`). Decisão: manter os três níveis, mas nomear pelo efeito: "Todos em Ações" (dica lista os componentes afetados), nome do componente, e as variantes.

**Árvore.** Grupos recolhíveis (botão com `aria-expanded`); nasce aberto só o grupo do componente selecionado; a busca revela grupos com resultado sem alterar o estado escolhido pelo usuário; selecionar um componente abre seu grupo.

**Topo.** Nome do perfil + predefinição (só se diferente do nome) + indicador único de estado (antes no rodapé), seletor "Aplicar em" (Campanha / Meu usuário).

**Limpeza.** Removidas regras antigas da árvore (`h3` de família, aparência de item sobreposta pelo bloco Grafite).

**Não feito / pendente.** Fallbacks `var(--x, #hex)` legados (~640 linhas em 6 CSS, além de `scripts/`) **não** foram remapeados: vários testes fixam os literais e os tokens são sempre aplicados em runtime. Homologação manual no Foundry 14.360 **não** realizada. Altura global de Button segue como etapa própria.
