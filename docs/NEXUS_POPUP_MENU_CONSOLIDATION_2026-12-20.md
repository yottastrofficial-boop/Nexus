# Consolidação dos menus suspensos — 2026-12-20

Estado: implementado e coberto por testes automatizados (166/166, `validate-package` ok). **Não validado visualmente no Foundry 14.360.** Documento histórico de uma etapa, não é especificação do sistema inteiro.

## Diagnóstico (medido)
- Menu "Novo" da Biblioteca estilizado em 6 pontos de 3 folhas; menu de ações em 7; menu de contexto em 4.
- Raios 6/7/8/9px, larguras mínimas 130–224px, fontes 11 e 12px e gaps 2/3/6px conviviam; sombra `0 14px 34px #0009` fixa com `!important` em um deles. Nenhum respeitava `--nexus-radius-*` do tema (cyberpunk usa 2–3px).
- `context-menu.js` fixava largura em linha (248/236px), duplicando o CSS.

## Mudanças
- Tokens `--nexus-popup-*` em `nexus-design-system.css` (raio do contêiner = `--nexus-radius-panel`, do item = `--nexus-radius-small`).
- Menu de contexto: definição única, sem escopo de classe do `html` (janelas destacadas não recebem `nexus-design-system`).
- Menus da Biblioteca: um bloco único no fim da cascata (`!important` mantido só porque `.nexus-library-commandbar button` impõe padding com `!important`).
- 44 regras concorrentes removidas; `!important` global 3780 → 3683.
- Popovers de filtro da lista e de fonte do texto passam a usar `--nexus-popup-radius`.
- JS: removidas larguras em linha; posicionamento funcional permanece em linha.
- Hover agora só muda o fundo; o anel de foco aparece apenas em `:focus-visible`.

## Efeitos visuais esperados (a homologar)
Largura única 248px (antes 248/270); fonte 12px; sombra mais leve; raios seguem o tema; item sem borda no hover.

## Não feito
Raios literais restantes (~430), 42 tamanhos de fonte, cores literais, ficha de personagem, editor, painéis flutuantes, temas: dependem de captura de tela / homologação.
