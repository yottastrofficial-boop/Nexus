# Auditoria visual dos painéis do Editor de Fichas — 2026-12-16

Estado: **Fase 1 (auditoria) concluída; Fase 2 (fundação) iniciada**. Nada aqui foi validado dentro do Foundry.

## Painéis e origem
| Painel | Chave | Origem | Raiz de estilo |
|---|---|---|---|
| Configurações do Editor | `settings` | `actor-sheet.hbs` `[data-tool-panel]` | `.nexus-settings-panel` |
| Propriedades | `component` | idem | `.nexus-component-editor` |
| Aparência Global | `style` | idem | `.nexus-menu-panel` genérico |
| Organização | `layers` | idem | `.nexus-layer-panel` |
| Estrutura de Dados | `aliases` | idem | `.nexus-alias-manager` |
| Comportamento | `behavior` | idem | `.nexus-behavior-editor` |
| Biblioteca | `library` | ApplicationV2 própria (`library-application.js`) | `.nexus-library-application` |

Os seis primeiros são movidos para janelas `NexusPanelWindow` (`panel-window.js`) e compartilham `.nexus-panel-window .nexus-menu-panel`. A fundação comum já existe em `nexus-floating-panels.css` (linhas ~77–430) e tokens `--nexus-menu-*` em `nexus-design-system.css`; **a inconsistência vem de CSS por painel em `nexus-v1.0.0.css` que ignora essa fundação**.

## Medições (estáticas)
- `!important`: v1 5230, universal-library 1042, design-system 769, floating-panels 27 — a camada que deveria dominar (floating-panels) é a que menos consegue vencer.
- Tamanhos de fonte em v1: 8/9/10px somam >350 declarações; só 11–13px seriam legíveis em painéis densos.
- `border-radius` em v1 com 8+ valores (2,4,5,6,7,8…) onde o token único é `--nexus-menu-radius: 7px`.
- Regras com fonte <11px por família de painel (antes): Comportamento 45 (19 com `!important`), Aparência 35, Propriedades 26 (10), Organização 11, Estrutura de Dados 9, Configurações 2.

## Feito nesta etapa
- Tokens `--nexus-type-{title,section,body,label,meta}` (15/13/12/12/11px) no bloco compartilhado.
- 128 declarações <11px das famílias de painel agora usam `var(--nexus-type-meta, 11px)`.
- `tests/editor-panels-typography.test.mjs` impede regressão.

## Pendente (nesta ordem)
1. Raios, espaçamentos e alturas de controle por painel → tokens (`--nexus-menu-radius/-space-*/-control-height`).
2. Reduzir contêineres/bordas aninhadas (Estrutura de Dados e Comportamento), mantendo hooks de dados.
3. Reconstrução por painel: Organização (árvore), Aparência Global, Comportamento, Estrutura de Dados, Propriedades, Configurações.
4. Cabeçalho/controles de janela unificados com a Biblioteca.

## Limitações
- Elevar 8–10px para 11px pode causar estouro em linhas densas (principalmente Comportamento); **precisa de revisão visual no Foundry 14.360**. Não houve captura de tela nem teste em navegador (restrição do projeto).
- A rodada visual detalhada (aproveitamento de espaço, composição) depende dessa revisão e de capturas fornecidas pelo responsável.
