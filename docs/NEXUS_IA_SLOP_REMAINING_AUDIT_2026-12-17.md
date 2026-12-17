# Auditoria abrangente do IA slop remanescente — NEXUS

Data: 17/12/2026  
Branch auditada: `ui/visual-quality-audit-2026-12-17`  
Base comparada: `main`  
Escopo: superfícies visuais do NEXUS, coerência entre componentes, cascata CSS, acessibilidade, responsividade e validação.

## 1. Objetivo e decisão desta etapa

Esta rodada é uma auditoria e preparação técnica. Não aplica uma nova reforma visual ampla. A intenção é mapear o trabalho restante, suas dependências e critérios de aceitação antes de alterar o código. Isso evita correções locais que apenas empilham overrides, uniformização indevida entre módulos ou regressões funcionais difíceis de detectar.

A direção visual vinculante continua sendo `docs/NEXUS_VISUAL_DIRECTION_NO_SLOP.md`: identidade técnica e sóbria; superfícies justificadas pela função; hierarquia tipográfica; densidade adequada; controles distintos conforme seu papel; estados acessíveis; ausência de ornamento genérico.

## 2. Inventário do que já foi tratado

| Área | Estado na branch | O que já existe | O que ainda não significa |
|---|---|---|---|
| Compositor e histórico do chat | Parcial | Fluxo do compositor e mensagens simplificados; contratos visuais | Não cobre todos os tipos de mensagem, mídia, anexos, referências, erro e carregamento em execução real |
| Design System | Parcial | Remoção de pintura global indiscriminada, tokens e foco de campos | Não prova consistência de todos os componentes nativos e de terceiros no Foundry |
| Sete menus do Editor | Estrutura visual revisada | Configurações, Aparência, Propriedades, Camadas, Dados, Comportamento e Biblioteca tratados em rodadas separadas | Ainda faltam homologação em tamanhos reais, revisão completa dos estados e consolidação histórica de todas as regras |
| Temas | Parcial | Auditoria automatizada de contraste de texto/botões em 12 temas; tokens e preferências documentados | Não cobre todas as combinações de superfície, estado, ícone, mídia, tema claro/escuro e conteúdo de terceiros |
| Ficha de ator em jogo | Parcial | Perícias, recursos, hierarquia de seções e adaptação por largura do componente | Não cobre integralmente inventário, atributos, efeitos, ações, cabeçalho, abas, páginas, estados vazios e todas as combinações de componentes |
| Editor da ficha / Canvas | Parcial | Trilhos flutuantes e menus revisados; contratos de geometria e hooks | Não existe homologação visual/funcional integral de edição, seleção, arraste, redimensionamento, zoom e múltiplas janelas |
| Biblioteca | Parcial | Navegação, catálogo, Inspector, layout responsivo e prévias tiveram rodadas específicas | Editores de configuração, operações, importação, mídias, estados e fidelidade de ponta a ponta ainda precisam de revisão |
| Estúdio de Aparência | Parcial | Abas, controles e prévia de primitivas cobertos por contratos | Falta matriz visual de combinações, atualização em tempo real, acessibilidade e persistência em sessão real |
| Janelas flutuantes | Parcial | Shell, foco, Escape, dimensões e ownership possuem contratos | Falta testar concorrência, empilhamento, viewport, zoom, ciclo de vida e estados reais no Foundry |
| Chrome nativo do Foundry | Parcial e sensível | Algumas áreas têm escopo de CSS e contratos para preservar estrutura | Falta matriz por módulos ativos, abas nativas, sidebar, hotbar, jogadores, popouts e temas do host |
| Canvas e grupos | Principalmente funcional | Muitos testes de geometria, seleção, hierarquia, resize e interação | Ainda falta auditoria visual consolidada de estados, densidade, affordances e uso em telas pequenas |

## 3. Achados concretos e riscos

### A. Contrato de ordem do CSS — resolvido na branch auditada

A revisão atual do contrato em `tests/floating-panel-design-contract.test.mjs` já não exige que a camada final da Biblioteca seja a última folha do pacote. Ela valida que:

- as folhas do manifesto estável sejam um prefixo, na mesma ordem, das folhas declaradas em `system.json`;
- o Design System carregue antes da camada de painéis flutuantes;
- a camada final da Biblioteca preceda a camada específica da ficha;
- `nexus-actor-sheet-quality.css` seja a última camada específica no pacote em preparação.

Essa é a ordem correta para preservar o manifesto estável e manter a propriedade visual da Biblioteca e da ficha separada. A anotação anterior sobre um contrato desatualizado ficou obsoleta e não deve ser tratada como blocker. Não remover essas asserções: elas agora protegem a ordem relativa e a separação de escopo.

### B. Execução de testes e CI — prioridade P0

- A suíte unificada é `node tests/run-all.mjs`; descobre automaticamente os arquivos `.mjs` em `tests/` e faz verificação de sintaxe dos scripts/assets JavaScript.
- A suíte ainda não foi executada nesta sessão/branch. Os resultados citados nas rodadas anteriores são verificações estáticas pontuais, não execução do runner.
- `.github/workflows/validate.yml` executa em PR e push para `main`/ `refactor/**`.
- `.github/workflows/release.yml` executa em PR e push para `main`, `fix/**` e `feature/**`.
- A branch `ui/visual-quality-audit-2026-12-17` não corresponde aos filtros de push. Um PR dispara os workflows, mas não deve ser aberto sem autorização.
- `docs/TESTING.md` descreve o Foundry Testing Bridge e ressalta que o smoke test atual não cobre fluxos completos do Canvas, Biblioteca, Lógica ou Mídia.

**Critério de aceite:** executar runner completo em checkout limpo com Node 22; corrigir falhas; validar empacotamento; registrar o resultado do CI via PR autorizado ou execução equivalente reproduzível. Não publicar nem alterar versão durante a auditoria.

### B. Execução de testes e CI — baseline automatizada aprovada; pacote ainda pendente

A configuração atual distingue os dois workflows:

- `.github/workflows/validate.yml`: executa em PR e em push para `main`, `refactor/**` e `ui/**`;
- `.github/workflows/release.yml`: executa em PR e em push para `main`, `fix/**` e `feature/**`.

No candidato visual, o workflow **Validate NEXUS #50009530759** concluiu com sucesso no HEAD `1953c476f03d52fa3634f76540e7d3b24a1ff60b`. O job executou `node tests/run-all.mjs` com Node.js 22: **147/147 módulos de teste passaram**. A pasta `tests/` contém 148 arquivos `.mjs`, incluindo o runner.

O workflow `Validate and Release` foi habilitado para `ui/**`. No HEAD `1953c476f03d52fa3634f76540e7d3b24a1ff60b`, o workflow #50009530790 concluiu com sucesso: validação, `zip`, `unzip -t` e upload do artefato `nexus-1.0.0.259` (692.888 bytes). O job de publicação foi ignorado porque o canal permaneceu `validate`; nenhuma release foi publicada. A CI verde ainda não substitui a inspeção visual e funcional no Foundry VTT 14.360.

Critério restante: executar o build do pacote em uma branch/PR que acione o workflow correto e realizar a homologação manual no Foundry, sem publicar release durante a auditoria.

### C. Cascata CSS histórica — prioridade P1

A auditoria anterior registrou grande quantidade de redefinições em `nexus-v1.0.0.css` e `nexus-universal-library.css`. A contagem por seletor não distingue, sozinha, duplicação inútil de regras por breakpoint, estado ou compatibilidade.

**Trabalho necessário:**
1. Gerar inventário de seletores repetidos por arquivo, ordem e propriedades alteradas.
2. Relacionar cada seletor à estrutura DOM real dos templates/renderizadores.
3. Identificar a regra autoritativa de cada componente e seus breakpoints/estados.
4. Remover somente regras comprovadamente mortas ou contraditórias.
5. Consolidar no arquivo proprietário do componente; evitar criar uma nova folha global de overrides.
6. Criar testes que verifiquem resultado e propriedade, não apenas presença de texto CSS.

**Critério de aceite:** cada família de componentes tem uma fonte de estilo identificável; regras históricas removidas possuem evidência de não uso; estados e breakpoints permanecem cobertos.

### D. Biblioteca: editores e operações — prioridade P1

A revisão da prévia corrigiu divergências específicas de valores, tipos de recurso, rótulos, orientação e cores. Ainda falta revisar a experiência de configuração inteira, não só a miniatura.

**Investigar:**
- Seções e grupos de configuração por tipo de componente, com ordem coerente com a tarefa.
- Campos condicionais, dependências entre opções, valores padrão e validação.
- Diferença explícita entre valor configurado, exemplo de demonstração, valor herdado e ausência de configuração.
- Estado selecionado, modificado, inválido, desabilitado, carregando, salvo e erro.
- Controles especializados (cor, ícone, mídia, orientação, dimensões, rótulo, fórmula).
- Ações de aplicar, duplicar, restaurar, excluir, importar e exportar.
- Comportamento em Inspector estreito, janela reduzida e navegação por teclado.
- Correspondência entre configuração, preview do Inspector, miniatura do catálogo e renderização final da ficha.

**Critério de aceite:** para cada tipo de componente, uma tabela de mapeamento setting → controle → modelo normalizado → prévia → renderizador final; casos de teste cobrem valores ausentes, inválidos, limites e configurações legadas.

### E. Ficha de jogo — prioridade P1

A rodada de perícias não encerra a ficha. É necessário auditar os componentes por função, sem impor o mesmo layout a todos:
- Identidade e cabeçalho do ator.
- Atributos e indicadores derivados.
- Recursos e recuperação.
- Perícias e proficiências.
- Inventário, equipamento e carga.
- Ações, ataques, reações e efeitos.
- Abas, páginas e navegação flutuante.
- Campos editáveis, somente leitura e controles de rolagem.
- Estados vazios, bloqueados, desabilitados e sem permissão.
- Cartões independentes versus agrupamentos que devem ser fluxo contínuo.

**Critério de aceite:** matriz por componente com DOM, regra proprietária, dados/hook, estados, largura mínima, foco e comportamento; teste de regressão funcional para cada ação preservada.

### F. Canvas / editor visual — prioridade P1

A edição é uma ferramenta de autoria, não uma versão decorada da ficha de jogo. Revisar separadamente:
- Barra de ferramentas, seleção e contexto.
- Alças e affordances de resize/drag.
- Grade, snap, guias e alinhamento.
- Hierarquia de grupos, camadas e seleção múltipla.
- Estado bloqueado/oculto, foco, hover e seleção.
- Zoom, pan, viewport e limites.
- Feedback de operação e prevenção de ações acidentais.
- Densidade de controles e comportamento com muitos componentes.

**Critério de aceite:** testes de geometria e interação existentes passam; novos testes cobrem os estados visuais semanticamente; validação manual de edição real no Foundry.

### G. Estúdio de Aparência e temas — prioridade P1

A prévia atual representa primitivas reais, mas falta validar a coerência do perfil completo. Revisar:
- Paleta semântica e pares texto/fundo em todos os temas.
- Contraste de texto normal, texto secundário, controles, foco, hover, seleção, desabilitado e erro.
- Tipografia, escala, altura de linha e densidade.
- Raios, bordas, sombras e transições.
- Prévia antes de salvar, restauração, cancelamento e persistência.
- Preferência pessoal versus tema da campanha e política do GM.
- CSS avançado: isolamento, allowlist, limites e feedback de regras rejeitadas.

**Critério de aceite:** matriz automatizada de tokens e combinações críticas; cenários manuais com tema claro/escuro, alto contraste e preferências de usuário/campanha.

### H. Chat — prioridade P2

O compositor e a hierarquia base do histórico já foram simplificados. Falta conferir os tipos de conteúdo:
- Mensagem simples, rolagem, referência de recurso, anexos e mídia.
- Cabeçalho, autor, timestamp, metadados e ações.
- Mensagens longas, código, links e texto com quebra.
- Carregando, falha, reenvio, fila e envio desabilitado.
- Foco, navegação e alvos de ação.

**Critério de aceite:** cada variante de mensagem tem hierarquia própria, sem moldura genérica repetida; envio e ações funcionam em Foundry real.

### I. Janelas, responsividade e acessibilidade — prioridade P1 transversal

Revisar todas as janelas e painéis em larguras de referência (compacta, padrão e ampla), alturas reduzidas, zoom de navegador e escala de UI do Foundry. Validar overflow, scroll ownership, foco, Escape, retorno de foco, alvos de clique, contraste, nomes acessíveis e redução de movimento.

**Critério de aceite:** nenhuma ação essencial fica inacessível; sem scroll duplo acidental, conteúdo cortado ou controles sobrepostos; estados não dependem apenas de cor.

### J. Integração com Foundry e módulos — prioridade P2

A camada global deve continuar escopada. Testar o tema e o chrome em Foundry V14.360 com módulos que adicionam abas/controles, sem assumir propriedade do DOM de terceiros. Verificar ícones/fontes, hotbar, sidebar, jogadores, popouts e janelas nativas.

**Critério de aceite:** nenhuma estrutura nativa é removida/recriada; estilos do NEXUS não alteram controles externos fora dos alvos explicitamente suportados.

## 4. Plano recomendado de implementação

A ordem evita construir em cima de contratos contraditórios:

| Fase | Escopo | Entrega |
|---|---|---|
| 0 | Corrigir contratos e preparar execução | Ordem do manifesto correta; runner/CI executáveis; baseline de falhas conhecido |
| 1 | Auditoria e consolidação da cascata CSS | Mapa de propriedade por componente; remoção segura de regras mortas; testes de regressão |
| 2 | Biblioteca — editores de configuração | Mapeamento setting/controle/modelo/preview/renderização; estados completos |
| 3 | Ficha em jogo | Auditoria e implementação por famílias de componentes; testes funcionais |
| 4 | Canvas e editor | Interações, seleção, resize, grupos, estados e viewport |
| 5 | Estúdio e temas | Matriz de contraste, prévias e persistência |
| 6 | Chat e janelas | Variantes de conteúdo, ciclo de vida e responsividade |
| 7 | Foundry/chrome e acessibilidade transversal | Compatibilidade com V14, módulos, teclado, zoom e contraste |
| 8 | Homologação final | Runner completo, pacote, Testing Bridge e roteiro visual documentado |

As fases podem ser subdivididas em entregas menores, mas cada uma deve ser uma revisão completa de seu domínio: inventário, causa-raiz, implementação, contratos, execução de testes e registro de limitações.

## 5. Estratégia de testes

### Nível 1 — estático e contratos
- Manifesto: ordem e escopo das folhas.
- Templates: hooks, labels, roles, estados e ausência de anotações residuais.
- CSS: chaves, seletores proprietários, breakpoints, tokens, foco e ausência de regras globais indevidas.
- Configuração: mapeamento entre controles, modelo e renderizadores.
- Integridade: IDs, `data-*`, listeners, persistência e APIs públicas.

### Nível 2 — unitário e regressão
Executar `node tests/run-all.mjs` com Node 22. Corrigir todas as falhas antes de aceitar uma fase. Os novos testes devem verificar comportamento e contrato, não apenas snapshots de texto frágeis.

### Nível 3 — Foundry real
Usar mundo descartável, GM e dados temporários. Validar abertura/fechamento, edição, rolagens, persistência, drag-and-drop, redimensionamento, múltiplas janelas, temas e ciclo de vida. Preservar logs e evidências.

### Nível 4 — inspeção visual
Capturar telas comparáveis em resolução, escala, tema e estado conhecidos. Inspecionar ao menos estado normal, hover, foco, seleção, desabilitado, vazio, erro e conteúdo longo. Comparar prévia do editor com ficha final. Não aprovar com base somente em screenshot estático se houver interação relevante.

### Nível 5 — empacotamento e CI
Validar o pacote ZIP e executar workflows. Não atualizar versão, manifesto estável ou release durante a etapa de auditoria. PR/CI depende de autorização explícita.

## 6. Regras de execução para evitar regressões

1. Não adicionar override final para esconder conflito sem localizar a regra proprietária.
2. Não remover CSS repetido sem rastrear estados e media/container queries.
3. Não uniformizar ficha de jogo, Canvas, Biblioteca e Estúdio: compartilham tokens, não necessariamente layouts.
4. Não alterar dados persistidos, schema, IDs, hooks ou listeners em uma etapa visual sem justificativa e migração/testes específicos.
5. Toda alteração de componente deve conter contrato visual e pelo menos um teste funcional de seu comportamento quando aplicável.
6. Registrar quais testes foram realmente executados e quais foram apenas inspecionados.
7. Inspeção no Foundry é obrigatória para homologação; CI verde sozinho não valida qualidade visual.
8. Manter a branch isolada; sem merge, release ou alteração de `main` sem autorização.

## 7. Estado da auditoria e limitações

- Inventário da branch: 7 folhas CSS, 4 templates principais, aproximadamente 120 scripts, 148 arquivos `.mjs` na pasta de testes (147 módulos executados) e 13 documentos de design/estabilidade.
- A suíte automatizada foi executada no HEAD `5ebb5a866b6964d01560cd48604ee570a4f5ad2f`: workflow Validate NEXUS #6778, Node.js 22, runner `node tests/run-all.mjs`, resultado **success**.
- O contrato de ordem do CSS foi atualizado e já valida a precedência correta entre Design System, painéis flutuantes, Biblioteca e ficha.
- Build ZIP do candidato executado e aprovado no HEAD `1953c476`; artefato `nexus-1.0.0.259` gerado, sem publicação.
- A homologação visual e funcional no Foundry VTT 14.360 continua pendente.
- A branch está 372 commits à frente e 0 atrás de `main`; o diff líquido atual é de 58 arquivos, com 5.498 adições e 4.046 remoções. Os commits posteriores ao HEAD validado são atualizações de documentação.
- `system.json` e `manifest.json` permanecem na versão estável 1.0.0.259; não houve bump de versão nem publicação.
- Nenhuma alteração foi feita em `main`.

**Conclusão:** a baseline automatizada está estabelecida e aprovada; a etapa não deve voltar a executar uma nova rodada isolada de microcorreções. O próximo trabalho é reconciliar a branch candidata e as PRs antigas com o estado atual de `main`, portar apenas diferenças ainda úteis e preparar uma única integração coerente. A auditoria de reconciliação está em `docs/MAIN_INTEGRATION_RECONCILIATION_2026-12-17.md` na branch de preparação de integração.
