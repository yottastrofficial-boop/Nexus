# Reconstrução visual dos painéis do Editor — estado (base 1.0.0.259)

Branch: `ui/editor-panels-rebuild`. Nada aqui foi validado no Foundry VTT 14.360; testes automáticos não substituem a validação visual.

## Método
Para cada painel: (1) mapear as camadas de CSS que o definem; (2) consolidar numa definição única em `nexus-floating-panels.css`, removendo as camadas sobrepostas em vez de acrescentar overrides; (3) sem novo `!important`; (4) contrato de teste que impede o retorno das camadas.

## Estado por painel
| Painel | Camadas / regras (antes) | Estado | Observação |
|---|---|---|---|
| Organização | ~11 camadas, 100 regras removidas | **Reconstruído (aguarda validação visual)** | Lista plana, recuo + guia vertical, barra de seleção, oculto/bloqueado destacados; linha ativa não é mais repintada como botão sólido. Contrato: `tests/layers-panel-tree-contract.test.mjs` |
| Configurações | 41 regras, 25 `!important` | **Reconstruído (aguarda validação visual)** | Navegação lateral e drawer removidos; lista direta de preferências. CSS legado específico removido; contrato dedicado adicionado. |
| Estrutura de Dados | 74 regras, 99 `!important` | Pendente | |
| Propriedades | 170 regras, 263 `!important` | Pendente | |
| Comportamento | 591 regras, 1124 `!important` | Pendente | Maior risco de corte com fontes ≥11px |
| Aparência Global | muitas (herda `html.nexus-design-system`) | Pendente | |
| Biblioteca | camada final de overrides (1.0.0.259) | Não alterada | Avaliar com capturas; não remover a camada sem alternativa demonstrada |

Fundação aplicada a todas as famílias: tokens tipográficos (mín. 11px) e de raio.

## Configurações — reconstrução
A navegação lateral de categoria foi removida porque existia apenas uma categoria; o drawer intermediário também foi eliminado. O painel agora apresenta diretamente a seção Organização e seus quatro controles. O listener de navegação sem uso e os estilos legados do rail/drawer foram removidos. O scroll passa a pertencer ao próprio painel. A validação visual no Foundry VTT 14.360 continua pendente.

Contrato: `tests/editor-settings-panel-contract.test.mjs`.

## Critérios de aceitação (1–14): continuam pendentes, exceto 13 (testes automáticos anteriores aprovados). O novo contrato de Configurações foi adicionado, mas ainda não foi executado; nenhum painel foi validado visualmente.

## Versão
Nenhuma alteração de versão/manifesto. Recomendação: **1.0.0.260** somente após a reconstrução dos sete painéis e a validação visual no Foundry; `manifest.json` e `system.json` devem ser atualizados juntos, com release criada pelo fluxo oficial e autorização expressa.
