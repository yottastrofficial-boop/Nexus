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

## Decisões do responsável (2026-12-16)
- Validação visual será feita com **capturas reais do Foundry 14.360** enviadas pelo responsável. Chromium/Playwright **não** está liberado por enquanto.
- **Não avançar para reconstrução visual baseada só em análise estática.** Estado atual preservado e documentado.
- A Biblioteca **não** é referência estética absoluta para os demais painéis.
- Antes de reconstruir, definir quais padrões **realmente** devem ser compartilhados entre os painéis (cabeçalho de janela, escala tipográfica, controles de formulário, estados de foco/seleção, abas, estados vazios) e quais pertencem à identidade funcional de cada ferramenta (árvore da Organização, grade/Inspetor da Biblioteca, fluxos do Comportamento etc.).
- Proibido resolver problemas estruturais empilhando regras CSS ou novos `!important`; consolidar a regra existente.
- Testes automáticos não substituem validação visual.
- **Sem nova release** (sem alterar `system.json`/`manifest`/changelog de versão).

## Próximo passo (aguardando capturas)
1. Receber capturas dos sete painéis (e, se possível, em duas larguras de janela).
2. Revisar esta auditoria com base nelas.
3. Apresentar **proposta visual** (padrões compartilhados × específicos) para aprovação, antes de implementar.

## Critérios de aceitação — estado
| # | Critério | Estado |
|---|---|---|
| 1 | Sete painéis com a mesma linguagem visual | Pendente |
| 2 | Controles equivalentes consistentes | Pendente |
| 3 | Hierarquia tipográfica clara | Parcial (tokens + mínimo 11px; sem validação visual) |
| 4 | Espaçamento em escala coerente | Pendente |
| 5 | Excesso de contêineres reduzido | Pendente |
| 6 | Cabeçalhos/estruturas de janela consistentes | Pendente |
| 7 | Nenhum conteúdo importante cortado | Não verificado (risco aberto pelo aumento de fontes) |
| 8 | Biblioteca preserva identidade funcional | Parcial (layout estrutural corrigido; sem validação no Foundry) |
| 9 | Organização com árvore clara | Pendente |
| 10 | Aparência Global organizada | Pendente |
| 11 | Estrutura de Dados e Comportamento com melhor aproveitamento | Pendente |
| 12 | Funcionalidades existentes operacionais | Suíte automática OK; sem validação no Foundry |
| 13 | Testes disponíveis aprovados | Cumprido na última rodada |
| 14 | Sem regressões conhecidas | Sem regressão conhecida; validação visual pendente |
