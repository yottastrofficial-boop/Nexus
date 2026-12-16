# Auditoria e reorganização integral do código — NEXUS

**Data da baseline:** 2026-12-15  
**Repositório:** `yottastrofficial-boop/Nexus`  
**Base desta linha de trabalho:** `feat/editor-menus-modernization-phase-1`, commit `7c268a91392eb599527f550ffc38584cc8cebdb6`  
**Branch de reorganização:** `refactor/full-codebase-architecture-2026-12`  
**HEAD de main na baseline:** `86cd0a5c1ed09cd28a797f047b2a839be9d53ece`  
**Manifesto atual:** `1.0.0.254`, Foundry VTT 14.360  
**Estado:** PRs #301 e #302 integradas à `main`; release `v1.0.0.254` publicada e asset `nexus.zip` verificado. Homologação manual no Foundry VTT 14.360 permanece pendente.

## 1. Objetivo

Revisar e reorganizar o código do NEXUS por domínios, reduzindo concentração de responsabilidades, dependências inadequadas, duplicação, trabalho repetido e custo de renderização. A reorganização deve melhorar legibilidade, manutenção e desempenho sem reconstruir o sistema inteiro nem alterar silenciosamente comportamento, dados persistidos ou compatibilidade.

Esta auditoria não é uma autorização para alterar o manifesto, publicar release, mesclar branches ou substituir os contratos existentes.

## 2. Princípios obrigatórios

- Preservar a fachada pública `game.nexus.*` durante a migração.
- Preservar IDs, flags, schemas, tipos de documento, caminhos persistidos e formatos de backup.
- Manter migrações explícitas, idempotentes e fora de preparação/renderização.
- A ficha coordena a experiência do Actor; não é dona dos serviços universais.
- Canvas manipula instâncias, grupos e layouts; não define mecânicas.
- Biblioteca gerencia catálogo, descoberta, preferências e transferências; não conhece a estrutura interna da ficha.
- Design System controla aparência; não modifica dados ou regras.
- Mídia mantém identificação, capacidades, processamento, cache e armazenamento em fronteiras distintas.
- Preferir APIs públicas do Foundry V14 e namespaces exclusivos NEXUS.
- Extrair por contrato e ownership, não apenas para diminuir linhas ou criar mais arquivos.
- Não manter duas implementações completas em paralelo.
- Testes estáticos/CI não substituem validação visual e funcional dentro do Foundry 14.360.

## 3. Inventário da branch de referência

A árvore contém **292 arquivos**:

| Área | Arquivos | Tamanho agregado aproximado |
|---|---:|---:|
| Scripts | 104 | 1,80 MB |
| Testes | 106 | 867 KB |
| Documentação | 56 | 694 KB |
| Estilos | 5 | 967 KB |
| Templates | 4 | 108 KB |
| Assets | 2 | 3 KB |
| Ferramentas | 7 | 18 KB |
| Configuração GitHub | 2 | 9 KB |
| Arquivos de raiz | 6 | — |

### 3.1 Hotspots confirmados

| Arquivo | Bytes | Linhas | Observação inicial |
|---|---:|---:|---|
| `scripts/sheets/actor-sheet-v1.0.0.js` | 278.471 | 4.474 | Fachada da ficha concentra preparação de contexto, renderização, propriedades, recursos, layout, aparência, Biblioteca, backup e operações do Canvas. |
| `scripts/library/library-application.js` | 163.202 | 2.902 | Aplicação da Biblioteca reúne ciclo de vida, navegação e múltiplos fluxos da janela. |
| `scripts/library/catalog-explorer.js` | 118.401 | 2.351 | Explorer reúne seleção, filtros, modelos de prévia, apresentação e eventos. |
| `scripts/sheets/actor-sheet-listeners.js` | 102.762 | 1.455 | Controlador de eventos extenso; precisa de mapa de ownership e cleanup por domínio. |
| `scripts/core/interactions.js` | 63.657 | 951 | Contratos, diagnósticos, edição e execução de interações precisam de fronteiras claramente documentadas. |
| `scripts/nexus-v1.0.0.js` | 26.629 | 456 | Bootstrap importa e registra numerosos subsistemas; revisar eager/lazy e composição por domínio. |
| `tests/validate-package.mjs` | 224.719 | 2.785 | Validador central acumulado; dividir por domínio mantendo a entrada única de CI. |
| `templates/actors/actor-sheet.hbs` | 70.832 | 478 | Template principal extenso; avaliar partials após estabilizar contratos DOM. |

O tamanho é indicador de concentração, não prova isolada de defeito.

### 3.2 CSS — indicadores estruturais

Contagem heurística de seletores/rules por arquivo, não equivalendo a uma análise completa da cascata:

| Folha | Bytes | Linhas | Regras aproximadas | Seletores repetidos | `!important` |
|---|---:|---:|---:|---:|---:|
| `nexus-v1.0.0.css` | 638.208 | 11.133 | 3.658 | 509 | 5.254 |
| `nexus-universal-library.css` | 181.230 | 4.733 | 741 | 91 | 906 |
| `nexus-design-system.css` | 125.327 | 2.581 | 452 | 29 | 769 |

Repetição de seletor não autoriza remoção automática: blocos posteriores podem corrigir estados, breakpoints, compatibilidade ou precedência intencional. A consolidação exigirá mapa de ordem, especificidade, escopo, estado e origem de cada regra.

## 4. Achados iniciais por domínio

### 4.1 Bootstrap e infraestrutura

- O bootstrap importa diretamente ficha, Biblioteca, Design System, mídia, lógica, documentos, workspace, áudio e serviços auxiliares.
- O registro de serviços já existe e oferece resolução síncrona/assíncrona, lazy accessors, dependências e shutdown.
- Ainda é necessário revisar o que é inicializado eager, o que pode ser lazy, quais efeitos ocorrem em `init`/ `ready` e como cada serviço encerra seus recursos.
- A fachada pública `game.nexus.*` deve continuar compatível; a migração deve ocorrer por subsistema, sem uma segunda API concorrente.

### 4.2 Ficha e Canvas

- A classe principal possui cerca de 119 métodos detectáveis, com responsabilidades que abrangem lifecycle, contexto, renderização, propriedades, perícias, recursos, layouts, aparência, Biblioteca, backup/compartilhamento e grupos.
- Já existem módulos especializados para foco, estado de interação, viewport, renderização, mídia, grupos, geometria, hierarquia e operações de propriedades. A revisão deve identificar código residual e oportunidades reais de extração, sem duplicar esses módulos.
- Os listeners precisam de mapa de eventos por domínio, proprietário e descarte idempotente.
- Componentes devem continuar filhos diretos do Canvas; grupos permanecem superfícies/estruturas independentes, conforme os contratos atuais.

### 4.3 Biblioteca

- A arquitetura documentada separa Registry/Providers, Store/Preferences, Explorer/Inspector, Application, Backup e Transfer Adapters.
- `library-application.js` e `catalog-explorer.js` são os maiores pontos de concentração visual.
- A revisão deve separar modelos puros, renderizadores, eventos, navegação e operações de janela quando existir contrato próprio.
- Metadados devem continuar leves; payload completo só sob demanda; documentos Foundry continuam identificados por UUID e resolvidos com permissões revalidadas.
- Importação/transferência mantém validação, prévia e confirmação explícita; conteúdo importado continua inerte.

### 4.4 Personalização e Design System

- O domínio possui tokens, perfil, presets, CSS customizado, biblioteca e Design Studio separados.
- Revisar a fonte única de verdade para perfil efetivo, precedência, escopo e preview isolado.
- O preview não pode aplicar tema à janela ativa nem persistir antes da confirmação.
- CSS deve ser consolidado por domínio somente após rastrear precedência e capturar o comportamento no Foundry.

### 4.5 Mídia

- Registry de formatos, capacidades, pipeline, adapters, cache e storage já possuem arquivos próprios.
- Revisar inicialização sob demanda, limites de memória/tamanho, concorrência, descarte, invalidação e consumo por ficha/Biblioteca.
- Não presumir suporte de codec pela extensão nem criar caches paralelos sem medição.

### 4.6 Menus, janelas e ciclo de vida

- Menus contextuais, janelas flutuantes, painel, foco e ownership possuem módulos especializados.
- Revisar listeners duplicados, foco/teclado, stacking, criação e fechamento de janelas, observers e recursos pendentes.
- Cada janela/controlador deve ter ownership claro e `dispose` idempotente.

### 4.7 Testes, templates e pacote

- Há 106 arquivos de teste e uma entrada de execução única. Preservar a cobertura comportamental.
- `validate-package.mjs` merece decomposição por domínio, mas a validação final do pacote deve continuar centralizada na CI.
- Dividir templates em partials somente após mapear IDs, atributos `data-*`, handlers e contratos usados pelos listeners.
- Não alterar manifesto/versão/download durante a reorganização.

## 5. Dependência transversal identificada e corrigida

A auditoria encontrou `scripts/sheets/actor-sheet-listeners.js` importando `getLibraryMediaInsertionSource` diretamente de `scripts/library/catalog-explorer.js`. O Explorer é uma camada de apresentação; o listener da ficha não deve depender de seu módulo visual para validar se um recurso de mídia pode ser inserido.

**Correção incremental nesta branch:**
- Criado `scripts/core/library-media-model.js`, sem DOM, Foundry ou persistência, para normalizar fontes seguras, classificar prévias e validar a elegibilidade de inserção.
- `catalog-explorer.js` consome o modelo puro e mantém a exportação de compatibilidade de `getLibraryMediaInsertionSource`.
- `actor-sheet-listeners.js` agora importa a função diretamente do Core, eliminando a dependência de UI → UI entre subsistemas.
- Adicionado `tests/library-media-model.test.mjs` para caminhos locais, HTTP(S), credenciais, travessia, esquemas executáveis, imagens nativas, SVG, áudio, vídeo e elegibilidade de inserção.
- Atualizada a arquitetura da Biblioteca para registrar ownership e limites do novo módulo.

A extração preserva a política anterior: somente imagens nativas reconhecidas e com origem segura são inseríveis; SVG, dados, esquemas executáveis, caminhos inseguros e mídia de áudio/vídeo não são aceitos como imagens. A exportação antiga continua disponível para consumidores existentes.


### 5.1 Adaptador de destino da Biblioteca na ficha

A construção do contexto que permite à Biblioteca aplicar recursos no Actor foi extraída de `actor-sheet-listeners.js` para `scripts/sheets/actor-sheet-library-context.js`. O módulo concentra a tradução entre referências universais e operações próprias da ficha: inserir componentes/mídia, aplicar grupos/layouts/temas e atualizar definições vinculadas.

A extração mantém o adaptador no domínio da ficha — a Biblioteca continua sem importar a ficha ou conhecer o Canvas. `activateActorSheetListeners()` preserva a integração existente e delega a criação do contexto ao novo módulo. As rotas de aplicação foram cobertas por testes de unidade com uma ficha simulada; os fluxos que dependem de documentos, permissões, persistência concorrente e janelas continuam exigindo homologação no Foundry real.

- Redução de `actor-sheet-listeners.js`: 1.455 → 1.297 linhas.
- Novo módulo: `scripts/sheets/actor-sheet-library-context.js`.
- Novo teste: `tests/actor-sheet-library-context.test.mjs`.
- Nenhum schema, ID persistido, formato de layout ou API pública foi alterado.


### 5.2 Ciclo de vida dos listeners da ficha

O inventário estático inicial encontrou responsabilidades de lifecycle distribuídas entre o controlador principal e o módulo de listeners. No controlador, o método _onClose() já descartava observers, hooks, namespaces jQuery, controles inline, viewport e interações do Canvas, mas não cobria três recursos registrados durante a ativação dos listeners:

- O menu contextual da ficha registra handlers globais enquanto está aberto.
- A ação de criação de grupos registra um listener de clique no document.
- Os salvamentos adiados dos valores de recursos mantêm timers associados aos controles.

Foi criado scripts/sheets/actor-sheet-listener-lifecycle.js para centralizar o descarte desses recursos registrados pela ficha. A rotina é idempotente, zera as referências mesmo quando uma limpeza individual falha e permite que as demais limpezas continuem. O controlador chama essa rotina em _onClose().

Também foram adicionadas duas garantias na ativação: o menu contextual anterior é fechado ao reativar os listeners, e os timers de salvamento pendentes são cancelados antes de instalar a nova geração de handlers. Os timers são removidos do registro tanto quando executam quanto quando o salvamento é concluído por outro caminho.

- Novo módulo: scripts/sheets/actor-sheet-listener-lifecycle.js.
- Novo teste: tests/actor-sheet-listener-lifecycle.test.mjs.
- Arquivos alterados: actor-sheet-listeners.js e actor-sheet-v1.0.0.js.
- Testes cobrem descarte de todos os recursos, continuidade após falha individual e idempotência.

**Limite desta fatia:** listeners diretamente ligados a nós DOM, handlers delegados jQuery, observers do Canvas e rotinas assíncronas em andamento ainda precisam de um inventário completo por domínio. Não se considera encerrada a auditoria global de lifecycle nem a homologação de múltiplas janelas/renderizações no Foundry real.


### 5.3 Continuação do inventário de lifecycle — listeners globais e gesto do seletor de cores

A leitura dos módulos especializados revelou dois casos adicionais que não eram cobertos pelo recorte anterior:

- O autocomplete/seletor de propriedades registrava eventos `resize` e `scroll` em `window`, com namespace por ficha. A limpeza existente removia os handlers delegados de `document`, mas não os de `window`; assim, uma ficha fechada ou renderizada novamente podia deixar callbacks globais ativos.
- O seletor de cores registrava handlers temporários de `pointermove`, `pointerup` e `pointercancel` durante o gesto de seleção. A rotina de finalização removia `pointermove` e `pointerup`, mas não removia o próprio handler de `pointercancel`, permitindo acumular callbacks residuais no elemento enquanto ele permanecesse conectado.

**Correções incrementais nesta fatia:**
- O seletor de propriedades agora guarda uma rotina de cleanup para o namespace de `window`; a rotina é executada antes de registrar uma nova geração e também no descarte da ficha.
- `disposeActorSheetListenerResources()` passou a incluir esse cleanup, mantendo o descarte idempotente.
- O finalizador do gesto do seletor de cores agora remove explicitamente os handlers de movimento, liberação e cancelamento, qualquer que seja o evento que encerre o gesto.
- O teste de lifecycle foi ampliado para confirmar que a rotina do seletor de propriedades também é executada e tem sua referência zerada.

**Limites:** a correção de lifecycle do seletor de cores ainda precisa de validação interativa no navegador/Foundry. O inventário de observers, listeners e operações assíncronas continua em andamento; este recorte não autoriza concluir a auditoria global.


### 5.4 Invalidação de continuações assíncronas de renderização

A leitura de `_onRender()` mostrou uma janela de concorrência: o método aguarda a renderização-base, a migração de dados legados e a inicialização das regras antes de instalar listeners, observers e hooks globais. O fechamento da ficha já removia esses recursos, mas não invalidava explicitamente uma continuação de `_onRender()` que ainda estivesse aguardando.

**Correção incremental:**
- Cada execução de `_onRender()` recebe uma geração própria.
- Após cada fronteira assíncrona (`super._onRender()`, migração legada e inicialização das regras), a execução confirma que ainda pertence à geração atual.
- `_onClose()` incrementa a geração antes do descarte dos recursos, invalidando continuações pendentes.
- Uma renderização mais nova também invalida a continuação de uma renderização anterior, impedindo que a execução antiga prossiga para registrar listeners/hooks depois da mais recente.
- O contrato de lifecycle verifica a presença das três guardas e a invalidação no fechamento.

**Validação:** HEAD `f0392c11c8f9d710373a3624a847f98b8ca7ac70`; workflow Validate NEXUS aprovado; suíte com 108/108 arquivos de teste aprovados.

**Limites:** o teste automatizado atual valida o contrato estrutural das guardas, não simula o ciclo real de ApplicationV2. Continua necessária a homologação de fechar durante migração, renderizações consecutivas e reabertura no Foundry VTT 14.360. A auditoria de operações assíncronas em handlers e escritas persistentes ainda não está concluída.


### 5.5 Proteção de atualizações visuais após fechamento ou renderização substituta

A revisão dos fluxos assíncronos iniciados pela UI encontrou outro risco: uma operação de persistência pode começar enquanto a ficha está aberta e terminar depois que ela foi fechada ou substituída por uma renderização mais recente. Se a continuação chamar `sheet.render()` sem validar a janela, pode reabrir a ficha ou atualizar uma view obsoleta.

**Correções incrementais:**
- Listeners da ficha agora centralizam refreshes em `renderSheetIfOpen()`, que exige que a ficha continue renderizada, conectada e na mesma geração em que os listeners foram ativados.
- O editor de aliases verifica a geração e a conexão da ficha antes de solicitar renderização para restaurar foco/scroll. A gravação do Actor não é cancelada por isso.
- Os fluxos de atualização de definição e de instâncias da Biblioteca capturam a geração no início da operação e só atualizam a UI se a ficha continuar na mesma geração.
- As gravações já iniciadas continuam podendo concluir; a proteção evita apenas a continuação visual obsoleta, sem cancelar persistência válida.

**Validação:** o contrato DOM/lifecycle foi ampliado para verificar os guards nos três pontos de integração. A validação CI do HEAD que contém essas alterações ainda precisa ser registrada.

**Limites:** não foi feita uma varredura exaustiva de todos os métodos assíncronos da classe principal. Operações de domínio devem continuar sendo revisadas separadamente para distinguir efeitos persistentes válidos de efeitos visuais descartáveis. A homologação de fechamento durante operações no Foundry VTT 14.360 permanece pendente.

### 5.6 Invalidação de restaurações visuais agendadas por renderizações anteriores

A revisão da concorrência da própria classe da ficha encontrou uma continuação visual ainda sem ownership de geração: `render()` captura foco, valores temporários e posições de rolagem, e agenda sua restauração em dois `requestAnimationFrame`. Diferentemente das continuações de `_onRender()` e dos refreshes de listeners, essa restauração não verificava se uma nova solicitação de render havia substituído a view capturada.

**Correção incremental:**
- Cada chamada a `render()` agora incrementa `_nexusUiRestoreGeneration` e captura a geração correspondente.
- A continuação só agenda a restauração se ainda pertencer à geração atual.
- A própria restauração volta a verificar a geração antes de tocar no DOM, cobrindo também o intervalo entre os dois `requestAnimationFrame`.
- `_onClose()` incrementa a geração para invalidar callbacks pendentes ao fechar a ficha.
- O teste de contrato DOM/lifecycle verifica a geração por solicitação, as guardas antes do agendamento e da aplicação, e a invalidação no fechamento.

A correção afeta somente restauração de estado visual transitório. Não cancela operações persistentes nem altera layouts, dados do Actor ou contratos públicos.

**Validação do código:** HEAD `478506076e289ca71d6a6d6b637a33f3f8a07c9f`; workflow Validate NEXUS aprovado; suíte com 108/108 arquivos de teste aprovados.

**Limites:** o teste automatizado verifica o contrato estrutural; a ordem real de resolução de múltiplas chamadas de `ApplicationV2.render()` e a restauração de foco/rolagem ainda precisam de homologação no Foundry VTT 14.360. A revisão de concorrência entre operações persistentes de domínios distintos continua em andamento.

## 6. Plano de execução

| Fase | Domínio | Trabalho | Gate |
|---|---|---|---|
| 0 | Baseline | Inventário, árvore, métricas, docs e estado de branches | Relatório revisado e baseline reproduzível |
| 1 | Contratos | Ownership, dependências, direção de imports e API pública | Testes de grafo e contratos |
| 2 | Bootstrap | Composição por subsistema, factories e lazy/eager | Hooks/lifecycle e fachada preservados |
| 3 | Dados e Lógica | Propriedades, fórmulas, aliases, schemas e writes | Zero, negativos, concorrência e migrações |
| 4 | Ficha e Canvas | Contexto, renderização, operações, listeners e lifecycle | Regressões e persistência |
| 5 | Biblioteca | Explorer, Inspector, Application, providers e transferências | Paginação, previews, ações e permissões |
| 6 | Menus e janelas | Context menus, painéis, foco, layering e cleanup | Teclado, múltiplas janelas e dispose |
| 7 | Personalização | Design System, perfis, temas, previews e CSS customizado | Precedência, escopo e preview isolado |
| 8 | Mídia | Registry, capabilities, pipeline, cache e storage | Limites, descarte e formatos reais |
| 9 | CSS e templates | Cascata por domínio, partials e acessibilidade | Comparação visual e contratos DOM |
| 10 | Testes e pacote | Validadores por domínio, suite única e pacote | CI, ZIP, instalação/atualização |
| 11 | Homologação | Foundry V14.360 real, mundo descartável | Aceite manual documentado |

As fases podem ter subetapas pequenas. A ordem exata será ajustada após o mapa de dependências e medições.

## 7. Critérios para cada alteração

1. Identificar leitores, escritores, consumidores, eventos e dados afetados.
2. Registrar comportamento atual antes de mover código.
3. Definir contrato de entrada/saída e ownership.
4. Extrair primeiro lógica pura; depois efeitos e UI.
5. Preservar API/fachada e formatos existentes.
6. Adicionar testes de comportamento e contrato; não substituir por assertions textuais frágeis.
7. Rodar suíte, sintaxe, grafo, validação do pacote e CI.
8. Medir desempenho antes/depois quando a alteração alegar otimização.
9. Para UI, persistência, permissões e lifecycle, manter Foundry real como gate.
10. Registrar o que foi testado e o que permanece pendente.

## 8. Fora de escopo nesta linha de trabalho

- Alterar `main`, `manifest.json` ou `system.json`.
- Publicar release, atualizar versão ou download.
- Mudar regras mecânicas ou schemas de Actors/Items sem plano específico.
- Reescrever a ficha, Biblioteca ou CSS em um único commit.
- Remover compatibilidade legada sem mapear dados e consumidores.
- Declarar aprovação funcional do Foundry apenas com CI.

## 9. Estado da auditoria

- [x] HEAD de main e branch de referência registrados.
- [x] Árvore completa inventariada.
- [x] Hotspots por tamanho identificados.
- [x] Métricas iniciais de CSS coletadas.
- [x] Documentação de arquitetura, ficha, Biblioteca, Design System e mídia consultada.
- [x] Contrato automatizado inicial de direção de dependências: Core não importa apresentação; Biblioteca não importa ficha; Ficha não importa UI da Biblioteca. Auditoria integral de todas as dependências de runtime continua pendente.
- [ ] Inventário completo de listeners, observers, timers e cleanup por domínio.
- [x] Terceira fatia de lifecycle: invalidação de continuações assíncronas obsoletas de `_onRender()` no fechamento e em renderizações concorrentes.
- [x] Quarta fatia de lifecycle: evita refreshes visuais após fechamento/supersessão em listeners, editor de aliases e integração da Biblioteca.
- [x] Segunda fatia de lifecycle: cleanup do listener global de janela do seletor de propriedades e finalização completa dos handlers de gesto do seletor de cores.
- [x] Primeiro recorte de lifecycle da ficha: descarte de menu contextual, listener global de criação de grupos e timers pendentes ao reativar/fechar.
- [ ] Baseline de tempo/custo de renderização por fluxo.
- [ ] Auditoria detalhada dos modelos persistidos e compatibilidade.
- [x] Primeira extração de contrato puro compartilhado entre Biblioteca e ficha implementada nesta branch.
- [x] Adaptador da ficha para aplicação de recursos da Biblioteca extraído e coberto por testes simulados.
- [x] CI do commit `c1ccfd96b2e57baabfc17993f9b87be3916bd84f`: workflow Validate NEXUS aprovado; suíte com 108/108 arquivos de teste aprovados.
- [x] CI do HEAD `d0f9dae9720fb3c75140396c7f059d8897051247`: workflow Validate NEXUS aprovado; suíte com 108/108 arquivos de teste aprovados.
- [x] CI do HEAD `f0392c11c8f9d710373a3624a847f98b8ca7ac70`: workflow Validate NEXUS aprovado; suíte com 108/108 arquivos de teste aprovados.
- [x] CI do HEAD `d212f690c04b93148e8e1f92c0dda82d0da14c6e`: workflow Validate NEXUS aprovado; suíte com 108/108 arquivos de teste aprovados.
- [ ] Refatorações incrementais e validações por domínio.


### 5.7 Coordenação das gravações de propriedades, migrações e inicialização das regras

A investigação de concorrência encontrou três mecanismos que protegiam operações relacionadas ao mesmo Actor, mas não compartilhavam a mesma fronteira de escrita:

- `serializeActorPropertyWrite()` serializava edições interativas de propriedades por instância de Actor.
- `migrateLegacyActorData()` compartilhava uma migração em andamento entre fichas, mas executava suas gravações fora da fila de propriedades.
- `_ensureNexusRulesData()` compartilhava a inicialização em andamento entre fichas, mas também chamava `actor.update()` diretamente.

O risco concreto é uma escrita baseada em snapshot antigo. A migração de perícias constrói `nextSkills` a partir de `actor.system`; a inicialização de atributos calcula valores padrão a partir do estado lido. Se uma edição interativa alterar o mesmo caminho enquanto uma dessas operações aguarda sua gravação, a operação baseada no snapshot anterior pode prevalecer. A deduplicação por Actor impedia duas migrações iguais, mas não coordenava migração/inicialização com uma edição normal.

**Correção incremental nesta branch:**
- `migrateLegacyActorData()` agora executa a migração dentro de `serializeActorPropertyWrite(actor, ...)`.
- `_ensureNexusRulesData()` também executa sua inicialização dentro da mesma fila por Actor.
- As edições normais continuam usando a fila existente; nenhuma nova fila paralela foi criada.
- O compartilhamento de operações em andamento entre fichas foi preservado.
- Não houve alteração de schema, flags, caminhos persistidos, valores padrão ou regras de migração.

**Teste de concorrência:** adicionado `tests/actor-write-coordination.test.mjs`. O teste controla a conclusão da gravação da migração, tenta iniciar uma edição no mesmo Actor e verifica que ela permanece aguardando a transação. Depois da migração, a edição é aplicada e seu valor permanece. Um contrato adicional verifica que a inicialização das regras também usa a fila compartilhada.

**Limite da validação:** o teste simula a ordem concorrente e protege o contrato do NEXUS; não substitui uma sessão real no Foundry VTT 14.360 nem prova comportamento entre clientes/usuários diferentes. A fila é local ao cliente e à instância de Actor; a coordenação distribuída do Foundry continua sendo responsabilidade da plataforma.

### 5.8 Demais gravações de propriedades do Actor

A varredura dos pontos de escrita da ficha encontrou caminhos que ainda não entravam na fila por Actor, embora alterassem propriedades que podem ser editadas por outros controles ou por outra janela:

- Ajustes de recursos liam o valor atual antes de gravar. Cliques próximos podiam calcular ambos os resultados a partir do mesmo valor anterior.
- A ação de interação `calculate` persistia o resultado diretamente depois da avaliação da rolagem.
- A sincronização do retrato a partir do token gravava `img` diretamente.
- A edição do nome do Actor no inspetor de componentes também gravava diretamente.

**Correção incremental nesta branch:**
- `_adjustResource()` agora executa a leitura do valor atual, o cálculo do novo valor e a gravação dentro da fila compartilhada. Isso serializa ajustes consecutivos e evita perder incrementos/decrementos concorrentes originados no mesmo cliente.
- A persistência de resultados de `calculate` entra na fila compartilhada.
- A sincronização do retrato e a edição do nome do Actor também usam a fila.
- O retorno da atualização de recursos foi preservado para não alterar o contrato do método.
- Foram adicionadas verificações estruturais ao teste `actor-write-coordination.test.mjs` para proteger essas fronteiras.

**Limites:** a avaliação da fórmula/rolagem continua ocorrendo antes de entrar na fila; a fila protege a gravação, não transforma a ação em transação distribuída nem garante exclusão entre clientes. Operações de layout continuam usando sua própria fila, pois atualizam outro conjunto de dados e têm estratégia de mesclagem específica. A varredura de escritas diretas deve continuar nos demais subsistemas antes de declarar concluída a auditoria de persistência.

### 5.12 Espelhamento legado da Biblioteca dentro da fila canônica

A varredura identificou que o salvamento de recursos da ficha atualizava o armazenamento canônico da Biblioteca pela fila de usuário, mas escrevia os flags legados de componentes/grupos depois que essa fila era liberada. Outra operação poderia gravar uma versão mais recente da coleção e do espelho; em seguida, o espelho atrasado do salvamento da ficha poderia restaurar uma versão anterior.

**Correção incremental:**
- `updateNexusLibraryStore()` aceita uma lista opcional de coleções legadas a espelhar e executa essas gravações antes de liberar a fila canônica do usuário.
- `saveSheetResourceToLibrary()` passa as coleções afetadas e mantém o comportamento de aviso quando o espelho falha.
- O salvamento canônico continua sendo a fonte principal; falha de compatibilidade legada não desfaz a gravação canônica.
- Chamadas existentes sem opções de espelhamento mantêm o comportamento anterior.

**Testes:** cenário concorrente entre salvamento da ficha e atualização de coleção, além de falha do espelho legado sem perda da gravação canônica.

### 5.11 Sincronização de Modelo Base na fila de propriedades do Actor

A varredura de persistência identificou que `applyActorLibraryTemplateUpdate()` atualizava um Actor existente diretamente, fora de `serializeActorPropertyWrite()`. Essa operação pode alterar campos descritivos do Actor e os metadados do vínculo com o Modelo Base enquanto a ficha grava outras propriedades.

**Correção incremental:**
- A aplicação da atualização do Modelo Base agora usa a fila compartilhada por Actor.
- O plano de sincronização é calculado dentro da fila, depois das gravações anteriores, para que a comparação com a linha de base considere o snapshot mais recente disponível no cliente.
- A criação de novos Actors (`Actor.create`) e a inicialização em hooks `preCreate` permanecem fora dessa fila, pois não são atualizações concorrentes de um Actor já existente.
- Não há mudança nos campos permitidos, nos dados persistidos ou no contrato público da função.

**Teste:** adicionado cenário concorrente em que uma edição local termina antes da sincronização; o plano deve reconhecer o conflito e preservar a edição.

**Limite:** a fila continua local ao cliente e não coordena gravações de outras sessões ou clientes Foundry.

### 5.10 Coordenação da normalização do layout ativo durante migração

A revisão das duas filas identificou que a migração legada também normaliza `flags.nexus.activeLayout`. Embora a migração esteja serializada pela fila de propriedades do Actor, a persistência de layouts e a troca de layout usam uma fila própria. Como a migração pode aguardar outras gravações do Actor depois de ler o layout ativo, uma operação de layout concorrente poderia persistir uma seleção mais recente e, em seguida, ser sobrescrita pelo valor calculado a partir do snapshot anterior.

**Correção incremental nesta branch:**
- `migrateLegacyActorData()` aceita um callback opcional para normalizar o layout ativo.
- A integração da ficha fornece esse callback usando `_writeLayouts(layouts, activeId, { render: false })`, portanto a migração passa pela mesma fila, releitura e mesclagem dos layouts.
- A fila de propriedades continua coordenando as demais alterações da migração; a fila de layouts continua responsável pelo conjunto de dados e pela seleção ativa.
- O fallback direto de `setFlag()` é mantido para consumidores que invoquem a função de migração sem a integração da ficha.
- Não há mudança no schema ou no formato persistido.

**Testes:** adicionadas verificações para confirmar que a migração delega a normalização ao callback fornecido e que a ficha conecta esse callback ao escritor serializado de layouts.

**Limite:** a coordenação é local ao cliente. Escritas concorrentes de outros clientes continuam dependendo das garantias de persistência do Foundry e não são transformadas em uma transação distribuída.

### 5.9 Coordenação da troca do layout ativo

A revisão do caminho de persistência dos layouts encontrou uma operação que contornava a fila própria do Canvas: `_switchLayout()` alterava `flags.nexus.activeLayout` diretamente por `setFlag()`, enquanto `_writeLayouts()` persistia layouts e layout ativo em uma fila compartilhada por Actor.

Essas operações podem se sobrepor. Uma gravação de layout que já esteja aguardando pode reler ou persistir um valor ativo capturado antes da troca, fazendo a seleção recém-realizada ser substituída.

**Correção incremental nesta branch:**
- `_switchLayout()` agora usa `_writeLayouts(layouts, id, { render: false })`.
- A troca passa pela mesma fila, releitura e mesclagem de snapshots já utilizadas pelas demais alterações de layout.
- A renderização continua ocorrendo após a persistência, como antes.
- Foi adicionado um contrato estrutural em `actor-write-coordination.test.mjs` para impedir que a troca volte a gravar `activeLayout` diretamente.

A mudança não altera o formato persistido; apenas unifica o caminho de escrita. A coordenação continua local ao cliente. A interação com gravações de layout realizadas por outros clientes precisa ser avaliada separadamente no contexto do Foundry.

### 5.13 Resultado parcial ao falhar a organização pós-salvamento da Biblioteca

A revisão do fluxo de salvamento de recursos da ficha encontrou duas persistências distintas e sequenciais: primeiro a definição é gravada no armazenamento canônico da Biblioteca; depois, quando uma pasta foi escolhida, a preferência de organização recebe a atribuição do recurso.

A segunda etapa é metadado organizacional, não parte do conteúdo da definição. Se ela falhasse, `saveSheetResourceToLibrary()` propagava a exceção como se o salvamento inteiro tivesse falhado, embora o recurso já estivesse persistido. Na interface, isso podia induzir uma nova tentativa e criar uma cópia adicional.

**Correção incremental:**
- A gravação canônica continua sendo a operação principal e não é revertida por falha posterior de organização.
- Falha na atribuição à pasta agora é devolvida em `warnings`, com indicação explícita de que o recurso foi salvo e a organização não pôde ser confirmada.
- A janela da Biblioteca apresenta o aviso após a confirmação do salvamento, sem classificar o recurso persistido como falha total.
- O contrato de retorno existente (`saved`, `items`, `warnings`) é preservado; nenhuma estrutura persistida, ID ou schema foi alterado.

**Teste:** `tests/library-sheet-save.test.mjs` agora cobre a falha da atualização de preferências depois da gravação canônica e verifica que o recurso permanece salvo, com aviso de resultado parcial.

**Limite:** as duas gravações continuam sendo operações separadas; esta mudança torna o resultado parcial explícito, mas não cria transação atômica entre o armazenamento canônico e as preferências do usuário.

### 5.14 Mesclagem de edições concorrentes nas células de tabelas do Canvas

A continuação da auditoria do Canvas cruzou o handler de edição de células (`data-table-cell`) com a fila de layouts e o algoritmo `mergeLayoutSnapshots()`. O handler lê um snapshot do layout, altera `component.cells[index]` e entrega o resultado ao escritor serializado. A fila relê o estado persistido e faz uma mesclagem de três vias, mas o algoritmo tratava arrays não identificados como substituições integrais.

Assim, duas gravações concorrentes em índices diferentes do array `cells` do mesmo componente poderiam ser serializadas e, ainda assim, a segunda substituição descartar a primeira alteração, porque a fila não sabia combinar as posições independentes.

**Correção incremental:**
- Arrays `cells` agora são mesclados por índice usando base, snapshot desejado e estado mais recente.
- Se apenas um lado alterou uma posição, a alteração desse lado é preservada.
- Se os dois lados alteraram a mesma posição, prevalece o snapshot submetido pela operação atual.
- Alterações de tamanho continuam respeitando a forma escolhida pelo snapshot atual quando ambos os lados alteram a estrutura.
- Os arrays de componentes, grupos e links mantêm a mesclagem identificada existente; outros arrays não recebem uma política genérica nova.

**Testes:** criado `tests/layout-merge.test.mjs` com cenários de edição em células diferentes, conflito na mesma célula, preservação de valor mais recente e alteração do tamanho do array.

**Limite:** os testes cobrem a política pura de mesclagem. A interação real entre dois editores no Foundry VTT 14.360 continua pendente de homologação manual.

### 5.15 Persistência única para marcadores de proficiência vinculados

A auditoria de operações compostas entre o Canvas e os dados do Actor identificou `_setProficiencyLevel()` como um fluxo que persistia o mesmo estado em dois lugares quando o componente possuía `actionPath`: primeiro alterava `component.proficiencyLevel` no layout e gravava o layout; depois atualizava a propriedade de origem no Actor.

A leitura e a renderização do marcador já priorizam o valor resolvido de `actionPath` quando esse vínculo existe. Portanto, `component.proficiencyLevel` era uma cópia redundante nesse modo. Se a gravação do Actor falhasse após a gravação do layout, os dois armazenamentos ficariam divergentes, embora o layout vinculado não precisasse guardar esse valor.

**Correção incremental:**
- Para componentes com `actionPath`, a operação agora atualiza somente a propriedade vinculada por `_updateSystemValue()` e encerra o fluxo.
- Para componentes sem vínculo, o nível continua sendo armazenado em `component.proficiencyLevel` no layout, como antes.
- A validação numérica do valor vinculado foi preservada.
- Não há alteração de schema, IDs, formato de layout ou dados persistidos existentes.

**Teste:** `tests/actor-write-coordination.test.mjs` verifica estruturalmente que o ramo vinculado atualiza apenas a propriedade de origem, enquanto o ramo sem vínculo mantém a persistência no layout.

**Limite:** a alteração elimina a duplicação de gravação nesse fluxo específico; não transforma outras operações compostas Actor/Canvas em transações atômicas. A interação permanece sujeita à homologação manual no Foundry VTT 14.360.

### 5.16 Renomeação recuperável de aliases e propriedades nativas

A auditoria dos handlers de renomeação em `actor-alias-listeners.js` identificou uma sequência de gravações dependentes: mover dados em `customData`, atualizar referências nos layouts e, por fim, persistir a definição do alias/propriedade nativa. Uma falha depois da primeira gravação podia deixar o valor no novo caminho enquanto a definição ainda apontava para o antigo. Os leitores não conseguiriam necessariamente localizar o valor, apesar de a operação de renomeação ter começado a persistir.

**Correção incremental:**
- A migração de payload passou a copiar o valor para o novo caminho sem apagar o caminho anterior.
- A nova definição é persistida primeiro e conserva o caminho anterior em `legacyKeys`.
- Em seguida, o payload é copiado e as referências dos layouts são atualizadas.
- Se a cópia ou a gravação do layout falhar, a definição já publicada continua reconhecendo o caminho legado; o valor antigo não foi destruído.
- A leitura de metadados das propriedades nativas (`checkbonus` e `roll`) agora usa o mesmo fallback por `legacyKeys` que já existia para aliases personalizados.
- Os fluxos de restauração/reset também preservam o caminho anterior: a definição é publicada com `legacyKeys` antes da migração das referências, e os valores legados não são removidos.
- O conflito com um destino já ocupado continua sendo explícito e impede a migração antes da publicação da nova definição.

**Testes:** criado `tests/actor-aliases.test.mjs` para verificar cópia sem remoção do valor legado, leitura de fallback durante uma migração parcial, preferência pelo valor canônico depois da cópia, preservação dos dados diante de conflito/caminho inválido e a ordem das gravações nos handlers de renomeação e reset.

**Limites:** a mudança cobre os handlers atuais de renomeação e restauração/reset de aliases personalizados e propriedades nativas. Migrações históricas de Actors e alterações concorrentes originadas em outros clientes ainda precisam de avaliação específica; a coordenação continua local ao cliente e não cria transação distribuída entre Actor e Canvas. A homologação funcional no Foundry VTT 14.360 permanece pendente.

### 5.17 Segurança de leitura e cópia de dados de aliases

A revisão da implementação da seção 5.16 encontrou uma fragilidade adicional no novo helper de cópia: a leitura de caminhos intermediários usava acesso comum a propriedades JavaScript, que também pode alcançar membros herdados do protótipo. Um caminho como `custom.toString` poderia ser confundido com um valor persistido; além disso, a travessia do destino precisava distinguir propriedades próprias de propriedades herdadas.

**Correção incremental:**
- A leitura do payload agora exige `Object.hasOwn` em cada segmento e rejeita travessia por arrays.
- A criação de segmentos de destino só reutiliza objetos que sejam propriedades próprias e objetos simples não-array; membros herdados não são aceitos.
- A clonagem é protegida por tratamento de erro; payloads não clonáveis retornam estado inválido sem deixar mutação parcial.
- O teste estrutural da ordem das gravações agora verifica primeiro a presença de cada operação antes de comparar posições. Isso evita falsos positivos quando um trecho esperado estiver ausente.

**Testes:** adicionados casos para origem herdada e segmento de destino herdado, além de tornar as asserções de ordenação estritas.

**Limites:** a mudança protege o helper de migração de payload. A auditoria de colisões entre `legacyKeys` e a integração do PropertyRegistry ao resolvedor de runtime permanecem como trabalho separado; não devem ser consideradas resolvidas por esta correção.

## 6. Revisão integrada do plano, documentação e estado de entrega

**Snapshot consultado:** 2026-12-15. A revisão distingue o que existe na `main`, o que está em branches/PRs e o que continua sendo apenas requisito ou proposta nos documentos de planejamento.

### 6.1. Estado da linha estável

- `main`: commit `86cd0a5c1ed09cd28a797f047b2a839be9d53ece`.
- `manifest.json` e `system.json`: ambos declaram NEXUS `1.0.0.253`, Foundry mínimo `14`, verificado `14.360`, e apontam para o mesmo manifesto e pacote de release. Os dois arquivos têm o mesmo blob SHA no snapshot consultado.
- A release `v1.0.0.253` é a referência estável publicada na documentação e no README.
- O workflow `Validate NEXUS` executa `node tests/run-all.mjs` com Node 22. O workflow `Validate and Release` valida, constrói e testa `nexus.zip`; a publicação estável só ocorre em push para `main` cujo commit contém o marcador `[release]` exato. Depois da confirmação do asset, o workflow sincroniza `manifest.json` e `system.json`.
- Consequência: não antecipar bump de versão, URL de download ou edição manual do manifesto durante a auditoria. A sincronização deve continuar vinculada ao pacote e à release realmente validados.

### 6.2. Estado das pull requests abertas

Foram encontradas 22 PRs abertas no repositório. Nenhuma das 22 possui submissão formal de review (APPROVED, CHANGES_REQUESTED ou COMMENTED) registrada no endpoint de reviews no snapshot consultado. Portanto, **não há PR formalmente aprovada aguardando merge**. PR aberta, CI verde ou branch existente não equivalem a aprovação.

| PR | Estado observado | Dependência/base | Encaminhamento |
|---|---|---|---|
| #302 | Draft, aberta; CI anterior verde; nova validação em execução após as correções de aliases | Empilhada sobre #301 | Manter como trilha de arquitetura; só tirar de draft após revisão completa e homologação |
| #301 | Draft, aberta; CI verde no HEAD consultado | Base `main` | Revisar e validar menus/janelas como pré-requisito da #302 |
| #215 | Draft, aberta | Base na branch da #214 | Triagem de obsolescência e dependência |
| #214 | Draft, aberta | Base na branch da #213 | Triagem de obsolescência e dependência |
| #213 | Draft, aberta | Base `main` | Comparar com a arquitetura atual da Biblioteca antes de reaproveitar |
| #212 | Draft, aberta | Base `main` | Reavaliar cobertura de lifecycle frente aos testes atuais |
| #211 | Draft, aberta | Base em branch de estabilização anterior | Comparar com as correções já integradas e fechar/rebasear somente após análise |
| #209 | Draft, aberta | Base `main` | Revisar contra a ficha atual; não substituir a arquitetura atual pela reconstrução histórica sem evidência |
| #193 | Draft, aberta | Base `main` | Verificar sobreposição com #301 e arquitetura atual de menus |
| #190 | Aberta, não draft | Base `main` | Revisar estado e checks; não presumir aprovação |
| #187 | Draft, aberta | Base `main` | Verificar sobreposição com #301 |
| #185 | Aberta, não draft | Base `main` | Revisar estado e checks; não presumir aprovação |
| #156 | Aberta, não draft | Base `main` | Triagem da fundação de expressões/chat |
| #155 | Aberta, não draft | Base `main` | Triagem de refinamentos da Biblioteca |
| #144 | Draft, aberta | Base `main` | Comparar com transferências universais atuais |
| #143 | Draft, aberta | Base em branch de transferência universal | Triagem de dependência |
| #142 | Draft, aberta | Base `main` | Comparar com contratos atuais de cartões universais |
| #141 | Draft, aberta | Base `main` | Comparar com contratos atuais de cartões universais |
| #140 | Draft, aberta | Base `main` | Comparar com providers atuais da Biblioteca |
| #139 | Draft, aberta | Base `main` | Comparar com contratos atuais de transferência |
| #137 | Draft, aberta | Base `main` | Comparar com fundação atual de cartões |
| #124 | Draft, aberta | Base `main` | Verificar se a estabilização antiga ainda tem mudanças únicas |

As PRs #301 e #302 não têm reviews formais. A #301 tem os workflows de validação e empacotamento aprovados no HEAD consultado; a #302 também tinha validação e empacotamento aprovados no HEAD `4221a5c`. Esses resultados são históricos e não cobrem commits posteriores. As correções mais recentes de segurança de cópia de aliases ainda aguardam conclusão dos workflows no HEAD atual. As PRs antigas listadas acima não devem ser mescladas em lote: várias são drafts antigos, empilhados ou sobrepostos a entregas mais novas já integradas à `main`.

### 6.3. Matriz de execução do plano arquitetural

| Domínio | Situação real observada | Trabalho ainda necessário |
|---|---|---|
| Bootstrap e fachada pública | A fachada `game.nexus.*` e o bootstrap modular existem | Inventariar todos os serviços, ownership, dependências e contratos públicos |
| Propriedades e fórmulas | Schema, caminhos, catálogo, PropertyRegistry e motor de fórmulas existem | Unificar/explicitar o contrato entre catálogo, aliases, resolvedor de runtime, expressões e gravação; testar colisões e ambiguidades |
| Persistência de Actor | Há fila por Actor, migrações e escritas coordenadas em fluxos importantes | Auditar os escritores restantes, concorrência entre clientes e recuperação de falhas |
| Ficha e lifecycle | A ficha usa `ActorSheetV2` com `HandlebarsApplicationMixin`; há extrações e guardas de lifecycle na branch #302 | Completar inventário de listeners, observers, timers, janelas e operações assíncronas |
| Canvas e grupos | Hierarquia, operações estruturais, geometria, seleção, cópia, histórico e bordas têm implementações e testes | Homologar interações reais, layouts antigos, múltiplas fichas e persistência no Foundry |
| Biblioteca | Catálogo, providers, Explorer, Inspector, armazenamento, transferências e backups existem | Verificar contratos entre providers, documentos Foundry, permissões, concorrência e recuperação |
| Comportamentos e automações | Schemas, editor, biblioteca e runtime de ações existem | Auditar permissões, limites, ciclo de dependências, erros e compatibilidade de fluxos antigos |
| Design System e temas | Tokens, perfis, temas e CSS personalizado existem | Revisar precedência, isolamento, acessibilidade, conflitos com módulos e regressão visual |
| Mídia | Modelo de mídia, serviços e storage existem | Validar formatos/capacidades reais, origem externa, cache, miniaturas, lazy loading e descarte |
| CSS e templates | Folhas grandes e templates consolidados existem | Fazer auditoria por domínio; não reordenar a cascata inteira nem mover arquivos sem evidência |
| Testes e pacote | Suíte automatizada e workflow de ZIP existem | Aumentar testes de integração e manter homologação manual separada |
| Manifesto e release | Manifestos estão sincronizados em 1.0.0.253 e há gate automatizado de release | Só atualizar após integração aprovada, versão definida, pacote validado e homologação |

### 6.4. Requisitos do planejamento que não podem ser tratados como entregues

O documento de planejamento arquitetural distingue explicitamente diretrizes definidas, propostas e pendências, e avisa que não é uma auditoria do código. Permanecem como requisitos a verificar, não como funcionalidades automaticamente concluídas:

- Criação visual e avançada de componentes com formato interno compartilhado e conversão Visual → Avançado.
- Propagação explícita e segura de atualizações de definições da Biblioteca para instâncias existentes.
- Herança completa de tema global, categoria, componente e instância, com precedência por propriedade.
- Registro de propriedades realmente consistente entre catálogo, runtime, fórmulas, bindings e módulos.
- Modelo de módulos que possam adicionar ou substituir estruturas sem presumir atributos universais.
- Camadas de token, moldura e efeitos independentes.
- Pipeline completo de mídia com versões estáticas/animadas, cache, lazy loading e controle de animações.
- Virtualização de listas extensas, quando houver evidência de volume e necessidade.
- Segurança e permissões para componentes avançados; não assumir execução irrestrita de JavaScript.
- Compatibilidade com módulos externos e uso consistente de APIs públicas do Foundry.

### 6.5. Novas etapas necessárias

A revisão identificou que o plano original precisa de gates explícitos adicionais, sem transformar cada item em uma refatoração:

1. **Reconciliação de PRs e branches:** classificar cada PR antiga como incorporada, substituída, ainda única ou obsoleta; preservar histórico e não mesclar branches sobrepostas em lote.
2. **Contrato único de propriedades:** testar a relação entre `property-schema`, `property-paths`, `property-registry`, `property-catalog`, aliases, resolvedor de runtime e persistência.
3. **Validação de dados e concorrência:** cobrir falhas intermediárias, aliases ambíguos, gravações concorrentes, migração idempotente e comportamento entre clientes.
4. **Integração Foundry real:** mundo descartável, GM e jogador em clientes distintos, Actors antigos e novos, documentos/compêndios, janelas destacadas e módulos externos representativos.
5. **Acessibilidade e desempenho:** foco por teclado, contraste, conteúdo longo, listas extensas, custo de renderização e listeners após ciclos repetidos de abrir/fechar.
6. **Gate de release:** revisão final do diff, suíte completa, pacote ZIP, instalação/atualização em Foundry, homologação e só então versão/manifestos.

### 6.6. Referências oficiais Foundry VTT V14 consultadas

- API de Applications: https://foundryvtt.com/api/v14/modules/foundry.applications.html
- API de ActorSheetV2: https://foundryvtt.com/api/classes/foundry.applications.sheets.ActorSheetV2.html
- API de DocumentSheetV2: https://foundryvtt.com/api/classes/foundry.applications.api.DocumentSheetV2.html
- API de Documents: https://foundryvtt.com/api/v14/modules/foundry.documents.html
- Desenvolvimento de sistemas e `system.json`: https://foundryvtt.com/article/system-development/
- Gerenciamento e compatibilidade de pacotes: https://foundryvtt.com/article/package-management/
- Guias de migração: https://foundryvtt.com/article/migration/

A documentação V14 confirma o uso de ApplicationV2 como arquitetura atual de aplicações, ActorSheetV2 para fichas de Actor e `DocumentSheetConfig.registerSheet` no hook `init`. Também documenta que atualizações de arrays substituem o array inteiro por padrão e que operações distribuídas entre documentos devem utilizar os mecanismos de lote apropriados. Essas regras precisam ser consideradas em qualquer alteração de persistência.

### 6.7. Decisão de integração

O estado observado **não satisfaz** as condições para declarar todas as PRs e melhorias resolvidas ou iniciar uma publicação na `main`:

- #301 e #302 permanecem drafts sem review formal.
- Há 20 outras PRs abertas sem review formal, com idade e dependências variadas.
- A homologação manual no Foundry VTT 14.360 permanece pendente.
- A auditoria de propriedades/runtime, lifecycle completo, CSS, mídia, permissões e integrações não está concluída.
- Os commits de correção mais recentes precisam de CI verde no HEAD exato.

Assim, esta branch continua sendo a área segura de consolidação. `main`, `manifest.json`, `system.json`, versão e release estável permanecem intocados até que os gates acima sejam satisfeitos.

### 5.18 Resolução segura de caminhos legados no PropertyRegistry

A revisão do registro identificou que `resolve(path)` selecionava a primeira definição que declarasse o caminho em `legacyKeys`. Se duas propriedades diferentes reivindicassem o mesmo caminho legado, a escolha dependeria da ordenação do catálogo, podendo associar uma fórmula ou binding à propriedade errada.

**Correção incremental:**
- O registro agora constrói um índice de candidatos por caminho legado.
- Caminhos canônicos têm precedência sobre referências legadas.
- Um caminho legado é resolvido somente quando existe exatamente uma definição candidata.
- Colisões legadas retornam `null`, em vez de escolher silenciosamente uma propriedade arbitrária.
- As definições canônicas continuam acessíveis individualmente por `getByPath` e `getById`.

**Testes:** adicionados casos para precedência canônica, resolução de legado único e rejeição de legado ambíguo.

**Limites:** essa proteção do PropertyRegistry e a proteção do resolvedor de runtime são contratos relacionados, mas ainda não compartilham um único índice materializado. A integração completa do registro ao runtime continua pendente; a seção 6.5 continua válida.

### 5.19 Resolução de aliases integrada à ficha

A revisão mostrou que a ficha mantinha um resolvedor próprio que procurava aliases e `legacyKeys` com `find()`. Em dados antigos ou importados, duas definições poderiam reivindicar o mesmo caminho legado; a ordem das listas decidiria qual valor seria lido ou alterado. Também era necessário manter a normalização dos caminhos legados coerente com `normalizeNexusPropertyPath()`.

**Correção incremental:**
- Extraída para `actor-aliases.js` a resolução pura de caminhos por chave canônica e chave legada.
- Chaves canônicas têm prioridade sobre referências legadas.
- Prefixos aninhados usam a correspondência mais específica.
- Colisões entre aliases diferentes no mesmo nível de correspondência retornam estado ambíguo.
- O resolvedor da ficha usa o helper compartilhado e a normalização de caminhos do NEXUS.
- A leitura de bindings e a gravação de propriedades/recursos não devem cair silenciosamente para um caminho bruto quando a referência estiver ambígua.
- Caminhos legados singulares (`attribute.*` e `resource.*`) passam pela normalização canônica antes da comparação.

**Testes:** adicionados casos de precedência canônica, colisão de legados, prefixos aninhados, normalização singular/plural e contrato estrutural de bloqueio no resolvedor da ficha.

**Limites:** o PropertyRegistry continua servindo diretamente ao catálogo/seletor, enquanto a resolução de valores ainda mantém a semântica de leitura de dados do Actor, aliases, propriedades virtuais e fórmulas. Unificar completamente esses contratos exige uma etapa própria e testes de integração mais amplos; não deve ser feita por simples substituição do resolvedor atual.

## 7. Reconciliação dos documentos de referência anexados ao projeto

Os arquivos de protótipo e planejamento foram comparados com a arquitetura atual. Eles são fontes de requisitos e histórico de decisões, mas não substituem a leitura do código da `main` nem comprovam que uma funcionalidade esteja implementada.

### 7.1. Lista de ideias para o NEXUS

`Design de PV em HTML (1).txt` organiza sete áreas: fichas modulares, criação de componentes, personalização visual, modularidade/propriedades, biblioteca de mídia, otimização de mídia e compatibilidade. O próprio documento declara que é planejamento, não inventário de funcionalidades concluídas.

**Tratamento no plano atual:**
- Canvas, componentes, biblioteca, propriedades e temas já possuem subsistemas reais no repositório; isso não significa que todos os requisitos do documento estejam completos.
- Criação visual/avançada de componentes e conversão entre modos precisam de um contrato de dados, segurança e testes próprios.
- Módulos com propriedades próprias exigem namespace, permissões e resolução sem pressupor atributos universais.
- Mídia animada, camadas independentes de token/moldura/efeitos, versões estáticas, cache, lazy loading e limite de animações continuam requisitos a verificar, não entregas presumidas.
- Virtualização só deve ser implementada quando medições de volume/desempenho justificarem o custo.

### 7.2. Ideias para Biblioteca e experiência de edição

`Ideias Para Biblioteca.txt` prioriza confiabilidade e experiência cotidiana: sincronização imediata da interface, compatibilidade Foundry, grupos/camadas reais, busca hierárquica, prévias, foco, undo/redo, seleção múltipla, guias, salvamento automático e recuperação. O documento também propõe atualizações controladas de componentes, distinguindo definição, instância e atualização.

**Tratamento no plano atual:**
- A atualização visual não deve aguardar persistência; a persistência deve ser coordenada e reportar falhas de forma clara.
- Undo/redo, histórico, seleção múltipla, guias inteligentes e bloqueio/ocultação de camadas precisam ser avaliados por custo, contratos e impacto no formato persistido.
- Atualização de definições para instâncias existentes é uma etapa arquitetural própria: deve apresentar diff, permitir aceitação, preservar overrides locais e ter rollback/compatibilidade.
- Não se deve converter sugestões em implementação automática sem validar utilidade e impacto no Foundry.

### 7.3. Protótipos históricos da ficha

- `Criar sistema Nexus.txt` é um protótipo visual/funcional de Canvas v10. Serve como referência histórica de interação, não como contrato atual.
- `Reconstruir Ficha V1.txt` registra o protótipo V1.4. Ele propõe grupos como contêineres DOM reais.
- `Reconstruir Ficha V1 (1).txt` registra a candidata 1.14.0 e propõe configuração de barras, busca de propriedades numéricas, caminhos manuais, cor, orientação, rótulo/ícone, prévia e ajustes de foco.
- `Reconstruir Ficha V1 (2).txt` registra a candidata 1.20.0 e descreve grade da Biblioteca, previews, camadas de janela, superfície visual única de grupo e testes sintéticos. O próprio documento ressalva que não houve execução dentro do Foundry real.

**Decisão de precedência arquitetural:** o protótipo V1.4 não deve ser usado para reintroduzir grupos como contêineres DOM. A auditoria técnica de 2026-12-08 e os contratos atuais do Canvas determinam que componentes continuem como filhos diretos do Canvas e grupos sejam superfícies/estruturas independentes, sem reparenting dos componentes. O protótipo V1.20 é compatível com essa direção no aspecto visual de superfície única; suas verificações de navegador simulado não substituem homologação Foundry.

### 7.4. Princípios funcionais preservados

1. A configuração deve refletir alterações visualmente sem atraso artificial; gravações podem ser assíncronas, mas precisam de coordenação, feedback e recuperação.
2. Definição, instância e grupo são entidades distintas; não confundir atualização de biblioteca com alteração automática de fichas.
3. A ficha coordena a experiência do Actor, mas não deve absorver os serviços universais.
4. O Canvas conserva componentes como filhos diretos; grupos não devem deformar ou reparentar componentes.
5. A Biblioteca trabalha com definições e payloads explícitos, sem depender da estrutura interna da ficha.
6. Compatibilidade e persistência prevalecem sobre simplificações visuais ou refatorações amplas.
7. Protótipos HTML e testes em DOM simulado são referências de desenho e comportamento; somente testes no cliente Foundry comprovam integração real.

### 7.5. Etapas adicionadas à sequência de implementação

A sequência passa a incluir explicitamente:
- Contrato de atualização de definições da Biblioteca para instâncias, com overrides, diff e aceite.
- Auditoria de permissões e sandbox de componentes avançados; nenhum código arbitrário deve ser executado implicitamente.
- Verificação de foco, teclado e acessibilidade em janelas internas/destacadas.
- Medição de desempenho antes de introduzir virtualização, conversão de mídia ou limites globais.
- Compatibilidade entre mundos/Actors antigos, instalações novas e sessões com mais de um cliente.

### 5.20 Bloqueio de gravações no editor de propriedades ambíguas

A auditoria dos consumidores do resolvedor encontrou mais um caminho de escrita além dos handlers gerais da ficha: `actor-property-value-listeners.js` grava valores e expressões do Inspector. Sem uma guarda própria, um binding ambíguo poderia chegar ao ramo genérico e criar/escrever um caminho em `system.*` com o identificador legado.

**Correção incremental:**
- O editor de valores verifica `resolvedPath.ambiguous` imediatamente após resolver o binding.
- Quando há ambiguidade, a gravação é interrompida e o usuário recebe um aviso claro.
- A guarda ocorre antes de validar tipo, salvar fórmula, alterar Actor ou remover uma expressão existente.

**Teste:** o contrato estrutural em `tests/actor-aliases.test.mjs` verifica que o editor de propriedades bloqueia esse caminho.

**Limites:** a auditoria de todos os consumidores indiretos de propriedades/expressões continua em andamento; a correção cobre o editor de valores e os fluxos principais da ficha identificados nesta etapa.

## 18. Consolidação seletiva das PRs da Biblioteca (#212, #214 e #215)

As alterações foram aplicadas seletivamente sobre a implementação atual da branch de consolidação, sem substituir arquivos completos por versões baseadas no `main` de 8 de dezembro.

### Navegação da Biblioteca (#214)

- Extraído `scripts/library/library-navigation-controller.js`.
- `library-application.js` delega ao controller a localização atual, título da aba, breadcrumbs, botões de histórico, navegação para pasta superior e restauração de histórico.
- Estado, preferências, renderização e operações continuam injetados pela aplicação; o controller não assume responsabilidade pela persistência.
- Adicionado `tests/library-navigation-controller.test.mjs`.

### Ciclo de vida e respostas obsoletas (#212)

- Adicionados testes para aguardar a restauração da sessão antes da montagem do Explorer.
- Adicionado teste para garantir que fechamentos simultâneos compartilhem a mesma promessa de limpeza, resolvam operações pendentes e descartem recursos uma única vez.
- Adicionado teste para descartar uma página de catálogo quando o contexto que originou a consulta deixa de ser atual.
- Esses testes foram aplicados à implementação mais recente da branch, não ao código antigo da PR.

### Registro de módulos e cache (#215)

- `library-module-registry.js` agora rejeita IDs de tipos de card duplicados dentro do mesmo módulo antes de qualquer registro parcial.
- Criado `scripts/core/library-resource-cache.js` com `getOrCreateWeakPromise()`, que compartilha builds de metadados em andamento, remove promessas rejeitadas e impede que um build antigo substitua uma entrada criada após invalidação.
- `library-resource-registry.js` usa esse cache para evitar builds concorrentes redundantes de metadados por usuário.
- Adicionados testes de duplicidade, compartilhamento de promessas, rejeição e invalidação durante build.

### Validação

- Commit validado: `6a86ef5d1f0d005b6f1b0697b20294c28e2a913d`.
- `Validate NEXUS` — execução #6496: sucesso.
- `Validate NEXUS` no evento da PR — execução #6497: sucesso.
- `Validate and Release` — execução #8940: validação aprovada; release ignorada por se tratar de PR.
- Suíte completa: **126/126 arquivos de teste aprovados**.

### PR #213 — separação de provedores

A implementação antiga da PR não foi copiada integralmente. A separação foi refeita a partir do conteúdo mais recente da branch, preservando o comportamento atual. O resultado final está registrado na seção 19 abaixo.

## 19. Separação dos provedores da Biblioteca (#213)

A separação foi refeita usando a implementação atual, evitando substituir o registro atualizado por arquivos antigos da PR #213.

- Criado `scripts/core/library-resource-utils.js` para normalização de recursos, limites de paginação, referências, tipos de coleção, pastas padrão, prévias de tema e filtros de texto.
- Criado `scripts/core/library-nexus-provider.js` com o provider de recursos NEXUS.
- Criado `scripts/core/library-foundry-provider.js` com o provider de documentos do Foundry.
- `library-resource-registry.js` foi reduzido a um registro genérico e à composição dos providers. Mantém os exports anteriores de `createNexusLibraryProvider` e `createFoundryLibraryProvider`, preservando os imports existentes.
- O cache assíncrono de metadados da etapa anterior permanece no provider NEXUS via `getOrCreateWeakPromise()`.
- Os providers continuam usando as mesmas dependências e regras de catálogo, busca, coleções, ações, pastas e documentos; a mudança foi estrutural, sem alteração deliberada do contrato externo.

### Validação

- Commit validado: `92062ee82aab981e5cc0225a0ae0ce45bce3fbce`.
- `Validate NEXUS` — execução #6537 (push): sucesso.
- `Validate NEXUS` — execução #6538 (pull request): sucesso.
- `Validate and Release` — execução #8957: validação aprovada; release ignorada por se tratar de PR.
- Suíte completa: **126/126 arquivos de teste aprovados**.

## 20. Reconciliação das PRs abertas

A revisão foi feita por funcionalidade e compatibilidade com a base atual, não por merge automático. Nenhuma PR foi fechada ou mesclada nesta etapa.

| PR | Área | Decisão nesta branch |
|---|---|---|
| #302 | Consolidação arquitetural | Branch principal de trabalho; permanece draft e baseada na linha de #301. |
| #301 | Modernização incremental da ficha | Mantida como base/dependência de #302; precisa ser revisada antes da integração final. |
| #215 | Cache de metadados e IDs de tipos de card | Correções integradas seletivamente. |
| #214 | Navegação da Biblioteca | Controller extraído e integrado seletivamente. |
| #213 | Separação dos providers da Biblioteca | Reextraída a partir da implementação atual; compatibilidade do registry preservada. |
| #212 | Ciclo de vida da Biblioteca | Testes de restauração, fechamento e resposta obsoleta integrados. |
| #211 | Estabilização ampla de Canvas | Não importada integralmente: depende de #185 e mistura mudanças de geometria, hierarquia, persistência e outros subsistemas. A base atual já contém parte das regras de grupo; os elementos ausentes precisam de avaliação funcional separada. |
| #209 | Reconstrução da ficha e propriedades | Recuperados seletivamente o resolvedor contextual e contratos úteis; serviço de leitura/escrita foi implementado sobre o código atual. A PR completa não foi importada porque também altera Canvas, listeners e transferências. |
| #193 e #187 | Remoção de menus antigos | Não integradas: a direção atual é a modernização dos menus em #301/#302, não a remoção isolada proposta por essas PRs. |
| #190 e #185 | Renderer, geometria e interação de grupos Canvas | Não copiadas integralmente: são patches antigos sobre versões anteriores da ficha. A base atual possui geometria/hierarquia mais recente. Redimensionamento visual de grupos continua como candidato separado; o helper geométrico não equivale a handles e fluxo de interação completos. |
| #156 | Chat e motor de expressões | Os módulos centrais e testes correspondentes já estão presentes na main; nenhuma cópia adicional foi feita. |
| #155 | Refinamentos da Biblioteca | A implementação correspondente já está representada nos módulos atuais da Biblioteca; não foi reaplicada a partir do patch antigo. |
| #124 | Busca estruturada da Biblioteca | Módulo de consulta e testes já presentes na main; sem reaplicação. |
| #137, #139, #140, #141, #142, #143 e #144 | Cartões universais, módulos e transferências Foundry | Os módulos-base e testes correspondentes já estão presentes na main; os patches antigos não foram reaplicados sobre a arquitetura atual. |

### Pontos que ainda exigem decisão funcional

1. **Canvas — redimensionamento de grupos:** a branch possui cálculo geométrico de redimensionamento, mas não foi integrado um fluxo completo de handles, gesto, persistência e cancelamento. Não copiar o renderer antigo é intencional.
2. **Canvas — superfície/insets de grupos:** as alterações adicionais de #211 não foram portadas, pois precisam de critério visual e validação em cenas reais.
3. **PR #301 e #302:** precisam ser revisadas em conjunto, respeitando a dependência de base. A main e os manifests permanecem intocados até aprovação.
4. **Foundry real:** nenhum resultado de CI substitui a homologação em mundo Foundry VTT 14.360 com permissões distintas, Actors existentes, dados legados e interações de Canvas/Biblioteca.


## 21. Inventário atualizado das PRs abertas — 2026-12-16

A consulta à listagem recente do repositório encontrou **22 PRs abertas**. Isso não significa que existam 22 atualizações independentes: várias são etapas antigas, dependências encadeadas ou propostas já representadas na linha atual.

| PR | Estado observado | Classificação para a atualização atual | Decisão técnica |
|---|---|---|---|
| #302 | Aberta, draft | Consolidação arquitetural atual | Linha principal de trabalho; depende da #301. |
| #301 | Aberta, draft | Modernização atual dos menus | Base da #302; revisar e homologar antes da integração. |
| #215 | Aberta, draft | Cache e registro de módulos da Biblioteca | Correções integradas seletivamente à #302; não mesclar o patch antigo em separado. |
| #214 | Aberta, draft | Navegação da Biblioteca | Controller e testes integrados seletivamente à #302. |
| #213 | Aberta, draft | Separação de providers | Reextraída sobre o código atual na #302; preservar re-exports compatíveis. |
| #212 | Aberta, draft | Testes de lifecycle da Biblioteca | Cobertura incorporada seletivamente à #302; confirmar os testes no HEAD atual. |
| #211 | Aberta, draft | Canvas, persistência e geometria sobre base antiga | Não mesclar integralmente; depende de #210 e contém alterações sobre uma geração anterior da ficha. |
| #209 | Aberta, draft | Reconstrução antiga da ficha/propriedades | Fonte histórica de ideias e correções seletivas; não mesclar integralmente. A API pública de propriedades atual é somente leitura. |
| #193 | Aberta, draft | Remoção de menus e Inspector | Não integrar: conflita com a direção da #301, que moderniza e preserva os editores. |
| #190 | Aberta, não draft | Renderer e interação de grupos antigos | Não integrar como patch; comparar somente correções isoladas ainda ausentes. |
| #187 | Aberta, draft | Remoção dos menus embutidos | Não integrar: conflita com a arquitetura de painéis modernizada na #301. |
| #185 | Aberta, não draft | Renderer antigo de grupos | Não integrar como patch integral; a arquitetura atual tem ownership e geometria posteriores. |
| #156 | Aberta, não draft | Chat e motor de expressões | Fundamentos correspondentes já estão na linha principal; sem reaplicação. |
| #155 | Aberta, não draft | Refinamentos de Explorer e transferência | Não reaplicar sem diferença funcional demonstrada; a implementação atual já contém os refinamentos-base. |
| #144 | Aberta, draft | Integração tipada de Actors/Items | Base correspondente já presente; sem reaplicação do patch antigo. |
| #143 | Aberta, draft | Importação de Scenes | Etapa antiga da cadeia de transferências; revisar apenas se houver lacuna funcional comprovada. |
| #142 | Aberta, draft | Cartões universais e transferências | Fundamentos correspondentes já presentes; sem reaplicação. |
| #141 | Aberta, draft | Cards extensíveis e schema de Biblioteca | Fundamentos correspondentes já presentes; sem reaplicação. |
| #140 | Aberta, draft | Providers modulares e drag-and-drop | Fundamentos correspondentes já presentes; sem reaplicação. |
| #139 | Aberta, draft | Cards tipados e transferências | Fundamentos correspondentes já presentes; sem reaplicação. |
| #137 | Aberta, draft | Fundação de cards modulares | Fundamentos correspondentes já presentes; sem reaplicação. |
| #124 | Aberta, draft | Busca estruturada da Biblioteca | Busca estruturada já representada na linha principal; sem reaplicação. |

**Higiene das PRs:** nenhuma das 20 PRs antigas deve ser mesclada automaticamente. Elas continuam abertas no GitHub e podem gerar confusão sobre a fonte de verdade. Não foram fechadas nesta auditoria; o encerramento como supersedidas deve ser uma ação deliberada após confirmar que #301/#302 preservam os contratos necessários.

### 21.1. Relação entre as duas PRs atuais

- A comparação main → branch da #302 encontrou 338 commits à frente, zero atrás e 88 arquivos alterados.
- A #302 está empilhada sobre feat/editor-menus-modernization-phase-1, a base da #301; não deve ser tratada como uma PR independente contra main.
- A dimensão do histórico reforça a necessidade de revisar o diff consolidado por domínio e não aprovar somente com base no estado verde do CI.

### 21.2. Integridade da versão estável

Os blobs de manifest.json e system.json na branch da #302 são idênticos aos de main. A versão permanece 1.0.0.253, compatibilidade declarada Foundry 14 / 14.360. Nenhuma alteração de release foi introduzida por esta etapa.

## 22. Achados adicionais da revisão de implementação

### 22.1. Sincronização imediata do Inspector — pendência P0

A revisão direta de scripts/sheets/actor-sheet-listeners.js encontrou o fluxo de data-config-current-value e data-config-max-value ainda usando um setTimeout de 180 ms no evento input. A gravação e a chamada de _refreshBoundComponentsSafely() só ocorrem depois do evento change, que é disparado pelo timer ou pelo comportamento nativo do campo.

Isso não atende integralmente ao requisito do projeto de atualização visual imediata, independente da persistência. A descrição da PR #211 afirma que o debounce de 180 ms foi removido, mas a implementação consultada na branch fix/canvas-group-integrity-185-compat ainda contém o mesmo timer. A branch atual da #302 também o contém.

**Decisão:** não remover o timer por substituição mecânica. A correção precisa separar:
1. atualização visual otimista e imediata;
2. captura única de histórico por sessão de edição;
3. persistência serializada por Actor;
4. confirmação/rollback visual em caso de falha;
5. flush seguro de alterações pendentes durante blur, rerender e fechamento.

O cleanup atual limpa os timers pendentes. É necessário acrescentar teste para provar que uma edição ainda pendente não é perdida quando a ficha é fechada ou o Inspector é substituído.

### 22.2. Runtime de propriedades — duplicidade de instâncias a justificar

O bootstrap cria o runtime usado por game.nexus.properties e pelo LogicRuntime. A ficha também cria uma instância própria de createNexusActorPropertyRuntime(), usada pelo picker, pelos cálculos de perícias e pelo escritor interno. As duas instâncias compartilham a mesma implementação e contratos, mas não o mesmo cache/objeto runtime.

O picker já usa actorPropertyRuntime.createReadModel(); portanto, o modelo de leitura está integrado ao seletor. O ponto pendente não é ausência de integração, mas a existência de dois runtimes Actor-scoped. Antes de unificá-los, deve-se verificar ownership, invalidação, ciclo de vida e se a separação é necessária para manter a escrita privada da ficha. Não foi demonstrada divergência de valores; trata-se de risco arquitetural/performance a validar, não de defeito confirmado.

### 22.3. Lifecycle e validação visual

- A ficha invalida gerações de renderização antes do cleanup e remove listeners globais identificados; os testes de lifecycle cobrem limpeza idempotente.
- A Biblioteca compartilha a Promise de fechamento e descarta Explorer, controladores e timers de busca.
- Os contratos de UI verificam tamanhos, ordem de CSS, responsividade declarada, foco e estruturas de template por asserções estáticas.
- Essas verificações não são screenshots nem interação real no Foundry. O funcionamento visual de foco, empilhamento, overflow, drag-and-drop e redimensionamento permanece sem homologação no cliente Foundry VTT 14.360.

### 22.4. Gate da etapa seguinte

A próxima alteração de código deve começar pelo contrato de edição imediata do Inspector, com testes de concorrência, histórico, falha de persistência e teardown. Em paralelo, a homologação visual deve usar mundo descartável no Foundry 14.360 e pelo menos dois perfis de permissão (GM e jogador). Não liberar nem mesclar a cadeia antes desses gates.


## 23. Correção do fluxo de edição de recursos no Inspector — 2026-12-16

A pendência de sincronização imediata foi corrigida na branch desta PR.

### Implementação

- Extraído `createActorSheetResourceValueEditor()` para `scripts/sheets/actor-sheet-resource-value-editor.js`, isolando agendamento, coalescência, flush e recuperação.
- A prévia visual é aplicada sincronicamente no evento `input`, sem aguardar o timer nem a gravação do Actor.
- O atraso de 180 ms permanece exclusivamente como coalescência de persistência; não controla a resposta visual.
- `change` e `focusout` descarregam a edição imediatamente.
- O cleanup da ficha descarrega todas as edições pendentes em vez de simplesmente cancelar timers.
- A gravação continua serializada pela fila compartilhada do Actor.
- A edição pendente captura o ID do componente e o caminho no momento da entrada; a persistência relê o layout e valida se o caminho ainda pertence ao componente.
- Falha de persistência restaura a visualização canônica, mas uma falha antiga não sobrescreve a prévia de uma edição mais recente.
- O contexto dos componentes recebe valores de prévia temporários para recalcular valores, máximos e percentuais sem mutar antecipadamente os dados persistidos do Actor.
- Foi removida a chamada a `_captureHistory()` nesse fluxo: o histórico existente da ficha guarda snapshots de layouts, não valores de `Actor.system`; capturar um layout inalterado não cria histórico válido para uma edição de recurso.

### Cobertura adicionada

- Prévia síncrona e persistência apenas do valor mais recente após coalescência.
- Flush imediato por perda de foco e flush de teardown.
- Proteção para que uma falha de uma gravação anterior não reverta uma prévia mais recente.
- Contratos do pacote atualizados para verificar a nova separação entre prévia e persistência.

### Estado da validação

A execução inicial identificou expectativas estáticas antigas em `tests/validate-package.mjs`; elas foram atualizadas para o novo contrato. A validação automatizada precisa concluir novamente no HEAD atual antes da integração. A homologação funcional/visual no Foundry VTT 14.360 continua necessária e não é substituída por CI.


## 24. Integração na main e preparação da versão 1.0.0.254 — 2026-12-16

- PR #301 integrada à `main` pelo merge commit `c636a9869964f0fe272b8c5582cd348285fd185f`.
- PR #302 retargeted para `main`, sincronizada com o merge de #301 e integrada pelo merge commit `a82c1a0d90bb91756c18a566dd07fe9a98202672`.
- A correção do Inspector foi incorporada à #302 antes da integração: prévia síncrona, persistência serializada, flush em blur/change/teardown e recuperação de falha.
- HEAD de preparação da versão: `d0fb57dd6b061bb53b8b23306e22cff4f6a28acb`.
- `system.json`, `manifest.json`, README e CHANGELOG foram atualizados para `1.0.0.254`, com URL de pacote correspondente.
- A primeira execução de publicação identificou uma falha documental: `tests/docs-consistency.mjs` exigia que ROADMAP, PROJECT_OVERVIEW e RELEASE_STABILITY_POLICY também mencionassem a versão atual. Os três documentos foram sincronizados antes de repetir o workflow.
- Validação de código imediatamente anterior à atualização documental: 121/121 arquivos de sintaxe, 127/127 arquivos de teste e construção do pacote aprovados. A validação completa da versão 1.0.0.254 deve ser confirmada pelo novo workflow de publicação.
- A homologação manual no Foundry VTT 14.360 não foi executada nesta sessão; não deve ser registrada como concluída.


## 25. Publicação estável confirmada — 2026-12-16

- Workflow **Validate NEXUS**: sucesso no commit `18052b1708cdc431a8476ba07dd764e06c307bf6`.
- Workflow **Validate and Release**: sucesso no mesmo commit; validação documental, regressões, construção do pacote e publicação concluídas.
- Release `v1.0.0.254`: publicada em https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.254.
- Asset `nexus.zip`: estado `uploaded`, tamanho verificado de 706.636 bytes.
- `manifest.json` e `system.json`: versão `1.0.0.254` e URL de download correspondente à release.
- Validação: 121/121 arquivos de sintaxe e 127/127 arquivos de teste aprovados; pacote Foundry construído e validado.
- PR #301 e PR #302: integradas e fechadas como merged.
- A homologação manual visual e funcional no Foundry VTT 14.360 continua pendente. A release não deve ser interpretada como confirmação de testes manuais que não foram executados nesta sessão.
