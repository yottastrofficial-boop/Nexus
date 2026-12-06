# Plano de refatoração da ficha — estado do editor, temas e Biblioteca

> **Atualização de 06/12/2026 — estado histórico:** as referências deste documento a menus/painéis embutidos da ficha, Inspetor contextual, janelas internas, barra flutuante de ferramentas e listeners de edição descrevem uma arquitetura anterior. A decisão vigente é remover integralmente essa interface e suas rotas; consulte [LEGACY_SHEET_MENUS_REMOVAL.md](./LEGACY_SHEET_MENUS_REMOVAL.md). Os contratos de dados, persistência, schemas e runtime continuam válidos, salvo quando explicitamente indicado como UI removida.


> **Atualização posterior — painéis independentes (candidata 1.0.0.190):** a janela única do Inspector descrita no histórico foi substituída por três janelas ApplicationV2 independentes: Propriedades, Camadas e Comportamento. Todas as janelas de ferramentas da ficha usam 400 × 600 px como dimensão inicial; os três editores contextuais são posicionados lado a lado quando há espaço. A alteração também corrige o acesso ao DOM do editor de Comportamento após o reparenting, com foco na criação de fluxos. A validação no Foundry VTT 14.360 continua sendo um gate separado da CI.

**Status:** modernização do Inspector, interações do Canvas, registro central do Workspace e serialização de abertura de painéis integrados à `main` pelas PRs #172, #173 e #174 e publicados na 1.0.0.189. A validação visual/funcional no Foundry VTT 14.360 permanece pendente.
**Versão publicada:** 1.0.0.189.  
**Base histórica:** `main` após NEXUS 1.0.0.188.  
**Referência histórica:** checkpoint 1.0.0.70 (`0282e4701d14f8eb2fb34145422e45f7a89c0565`), comparado também com 1.0.0.89 (`daf2927fc90dd0a8de8ad3bf22fbe5f80a9d7973`).  
**Escopo:** ficha de personagem, Canvas, inspetores, temas/Design System e integração com Biblioteca Universal.

## Estado integrado em 5 de dezembro de 2026

- PR #172: renderizador dedicado do Inspector; Propriedades, Organização e Comportamento em uma janela com abas; correções do Canvas, grupos e ciclo de vida do ponteiro.
- PR #173: registro central dos sete destinos do Workspace, com identidade e ordem visual independentes.
- PR #174: serialização das aberturas concorrentes, restauração sem roubo de foco e limpeza do registro pendente no fechamento.
- Testes automatizados e construção do pacote aprovados nas PRs. O harness Playwright local ganhou cenários para Inspector, múltiplas fichas e reabertura, mas ainda precisa ser executado em Foundry VTT 14.360 autenticado.
- Nenhuma alteração em schemas, flags, IDs persistidos, layouts, permissões, dados de Actor ou API pública.
- Permanecem pendentes a validação visual/funcional no cliente real e as etapas posteriores de consolidação visual do Workspace e limpeza incremental do CSS legado.


## 1. Objetivos

1. Corrigir a divergência entre o editor de aparência da ficha e o Design System atual.
2. Manter a seleção/identidade do componente em edição independente do foco de janela, foco de campo e seleção visual momentânea.
3. Fazer todas as entradas da ficha para a Biblioteca usarem a aplicação Universal e os serviços atuais.
4. Reduzir a mistura entre fluxos legados e atuais sem remover compatibilidade de dados que ainda seja necessária.
5. Preservar os comportamentos funcionais já existentes e os layouts/temas salvos.

## 2. Diagnóstico confirmado no código

### 2.1 Temas

- `templates/actors/actor-sheet.hbs` ainda contém opções fixas antigas: `nexus-dark`, `midnight`, `light`, `steam`, `linux`, `medieval`, `pixel-art`.
- A lista atual do Design System está em `scripts/core/design-constants.js` (`DESIGN_THEME_CHOICES`): `nexus-dark`, `color-red`, `color-orange`, `color-yellow`, `color-green`, `color-blue`, `color-indigo`, `color-violet`, `style-medieval`, `style-cosmic-horror`, `style-hero`, `style-cyberpunk`.
- `scripts/core/theme.js` ainda contém tokens e paletas de compatibilidade da aparência antiga (`THEME_TOKENS`, `THEME_PALETTES`).
- `scripts/core/design-profile.js` e `scripts/library/theme-inspector.js` já possuem modelo de perfil, normalização, diagnóstico e preview para o Design System atual.
- A ficha ainda constrói seus controles de aparência com propriedades antigas de layout e aplica `THEME_PALETTES` em `_updateLayoutSetting()`. O template não consome o catálogo atual de perfis/temas.
- A captura mostra superfícies e campos com contraste/cor destoantes. A origem exata de cada cor ainda precisa ser rastreada entre CSS legado, variáveis do Design System, tema efetivo e escopo das janelas flutuantes.

**Decisão proposta:** o editor da ficha deve consumir uma única API de aparência/Design System e os temas disponíveis no serviço de Biblioteca/Design atual. `THEME_TOKENS` deve permanecer apenas como camada de migração/fallback enquanto houver layouts antigos, não como catálogo principal da interface.

### 2.2 Seleção, Propriedades e Comportamento

- A ficha atual já importa `sheet-focus-controller.js` e `sheet-interaction-state.js`.
- `sheet-interaction-state.js` já separa `selectedIds` de `inspectorTargetId` e seu método `setSelection()` aceita `targetId` quando a seleção fica vazia.
- Entretanto, `NexusActorSheet._setSelection()` limpa `_componentEditorTargetId` sempre que a seleção não contém exatamente um componente e chama `setSelection()` sem preservar o alvo anterior.
- O fluxo de fechamento dos painéis também limpa seleção quando ambos os inspetores fecham; esse comportamento pode continuar, desde que seja explícito e não seja acionado por blur ou perda de foco.
- `_setSelection()` renderiza novamente o editor de interações quando recebe um alvo. O alvo é usado pelos dois inspetores.

**Decisão proposta:** estabelecer operações distintas e nomeadas para (a) selecionar/deselecionar no Canvas, (b) definir o alvo do inspetor, (c) limpar o alvo explicitamente. Clique no vazio e blur não devem apagar o alvo de edição. Selecionar outro componente troca o alvo. Excluir o componente, trocar layout quando inválido, fechar ambos os inspetores ou sair do modo de edição pode limpá-lo conforme regra explícita.

### 2.3 Biblioteca

- O listener antigo para `[data-open-nexus-library]` existia, mas o template atual não continha esse atributo. O botão visível da barra flutuante usava `data-floating-panel="library"`, e o fluxo genérico tentava abrir um painel interno que não existia no template.
- O serviço atual é registrado em `scripts/nexus-v1.0.0.js`; `game.nexus.library.open()` instancia/atualiza `LibraryApplication`, reutiliza a instância ativa e chama `setContext()`.
- A classe da ficha chamava `_syncScopedThemeSurfaces()` em atualizações de layout e no hook `nexusDesignApplied`, mas não havia implementação desse método na classe. Isso provocava uma chamada a método inexistente ao alterar configurações visuais e ao atualizar o perfil global. A implementação foi adicionada para reaplicar/limpar tokens na janela da ficha, painéis e barra flutuante.
- Auditoria estática de chamadas `sheet._*` nos listeners não encontrou outras chamadas sem método correspondente na classe após a inclusão de `_openUniversalLibrary`.
- Auditoria de CSS encontrou repetição elevada de seletores (509 seletores repetidos na folha principal, 31 no Design System e 95 na folha da Biblioteca). Isso é um indicador de cascata histórica, não prova isolada de defeito; regras repetidas precisam ser comparadas por escopo e ordem antes de qualquer remoção.
- O salvamento de componentes usa `game.nexus.library.saveSheetResource()`, implementado por `promptSaveSheetResource()` e `LibraryApplication.openOperation()`.
- A importação por drag-and-drop usa o registry e os adaptadores atuais.

**Conclusão:** a API pública `game.nexus.library.open()` estava correta, mas o botão visual não a alcançava. A barra flutuante agora usa a API Universal com o contexto de inserção da ficha. O listener de compatibilidade continua disponível para futuros botões com `data-open-nexus-library`.

## 3. Comparação histórica

- A lista fixa de temas antigos já existia no checkpoint 1.0.0.70 e permaneceu até esta branch. O seletor foi migrado para o catálogo atual e perfis salvos da Biblioteca.
- O código atual acrescentou um controlador explícito de estado de interação, mas a classe da ficha descartava o alvo ao limpar a seleção visual e alguns handlers ainda dependiam apenas da seleção. A branch corrige a ordem dos setters e usa o alvo persistente nos handlers relevantes.
- A API de abertura da Biblioteca foi evoluída para uma aplicação Universal em `scripts/nexus-v1.0.0.js`. O handler da ficha já a invoca; o ponto visual da barra flutuante precisa ser rastreado antes de qualquer alteração.
- A classe principal continua concentrando responsabilidades de seleção, renderização, aparência, layout e janelas. A refatoração deve ser incremental, com contratos testáveis, sem reescrever a ficha inteira de uma vez.

## 4. Plano de implementação por fases

### Fase 0 — Baseline e mapa de dependências
- Congelar a referência atual e identificar testes existentes relacionados a ficha, tema, foco, seleção, janela flutuante e Biblioteca.
- Mapear o caminho de eventos desde clique no Canvas/árvore até os dois inspetores.
- Mapear todas as entradas da Biblioteca (barra flutuante, menu contextual, salvar, drag-and-drop).
- Registrar screenshots e passos manuais para reproduzir os três problemas.

**Saída:** mapa de fluxo + testes de regressão reproduzíveis.

### Fase 1 — Estado de seleção e inspetores
- Formalizar estado: seleção visual, grupo selecionado, alvo do inspetor, painel ativo e foco de janela.
- Corrigir a preservação de `inspectorTargetId` ao limpar somente a seleção visual.
- Garantir que clique em campos dos inspetores não altere seleção.
- Garantir que clique no espaço vazio preserve o componente atualmente inspecionado, sem manter seleção visual falsa.
- Definir limpeza explícita ao excluir o alvo, trocar layout ou fechar ambos os inspetores.
- Verificar renderização e persistência de propriedades e fluxos de comportamento sem perder o alvo durante atualizações.

**Critérios:** selecionar A → abrir Propriedades/Comportamento → clicar no vazio → ambos continuam editando A; selecionar B → ambos passam a editar B; editar campo não muda alvo; excluir A limpa o alvo sem erro; seleção múltipla mostra estado de grupo/indisponível conforme regras.

### Fase 2 — Fonte única de temas
- Substituir opções hardcoded do template por opções derivadas de `DESIGN_THEME_CHOICES` e perfis retornados pelo serviço de Design/Biblioteca.
- Definir distinção entre presets internos, perfis personalizados do usuário e perfis compartilhados da campanha.
- Migrar temas legados (`midnight`, `light`, `steam`, `linux`, `medieval`, `pixel-art`) por mapeamento explícito ou fallback documentado, sem descartar paletas personalizadas salvas.
- Migrar controles de cor antigos para edição do perfil de Design atual, evitando duas fontes concorrentes.
- Auditar `applyScopedTheme()`, `nexusDesignApplied`, `THEME_TOKENS` e variáveis CSS nas janelas da ficha e portais flutuantes.
- Revisar estilos de inputs, selects, color picker, checkboxes e superfícies que aparecem com cores destoantes.

**Critérios:** nenhuma opção fantasma; tema escolhido persiste e reaparece; perfil personalizado da Biblioteca é listado/aplicado; tema global/campanha respeita escopo/permissões; janelas e campos usam a mesma paleta efetiva; dados antigos continuam legíveis.

### Fase 3 — Botão e integração com Biblioteca Universal
- Identificar o elemento visual do botão (portal/rail) e o listener exato.
- Verificar se todos os pontos de abertura chamam o mesmo serviço `game.nexus.library.open()`.
- Verificar contexto, reutilização da instância ativa, renderização, foco e z-index.
- Garantir que o botão abra a janela Universal correta sem ressuscitar painel legado.
- Garantir que ações de salvar, inserir e arrastar usem apenas os serviços atuais.

**Critérios:** abrir com Biblioteca fechada; abrir com Biblioteca já aberta; abrir após fechar/reabrir ficha; alternar entre janelas; usar a Biblioteca com múltiplas fichas; salvar e inserir um componente.

### Fase 4 — Refatoração estrutural e limpeza segura
- Extrair estado do inspetor e coordenação de painéis para módulos focados.
- Remover métodos e seletores legados apenas após provar que não têm chamadas ativas nem dependência de migração.
- Manter adaptadores de leitura para dados antigos onde necessário.
- Reduzir CSS duplicado por escopo/componente, sem remoção global baseada apenas em nome de classe.
- Documentar APIs internas e contratos entre ficha, Canvas, Design System e Biblioteca.

### Fase 5 — Validação e release
- Adicionar testes unitários/integração de estado e contrato de temas.
- Rodar toda a suíte automatizada e validação de pacote.
- Testar manualmente no Foundry VTT 14.360: seleção, foco, inspetores, aparência, perfis, barra da Biblioteca, drag-and-drop, múltiplas janelas e persistência.
- Comparar screenshots antes/depois em tema escuro e ao menos dois perfis alternativos.
- Publicar somente após critérios aprovados e registrar explicitamente o que foi testado.

## 5. Restrições de segurança da refatoração

- Não reescrever nem substituir a ficha inteira.
- Não apagar dados de layout, paletas ou temas personalizados.
- Não remover compatibilidade antiga antes de mapear migrações e dados existentes.
- Não misturar refatoração visual com mudanças de regras do RPG ou do modelo de Actor.
- Não considerar testes estáticos como prova de funcionamento visual no Foundry.
- Toda mudança deve ser pequena, reversível, coberta por testes e revisada antes de merge/release.

## 6. Implementação inicial em branch isolada

Implementado em `refactor/actor-sheet-editor-state-and-design-system`:

- `_setSelection()` agora restaura o alvo do inspetor depois que o setter de seleção visual limpa o alvo como efeito colateral.
- Campos de valor de recurso, reset de propriedades e atualização da definição da Biblioteca consultam o alvo persistente quando não há seleção visual.
- O seletor de temas é alimentado por `DESIGN_THEME_CHOICES` e pelos perfis válidos de `game.nexus.design.library.list()`.
- Perfis salvos são aplicados pelo serviço oficial `design.library.apply(id, "user")`, respeitando a política de permissões do Design System.
- IDs de temas aposentados, como `linux`, `light`, `steam` e `pixel-art`, deixam de forçar paletas locais obsoletas e passam a herdar o tema global; os dados antigos permanecem armazenados.
- O botão Biblioteca da barra flutuante abre `game.nexus.library.open()` com o contexto de inserção da ficha. O painel legado inexistente não é mais o destino dessa ação.
- Teste dedicado cobre o estado do inspetor, herança de tema, opções atuais e integração do botão.
- `_syncScopedThemeSurfaces()` foi implementado e agora aplica os tokens também ao elemento `.nexus-sheet`, além do wrapper da janela, painéis e portal flutuante. A sincronização é executada na renderização inicial e nas atualizações do Design System.
- A aplicação de perfis da Biblioteca não grava histórico do layout do Actor, pois altera a preferência visual pessoal e não os dados do personagem.

**Validação automatizada observada:** workflows de validação e pacote concluíram com sucesso após os ajustes de compatibilidade dos testes existentes. A validação visual no Foundry ainda não foi executada.

## 7. Estado atual

- [x] Inspecionar imagem e registrar sintomas.
- [x] Comparar template de temas antigo e atual.
- [x] Identificar a divergência entre temas legados e `DESIGN_THEME_CHOICES`.
- [x] Identificar que a camada de estado já separa seleção e alvo do inspetor.
- [x] Identificar que `_setSelection()` descarta o alvo quando a seleção fica vazia.
- [x] Confirmar que a API `game.nexus.library.open()` atual instancia/reutiliza `LibraryApplication`.
- [x] Mapear o botão visual flutuante até seu evento de abertura.
- [x] Identificar a interação entre IDs de tema aposentados, herança do Design System e atributo `data-theme` do elemento `.nexus-sheet`.
- [ ] Comparar visualmente as regras CSS restantes no Foundry para localizar cores destoantes ainda presentes.
- [x] Implementação inicial da preservação do alvo do inspetor ao limpar seleção visual.
- [x] Ajustar os editores de valor/redefinição e atualização de definição para usar o alvo persistente.
- [x] Substituir o catálogo fixo de temas do editor por opções do Design System e perfis salvos da Biblioteca.
- [x] Fazer IDs de temas aposentados herdarem o Design System ativo, sem aplicar paletas antigas como overrides locais.
- [x] Redirecionar o botão da barra flutuante para a Biblioteca Universal atual, com contexto da ficha.
- [x] Adicionar testes de regressão para seleção, temas e botão da Biblioteca.
- [ ] Investigar e corrigir demais divergências encontradas na auditoria estrutural.
- [ ] Refatorar/limpar legado com cobertura.
- [ ] Validar manualmente no Foundry VTT 14.360.

**A implementação está isolada nesta branch. Não houve merge para `main`, alteração de versão, atualização de `manifest.json` ou publicação.**


## 8. Aditivo — estado atualizado em 5 de dezembro de 2026

A descrição de status anterior foi preservada como histórico, mas não representa mais o estado atual da branch principal. A inspeção da `main` 1.0.0.188 confirmou que as seguintes correções já estão integradas:

- O estado de seleção visual e o alvo do Inspector são mantidos separadamente por `sheet-interaction-state.js`.
- `_setSelection()` preserva o alvo do Inspector somente enquanto o componente continuar existindo no layout ativo.
- Os controles de tema são gerados por `nexus.themeChoices`, em vez de manter a antiga lista fixa no template.
- A ficha sincroniza tokens visuais por `_syncScopedThemeSurfaces()`.
- A barra flutuante encaminha a abertura da Biblioteca para `game.nexus.library.open()`.
- Os controles de edição do Inspector resolvem o componente por um alvo estável e não devem inferir o primeiro item de uma seleção múltipla.

### Etapa atual — Inspector contextual e renderizador modular

Branch: `refactor/actor-sheet-inspector-renderer-2026-12-05`.

- Extrair a projeção DOM do Inspector de `NexusActorSheet._setSelection()` para `scripts/sheets/sheet-inspector-renderer.js`.
- Manter seleção, destaque do Canvas e estado canônico na classe/controlador atual, com dependências explícitas no renderizador.
- Reunir Propriedades, Organização e Comportamento em uma única janela ApplicationV2 contextual, com três abas internas acessíveis.
- Preservar os três painéis originais como conteúdo; a mudança altera o contêiner e a navegação, não os modelos de dados ou seus listeners.
- Fazer os botões das barras laterais abrirem a mesma janela e selecionarem a aba correspondente.
- Sincronizar a aba ativa com o estado da ficha e com o destaque do botão lateral, inclusive após re-renderização.
- Permitir navegação por teclado (setas, Home e End) e relacionar abas/painéis por ARIA.
- Adicionar testes do renderizador, da navegação por abas e dos contratos do pacote.
- Corrigir a leitura do estado dos painéis no Canvas: os editores movidos para janelas ApplicationV2 não podem ser detectados consultando apenas o DOM original da ficha.
- Centralizar a verificação de painéis abertos e de foco dentro das janelas flutuantes e dos trilhos em `sheet-panel-context.js`, usada pelos atalhos e pela proteção de exclusão de tokens.
- Tratar cliques nos trilhos e nas janelas como interação interna da ficha, preservando a seleção visual ao alternar entre Canvas e ferramentas.

A extração e a consolidação não alteram IDs, flags, layouts persistidos, permissões, API pública ou o formato dos Actors. Os demais painéis continuam independentes nesta etapa; a Biblioteca Universal permanece uma aplicação ampla própria.

### Etapa Canvas — correções de interação e consistência visual

A revisão do controlador de interação identificou problemas concretos que não eram cobertos pelos testes anteriores:

- A função de movimentação de grupos existia, mas não era chamada pelo clique/arraste da superfície do grupo. Agora, superfícies de grupos desbloqueados iniciam o gesto de movimentação, respeitando o bloqueio do próprio grupo e dos ancestrais.
- O processamento de movimento é limitado a um frame por ciclo. Antes, um `pointerup` podia ocorrer antes do último `requestAnimationFrame`, descartando a posição final do arraste. A finalização agora aplica a última coordenada pendente (ou a coordenada do próprio `pointerup`) antes de salvar.
- Gestos ficam vinculados ao `pointerId` que os iniciou, evitando que outro ponteiro finalize ou altere o mesmo gesto.
- A perda inesperada de `pointer capture` também finaliza o gesto, evitando estado de interação preso.
- A renderização inicial de grupos agora respeita `backgroundColor` e `borderColor` configurados no grupo.
- A re-renderização após mover componentes/grupos preserva a classe visual `is-nested`, usada pelo Design System para distinguir superfícies aninhadas.

Os testes de regressão verificam a ligação do gesto de arraste de grupo, o ciclo de vida do ponteiro, a aplicação da posição final e a consistência visual entre renderização inicial e re-renderização.

### Auditoria estática do Design System

A leitura do fluxo de aplicação de tema confirmou três pontos de propagação:

- `canvas-viewport.js` aplica o tema ao escopo da ficha, ao Canvas e à janela principal da ficha.
- `panel-window.js` aplica `applyScopedTheme()` ao elemento de cada janela flutuante no momento da montagem do painel.
- `design-system.js` aplica os tokens globais ao documento e registra o perfil/tema efetivo no elemento raiz.

Os testes existentes cobrem precedência entre tema da campanha, preferência individual e tema local, além de contratos para impedir escrita direta de tokens em módulos da ficha.

**Decisão:** não remover regras legadas nem reescrever o CSS global nesta etapa. A folha legada ainda é extensa e a comparação de aparência precisa ocorrer no Foundry real, com tema base, tema claro, tema personalizado e janelas flutuantes abertas. A limpeza será incremental, depois de registrar diferenças visuais concretas.

### Auditoria dos painéis restantes

A leitura dos templates e dos handlers indica que nem todos os painéis devem ser agrupados apenas para reduzir o número de janelas:

- **Aparência:** mantém responsabilidade própria sobre tema, paleta, tipografia e tokens do Design System. Deve continuar separada do Inspector de componentes.
- **Configurações do editor:** hoje contém principalmente grade, encaixe e guias inteligentes. É uma área de configuração do Canvas, não uma propriedade do componente. O nome e a apresentação podem ser refinados numa etapa específica, sem misturar estado global com o Inspector.
- **Estrutura de dados:** gerencia campos próprios e propriedades nativas do Actor. Tem modelo, permissões e persistência diferentes dos editores de componentes; deve continuar como ferramenta própria.
- **Biblioteca Universal:** é uma aplicação independente, com navegação, busca, armazenamento e operações próprias. Não deve ser absorvida pela janela da ficha.
- **Comportamento:** foi incluído no Inspector porque opera sobre o mesmo alvo estável do componente e compartilha o ciclo de edição de Propriedades.

A decisão nesta fase é consolidar apenas as ferramentas que compartilham contexto e ciclo de vida. Não agrupar Aparência, Configurações ou Estrutura de dados sem uma proposta de navegação que preserve a distinção entre preferências do Canvas, Design System e dados do Actor.

### Próximas etapas de grande porte

1. **Validação manual do Inspector:** testar Propriedades, Organização e Comportamento na mesma janela, alternar abas por mouse/teclado, selecionar componentes e grupos, fechar/reabrir e confirmar persistência.
2. **Validação manual de atalhos:** com Inspector aberto e focado, testar Delete/Backspace em campos, botões e Canvas; confirmar que tokens da cena não são excluídos indevidamente e que componentes selecionados só são removidos quando o Canvas está em foco.
3. **Workspace e painéis restantes:** avaliar a consolidação de Aparência, Configurações e Estrutura de dados por intenção, mantendo a Biblioteca Universal independente e sem remover ferramentas antes da paridade.
4. **Canvas:** validar manualmente seleção, arraste de grupos, perda de pointer capture, contraste, menus contextuais, geometria, snap, guias e operações de grupos. A correção de ciclo de vida e a consistência de grupos já têm cobertura automatizada.
5. **Design System:** a auditoria estática confirmou os pontos de aplicação de tema na ficha, Canvas e janelas ApplicationV2. Falta comparar visualmente tema base, claro e personalizado no Foundry; só então remover regras legadas.
6. **Ciclo de vida:** validar abertura, fechamento, reabertura, múltiplas fichas e concorrência de janelas.
7. **Validação final:** testes automatizados, pacote, instalação limpa, atualização sobre dados existentes e sessão real do Foundry VTT 14.360.

A validação automatizada e a validação manual no Foundry continuam sendo gates separados.

## 8. Próxima etapa — registro de ferramentas do Workspace

A PR #172 consolida as três áreas que compartilham o alvo de edição do componente: Propriedades, Organização e Comportamento. A próxima etapa não deve transformar as demais ferramentas em abas do Inspector.

Foi criado o registro central `scripts/sheets/sheet-tool-registry.js`, consumido por `_mountFloatingUI()`. Ele mantém a ordem dos painéis separada da ordem visual do trilho e centraliza títulos, dimensões e ícones. O trilho direito continua reservado à navegação entre páginas/layouts, e a Biblioteca continua usando a aplicação Universal.

O escopo desta extração é intencionalmente estrutural: não altera a posição dos trilhos, a aparência dos botões, o ciclo de vida das janelas ou a persistência. O plano detalhado está em `docs/SHEET_WORKSPACE_CONSOLIDATION_PLAN.md`.

**Próximo trabalho:** mapear o ciclo de vida e os adapters de cada ferramenta, identificando quais são painéis ApplicationV2 e quais são aplicações independentes. Só depois dessa auditoria será definida a consolidação visual do Workspace. A validação manual da PR #172 no Foundry VTT 14.360 continua sendo um gate separado.
