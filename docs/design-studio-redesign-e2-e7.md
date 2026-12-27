# Redesign do Estúdio de Aparência — caminho até a integração (E2–E7)

Estado: E0, E1a e E1b concluídas em branches (não integradas à `main`). Nada foi homologado no Foundry 14.360.

| Etapa | Escopo | Depende de | Critérios de aceite | Principais riscos |
|---|---|---|---|---|
| E2 — Nova casca | Layout em 3 colunas (árvore, visualizador + controles, ferramentas); sem novos dados | E1a, E1b | Estúdio abre; perfis v6/v7 carregam; salvar/preview inalterados; renderização local; sem `!important` novo | Regressão do legado; CSS (camadas do Foundry); responsividade |
| E3 — Cartão de demonstração + HTML/CSS | Cartão MUI-like e bloco de código copiável, só para Button | E2 | Prévia = aplicação real (mesmo resolvedor); código gerado válido; testes comportamentais | Divergência prévia × real; clipboard no Foundry |
| E4 — Piloto Button | Button completo na nova UI (Global/Família/Componente/Variante, restaurar, origem do valor) + roteiro de homologação | E3 | Homologação manual aprovada; ativar herança global de raio com decisão explícita | Mudança visual pelo token global; legado coexistindo |
| E5 — Migração dos 22 | Lotes pequenos; piloto `tabs` antes dos renderizadores customizados (menu, dialog, popover, tooltip, window, floating-panel, button-group) | E4 | Baseline de equivalência por lote; ficha intacta | Fidelidade dos renderizadores especializados |
| E6 — Novos componentes | Avaliar/aprovar componentes além dos 22 | E5 | Aprovação do proprietário por componente | Inflação do catálogo |
| E7 — Limpeza do legado | Remover `systemComponentOptions` de estilo e a reconciliação "legado vence" | E5, E6 | Substituição comprovada; snapshot/migração cobrindo todos os perfis; suíte verde | Perda de dados; perfis antigos |

Pré-requisitos para propor a atualização final da `main`/manifest (somente com autorização do proprietário): E1a–E7 concluídas ou dispensadas, suíte e `validate-package` aprovados, diff final revisado, perfis antigos e integridade da ficha demonstrados, renderização local verificada e roteiro de homologação no Foundry 14.360 executado.
