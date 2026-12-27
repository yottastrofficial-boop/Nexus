# Redesign do Estúdio de Aparência — caminho até a integração (E2–E7)

Estado atual: E1a–E7 implementadas na cadeia de PRs #330–#335, todas com CI aprovada e ainda não integradas à `main`. A homologação manual no Foundry V14.360 permanece pendente. As seções de cada etapa abaixo registram o histórico de implementação e podem conter critérios/pendências que eram válidos no momento original.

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

- Colunas em desktop: catálogo 168–190 px, centro com mínimo de 320 px, painel de personalização 250–310 px.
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


## E5a — piloto Tabs antes dos renderizadores especializados (27/12/2026)

A primeira fatia da migração dos 22 componentes usa `tabs` como piloto de renderizador especializado. Ela não migra os demais componentes nem altera o baseline visual deles.

- O editor de cascata passou a ser compartilhado por Button e Tabs, sem expor propriedades de comportamento como valores herdáveis.
- Em Tabs, somente `fullWidth` participa da cascata visual. `variant`, `orientation`, `selectedIndex` e `showIndicator` continuam em opções de comportamento do componente.
- O escopo Família usa a família `navigation`; Componente e Variante permanecem isolados em seus respectivos níveis.
- A prévia e a aplicação real continuam usando o mesmo resolvedor E1a e o adaptador E1b; o renderizador especializado de Tabs mantém a responsabilidade pela orientação, seleção, indicador e atributos de acessibilidade.
- A projeção de compatibilidade atualiza o campo legado enquanto a nova UI passa a ser a origem da edição. Dados de ficha não participam deste fluxo.
- Testes adicionados ao piloto verificam catálogo, separação estilo/comportamento, template, escrita no namespace `systemUI`, projeção legada e aplicação pelo adaptador.

**Limites:** esta fatia verifica o contrato e as escritas do adaptador em nós simulados; não prova o layout pintado, interação real de teclado, foco ou acessibilidade no Foundry. A homologação visual de E4 ainda não foi executada no Foundry V14.360. Antes de migrar o próximo lote, a CI deve passar e o piloto Tabs precisa de revisão; os renderizadores menu, dialog, popover, tooltip, window, floating-panel e button-group continuam pendentes.


## E5b — lote de componentes simples (27/12/2026)

Segundo lote da migração, após o piloto Tabs. A edição por cascata passa a cobrir também `icon-button`, `panel`, `card`, `alert`, `badge`, `progress` e `divider`.

- A lista de componentes migrados é explícita no catálogo (`SYSTEM_UI_CASCADE_COMPONENT_IDS`); os 13 componentes restantes ainda usam o editor legado até seus lotes.
- Todas as propriedades classificadas como estilo desses sete componentes passam a ser editadas no namespace `systemUI`; propriedades de comportamento continuam em `systemComponentOptions`.
- A UI continua dirigida pelo schema: tipos, limites, opções, origem e nível de herança vêm do catálogo/resolvedor.
- O nível Variante é automaticamente corrigido para Componente quando o componente não oferece múltiplas variantes.
- O resolvedor agora valida overrides em cada componente antes de aplicá-los. Um valor de família válido para um componente, mas inválido no schema de outro, é ignorado nesse outro componente e não produz estilo inválido.
- A herança global de raio permanece ativada somente no Button piloto; este lote não amplia a alteração visual global.
- Os testes de contrato por componente passam a verificar controles visuais na cascata para os nove componentes migrados e comportamento no campo legado. O teste do resolvedor cobre enum de família incompatível.

**Validação:** CI aprovada após o lote: 206/206 arquivos de teste, `validate-package` e construção/verificação do ZIP. O baseline do adaptador continua cobrindo os 22 componentes; homologação visual no Foundry V14.360 continua pendente. Renderizadores especializados menu, dialog, popover, tooltip, window, floating-panel e button-group permanecem para lotes posteriores.


## E5c — lote de campos e seleção nativa (27/12/2026)

Terceiro lote da migração: `text-field`, `textarea`, `checkbox`, `radio`, `switch` e `select`.

- Propriedades visuais catalogadas passam ao editor de cascata; estado, conteúdo, valor, placeholder, orientação e capacidades continuam como comportamento local do componente.
- O adaptador mantém o tratamento nativo dos campos reais e as regras específicas das prévias.
- A herança de família continua validada por schema; valores enum incompatíveis são ignorados pelo componente que não os aceita.
- A lista de migração continua explícita; renderizadores especializados e componentes ainda não migrados não são alterados por esta etapa.

**Validação:** CI aprovada após o lote: 206/206 arquivos de teste, `validate-package` e construção/verificação do ZIP. Homologação manual no Foundry V14.360 permanece pendente.


## E5d — lote final de renderizadores especializados (27/12/2026)

Quarto lote e fechamento da migração dos 22 componentes: `menu`, `dialog`, `popover`, `tooltip`, `window`, `floating-panel` e `button-group`.

- A UI de cascata é habilitada para os sete componentes restantes por meio da lista explícita do catálogo.
- Propriedades visuais são editadas em `systemUI`; comportamento, conteúdo e estado continuam fora da cascata.
- Os renderizadores especializados continuam responsáveis por seus comportamentos estruturais; a migração altera a origem de configuração visual, não o contrato de navegação/interação.
- O piloto Tabs antecedeu este lote e continua como referência de teste para componentes com renderização especializada.
- Com E5d, todos os 22 componentes do catálogo estão habilitados para o editor de cascata; não há componente de catálogo restante no editor legado.

**Validação:** CI aprovada após o lote: 206/206 arquivos de teste, `validate-package` e construção/verificação do ZIP. A homologação manual no Foundry V14.360 continua pendente.

## E6 — primeiro componente adicional: Accordion (27/12/2026)

A aprovação do proprietário foi concedida para avaliar e implementar o Accordion como primeiro componente além do catálogo original de 22.

- Identificador: `accordion`; nome no Estúdio: **Acordeão**; família: `surfaces`.
- A prévia usa elementos nativos `details` e `summary`, em vez de simular interação com JavaScript. Isso preserva expansão/recolhimento e interação básica por teclado do navegador.
- Variantes: `standard` (itens em uma superfície contínua) e `separated` (itens visualmente separados).
- Propriedades visuais em cascata: `padding`, `spacing` e `cornerRadius`; o raio é local e não anuncia herança global ainda restrita ao Button piloto.
- O espaçamento interno da prévia usa o token compartilhado `--nexus-space` com fallback único de 8 px, preservando o contrato geométrico do sistema.
- Comportamento fora da cascata: `allowMultiple` e `defaultExpanded`. A primeira controla o agrupamento exclusivo das seções; a segunda define o estado inicial da primeira seção de demonstração.
- O componente não cria armazenamento ou estado persistente novo, não altera componentes da ficha e não adiciona lógica arbitrária.
- O baseline dourado E1b continua cobrindo os 22 componentes originais; o Accordion recebe cobertura própria no contrato do catálogo, contrato do Estúdio e teste do adaptador.

**Limites:** a implementação é uma prévia documentada do Estúdio e não uma migração de componentes da ficha. Testes DOM simulados não substituem homologação visual, foco e teclado no Foundry V14.360.


## E6 — segundo componente adicional: Chip (27/12/2026)

A aprovação do proprietário foi concedida para implementar o Chip com escopo restrito, mantendo o Badge informativo sem alterações.

- Identificador: `chip`; nome no Estúdio: **Chip**; família: `selection`.
- Variantes visuais: `filled` e `outlined`; tamanhos `small` e `medium`.
- Propriedades visuais em cascata: cor semântica/personalizada, tamanho, padding e raio local.
- Comportamento fora da cascata: `selectable`, `removable`, `selected` e `disabled`.
- A seleção usa checkbox nativo com nome acessível; a remoção usa botão separado, sem controles interativos aninhados. Remover afeta somente o item demonstrativo da prévia e não persiste em perfil nem coleção.
- O Chip não substitui o Badge, não implementa autocomplete, busca, grupos dinâmicos, reordenação ou filtros persistentes.
- A ficha e o baseline dourado dos 22 componentes originais permanecem fora do escopo.

**Limites:** testes de contrato e DOM simulados não substituem renderização, teclado e foco no Foundry V14.360. A homologação manual permanece pendente.

## E6 — terceiro componente adicional: Avatar (27/12/2026)

A aprovação do proprietário foi concedida para implementar o Avatar com escopo restrito à identificação visual de pessoas ou entidades.

- Identificador: `avatar`; nome no Estúdio: **Avatar**; família: `surfaces`.
- A representação prioriza imagem quando há uma fonte válida e usa iniciais como fallback quando a fonte está vazia, inválida ou falha ao carregar.
- Propriedades visuais em cascata: `shape` (`circle`, `rounded`, `square`), `size` (`small`, `medium`, `large`), `color` semântica/personalizada.
- Conteúdo fora da cascata: `src`, `alt` e `initials`.
- Fontes aceitas: URLs HTTP(S) e caminhos relativos locais. Esquemas `data:`, `blob:`, `javascript:`, URLs protocol-relative, barras invertidas, espaços e caracteres de controle são rejeitados antes de atribuir a fonte ao elemento de imagem.
- O nome acessível é aplicado ao contêiner; a imagem e o texto de fallback são tratados como conteúdo interno decorativo para evitar anúncio duplicado.
- A prévia demonstra as três formas e os três tamanhos. Não há upload, seletor de Biblioteca de Mídia, grupos, presença/status, menus ou ações de clique.
- Não altera Badge, Chip, ficha, dados de personagens nem o baseline dourado dos 22 componentes originais.

**Limites:** os testes de contrato e DOM simulados verificam catálogo, controles, segurança da fonte e fallback; não substituem a homologação visual, de foco e acessibilidade no Foundry V14.360. A Biblioteca de Mídia permanece fora deste escopo.

## E6 — quarto componente adicional: Slider (27/12/2026)

A aprovação do proprietário foi concedida para implementar um Slider de valor único, horizontal e com escopo restrito à prévia do Estúdio de Aparência.

- Identificador: `slider`; nome no Estúdio: **Slider**; família: `inputs`.
- Usa `input type="range"` nativo, preservando interação por teclado e semântica acessível do navegador.
- Propriedades visuais em cascata: cor semântica/personalizada, tamanho (`small`, `medium`, `large`) e espessura da trilha (`1–12 px`).
- Comportamento fora da cascata: `min`, `max`, `step`, `value`, `showValue`, `disabled` e `label`.
- Limites são normalizados para `0–1000`, máximo sempre acima do mínimo e incremento entre `1–100`; o valor é limitado ao intervalo efetivo.
- A saída numérica acompanha a interação em tempo real. O evento de prévia atualiza somente a demonstração e não altera o perfil nem marca o Estúdio como modificado.
- A demonstração compara três tamanhos. Não inclui orientação vertical, múltiplos indicadores, seleção de intervalo, marcas, escalas textuais ou integração com controles reais da ficha.
- Não altera componentes da ficha, dados de personagens nem o baseline dourado dos 22 componentes originais.

**Limites:** testes de contrato e adaptador verificam o markup nativo, acessibilidade, limites, incremento, valor e estados. Eles não substituem homologação visual, teclado e acessibilidade no Foundry V14.360.


## E7 — separação final entre aparência e comportamento (27/12/2026)

A auditoria identificou que a cadeia E1a–E6 já editava as propriedades visuais em `systemUI`, mas ainda mantinha cópias em `systemComponentOptions` e uma reconciliação temporária que permitia ao campo antigo sobrescrever a cascata.

A implementação E7 adota o schema 8:

- `systemUI` passa a ser a única fonte de propriedades visuais.
- `systemComponentOptions` permanece somente para propriedades `role: behavior`, incluindo estado, conteúdo, estrutura, capacidades e seleção de variante.
- A conversão histórica de schema ≤6 continua convertendo estilos antigos em overrides `systemUI`.
- A migração schema 7 → 8 considera `systemUI` a fonte visual primária e descarta as cópias visuais do campo antigo, sem apagar comportamentos.
- A função `projectSystemUIToLegacyOptions` e a reconciliação “legado vence” são removidas.
- O Estúdio grava estilo exclusivamente em `systemUI`; o adaptador combina valores resolvidos com opções de comportamento.
- Snapshots brutos passam a cobrir todo perfil com schema explícito menor que 8; os limites da Library acompanham a versão por meio da constante compartilhada.
- Dados da ficha (`componentOptions`, `componentStyles`, `components`) permanecem fora da migração.

Contrato detalhado: `docs/system-ui-profile-schema-8.md`. Auditoria e matriz de risco: `docs/system-ui-profile-schema-8-e7.md`.

**Validação automatizada concluída:** a suíte Node passou com 207/207 arquivos de teste; `validate-package`, validação do pacote Foundry e construção do ZIP também passaram no head E7. A publicação de release foi ignorada. **Validação manual ainda pendente:** homologação visual, de teclado, foco, acessibilidade, persistência e migração no Foundry V14.360. Os testes automatizados não substituem essa execução real.
