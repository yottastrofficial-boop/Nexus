# Redesign do Estúdio de Aparência — caminho até a integração (E2–E7)

Estado: E0, E1a e E1b concluídas em branches (não integradas à `main`); E2 em implementação na branch `feat/design-studio-shell-e2-1.0.0.268`. Nada foi homologado no Foundry 14.360.

| Etapa | Escopo | Depende de | Critérios de aceite | Principais riscos |
|---|---|---|---|---|
| E2 — Nova casca | Layout em 3 colunas (árvore, visualizador + controles, ferramentas); sem novos dados | E1a, E1b | Estúdio abre; perfis v6/v7 carregam; salvar/preview inalterados; renderização local; sem `!important` novo | Regressão do legado; CSS (camadas do Foundry); responsividade |
| E3 — Cartão de demonstração + HTML/CSS | Cartão MUI-like e bloco de código copiável, só para Button | E2 | Prévia = aplicação real (mesmo resolvedor); código gerado válido; testes comportamentais | Divergência prévia × real; clipboard no Foundry |
| E4 — Piloto Button | Button completo na nova UI (Global/Família/Componente/Variante, restaurar, origem do valor) + roteiro de homologação | E3 | Homologação manual aprovada; ativar herança global de raio com decisão explícita | Mudança visual pelo token global; legado coexistindo |
| E5 — Migração dos 22 | Lotes pequenos; piloto `tabs` antes dos renderizadores customizados (menu, dialog, popover, tooltip, window, floating-panel, button-group) | E4 | Baseline de equivalência por lote; ficha intacta | Fidelidade dos renderizadores especializados |
| E6 — Novos componentes | Avaliar/aprovar componentes além dos 22 | E5 | Aprovação do proprietário por componente | Inflação do catálogo |
| E7 — Limpeza do legado | Remover `systemComponentOptions` de estilo e a reconciliação "legado vence" | E5, E6 | Substituição comprovada; snapshot/migração cobrindo todos os perfis; suíte verde | Perda de dados; perfis antigos |

Pré-requisitos para propor a atualização final da `main`/manifest (somente com autorização do proprietário): E1a–E7 concluídas ou dispensadas, suíte e `validate-package` aprovados, diff final revisado, perfis antigos e integridade da ficha demonstrados, renderização local verificada e roteiro de homologação no Foundry 14.360 executado.


## E2 — refinamento da casca (27/12/2026)

A estrutura de três regiões já existia na base herdada: catálogo à esquerda, prévia/propriedades no centro e categorias/opções à direita. A E2 não a reconstrói sem necessidade; refina a distribuição e o comportamento de rolagem.

- Colunas em desktop: catálogo 176–196 px, centro com mínimo de 360 px, painel de personalização 208–236 px.
- Rolagem independente no catálogo, editor central e conteúdo de personalização; navegação de categorias permanece visível no painel direito.
- Em janelas menores, o painel direito passa para uma faixa inferior com navegação horizontal; em largura muito estreita, as três regiões são empilhadas.
- Marcos semânticos recebem rótulos ARIA mais claros.
- A seleção de componente, a busca, o foco e as posições de rolagem existentes são preservados.
- Não há novos campos persistidos, migrações ou alterações no adaptador da E1b.
- Teste de contrato adicionado em `tests/design-studio-shell-e2.test.mjs`.

**Limite de validação:** o teste de contrato verifica estrutura, regras CSS declaradas e preservação do estado de navegação. Ele não mede layout pintado nem substitui renderização local em navegador/Foundry. A homologação no Foundry V14.360 continua pendente.
