# Redesign do Estúdio de Aparência — caminho até a integração (E2–E7)

Estado: E0, E1a e E1b concluídas em branches (não integradas à `main`); E2 implementada na branch `feat/design-studio-shell-e2-1.0.0.268` (validação automatizada e renderização pendentes); E3 implementada em branch empilhada. Nada foi homologado no Foundry 14.360.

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


## E3 — cartão de demonstração + HTML/CSS (27/12/2026)

Implementação inicial restrita ao componente `button`, na branch `feat/design-studio-button-demo-e3-1.0.0.268`, empilhada sobre E2.

- O preview do Button recebeu um cartão de demonstração com hierarquia visual compacta; as amostras de variantes, tamanhos, cores e estados existentes foram preservadas.
- O Estúdio apresenta blocos separados de HTML e CSS gerados para o Button, com ações de cópia independentes.
- O gerador `scripts/core/system-ui-button-code.js` usa `resolveSystemUIComponent`, a mesma função de cascata chamada pelo adaptador E1b, e respeita a precedência de variante, componente, família e padrão.
- O HTML escapa conteúdo de ícones e mantém nome acessível, estado desativado e estado de carregamento.
- O CSS exportado é escopado à classe `.nexus-demo-button`, inclui os valores visuais resolvidos e compila CSS específico do Button somente após validação pelo validador de CSS seguro do NEXUS.
- A cópia usa `navigator.clipboard.writeText` e fallback com campo temporário quando a API não está disponível.
- A geração é atualizada quando a prévia recebe alterações no rascunho; nenhum dado novo é persistido.
- Testes adicionados em `tests/system-ui-button-code.test.mjs`: precedência da cascata, escape de conteúdo, estados, limites dimensionais, CSS específico validado e integração da UI.

**Limites de validação:** a suíte Node e `validate-package` ainda precisam ser executados em ambiente com o repositório disponível. A tentativa de clone nesta sessão falhou por indisponibilidade de DNS/rede. A E2 continua sem renderização local verificada, e a E3 ainda precisa de comparação visual entre o cartão, a aplicação real e o código exportado. O Foundry V14.360 não foi homologado.
