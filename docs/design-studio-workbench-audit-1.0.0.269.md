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

## Pendente / decisões
- Árvore à esquerda com escopo Família/Componente/Variante (substituir o select "Escopo de edição").
- Coluna direita contextual e largura padrão da janela (900×600 está fixada em teste e é compartilhada com a Library — decisão do dono).
- Painel de código para componentes além do Button.
- Consolidar as 5 redefinições de `grid-template-columns` no CSS.
- Homologação manual no Foundry 14.360 não realizada.
