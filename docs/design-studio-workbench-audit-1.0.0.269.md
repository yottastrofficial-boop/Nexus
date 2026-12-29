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

## Pendente / decisões
- Coluna direita: já troca de conteúdo por categoria; falta decidir se deve mostrar o efeito da categoria no componente selecionado.
- Decidir fonte monoespaçada para o chrome.
- Teste de integração global→prévia (paleta/tipografia/raio/densidade dirigidos pelo Estúdio).
- Testes que leem fonte (`design-studio-preview`, `design-studio-component-library`) ainda são regex.
- Homologação manual no Foundry 14.360 não realizada (renders locais são aproximação, não homologação).
