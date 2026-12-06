# Remaster estrutural da ficha — NEXUS

**Início:** 2026-12-05  
**Base:** `main` após a publicação 1.0.0.186  
**Branch de trabalho:** `refactor/sheet-remaster-phase-1-2026-12-05`  
**Escopo:** modernização interna da ficha existente, sem redesenho ou mudança deliberada de comportamento.

## Objetivo

Preservar a ficha NEXUS como produto — identidade, organização, Canvas, painéis, ferramentas, componentes e fluxos — enquanto seu código é progressivamente limpo, reorganizado e atualizado. Corrigir defeitos comprovados e melhorar funções antigas sem introduzir uma segunda implementação ou alterar dados persistidos sem migração explícita.

O remaster não é uma reconstrução visual. Mudanças de interface só serão feitas quando necessárias para corrigir um problema funcional, de acessibilidade ou de compatibilidade já identificado.

## Princípios obrigatórios

- A `main` é a fonte de verdade; cada etapa começa confirmando seu HEAD.
- Trabalhar em branch isolada e integrar por PR após validação.
- Preservar IDs, schemas, flags, caminhos de propriedades, formatos de layout e APIs públicas.
- Reutilizar Service Registry, API pública de propriedades, Biblioteca, Canvas, hierarquia de grupos, Runtime de Lógica e Design System existentes.
- Não criar serviços ou motores paralelos para capacidades já existentes.
- Separar responsabilidades por domínio e manter fachadas de compatibilidade durante migrações.
- Preferir extrações pequenas e funções puras antes de alterar controladores ou a UI.
- Não executar gravações durante preparação/renderização.
- Cada listener, observer, subscription e controlador deve possuir cleanup idempotente.
- Corrigir falhas silenciosas: erros de persistência devem ser registrados e comunicados sem mascarar a falha.
- Não atualizar o manifesto estável manualmente. A sincronização é responsabilidade do workflow oficial após integração, empacotamento e publicação confirmados.

## Linha de base conhecida

A auditoria arquitetural identificou concentração na classe principal da ficha (`scripts/sheets/actor-sheet-v1.0.0.js`, cerca de 4.041 linhas e 260 KB), no arquivo geral de listeners (`scripts/sheets/actor-sheet-listeners.js`, cerca de 1.294 linhas e 95 KB) e em controladores de interação do Canvas. Há módulos especializados para propriedades, renderização, mídia, foco, viewport, interações, grupos e janelas que devem ser tratados como fronteiras existentes, não substituídos automaticamente.

A modernização de propriedades da 1.0.0.186 fornece a fachada `game.nexus.properties`, o Read Model e gravações serializadas. O remaster deve migrar consumidores remanescentes para esses contratos quando a inspeção confirmar que isso é seguro.

## Fases propostas

| Fase | Domínio | Resultado esperado |
|---|---|---|
| 0 | Baseline e contratos | Mapa atualizado de ciclo de vida, dependências, leitores/escritores e testes |
| 1 | Persistência e listeners de propriedades | Erros visíveis, fluxo único de gravação e regressões cobertas |
| 2 | Bootstrap e ciclo de vida da ficha | Inicialização, renderização, atualização e fechamento previsíveis |
| 3 | Renderização e preparação de dados | Renderers especializados, sem efeitos persistentes durante render |
| 4 | Canvas e grupos | Controladores menores, preservando seleção, geometria, hierarquia e layouts |
| 5 | Painéis, ferramentas e janelas | Lifecycle/cleanup consistente e compatibilidade com Workspace |
| 6 | Inspector e ferramentas de edição | Ownership e comandos claros, sem duplicar estado ou persistência |
| 7 | NPC e tipos de Actor | Comportamento compatível entre fichas e dados existentes |
| 8 | CSS e templates | Consolidação localizada, sem redesign global |
| 9 | Compatibilidade e release | Migração/atualização, CI, pacote e validação manual no Foundry V14 |

A ordem pode ser ajustada quando a auditoria encontrar uma dependência real ou um defeito prioritário. Não se deve avançar por mera contagem de arquivos extraídos.

## Primeira correção — fase 1

A inspeção do fluxo revelou que `serializeActorPropertyWrite`, em `scripts/core/actor-property-writes.js`, já registra a falha, apresenta uma notificação e então rejeita a Promise. O `.catch(() => {})` no listener apenas consome essa rejeição para evitar um evento assíncrono não tratado; não era uma falha silenciosa. A primeira versão da PR adicionava um segundo registro e uma segunda notificação. Essa duplicidade foi removida.

Os testes agora verificam o contrato real da fila: erro registrado e notificado exatamente uma vez, rejeição preservada para os chamadores e segurança quando a UI não está disponível. O listener mantém o consumo local da rejeição com comentário explicativo.

Não há mudança deliberada no comportamento de persistência, nos valores, fórmulas, destinos de gravação ou regras de serialização.

## Gates de conclusão de cada etapa

1. Contrato e comportamento anterior documentados.
2. Testes de regressão para o caso alterado.
3. Suíte completa e verificação de sintaxe aprovadas na CI.
4. Build/ZIP validado quando a etapa afetar o pacote.
5. Teste no Foundry VTT 14.360 quando envolver UI, persistência, permissões, janelas ou lifecycle.
6. Documentação atualizada sem declarar validação que não ocorreu.

## Estado atual

- [x] Branch isolada criada a partir da publicação 1.0.0.186.
- [x] Fluxo de falhas da persistência auditado; duplicidade de tratamento removida e contrato coberto por testes.
- [x] Testes de regressão adicionados.
- [x] CI do HEAD `f6759a2`: 96/96 arquivos de teste aprovados e sintaxe JavaScript 101/101 aprovada (workflow 47492512118).
- [x] Build do pacote Foundry e upload do artifact aprovados no workflow 47492585772; não houve publicação de release nem atualização do manifesto.
- [ ] Validação funcional no Foundry VTT 14.360.
- [ ] Integração na `main`.
- [ ] Publicação e sincronização oficial do manifesto.

A versão 1.0.0.186 e o manifesto estável permanecem inalterados até os gates de publicação serem cumpridos.


## Correção inicial do ciclo de vida — ativação do Canvas

A auditoria do fluxo de renderização encontrou duas chamadas para `_activateCanvas` no mesmo ciclo: uma ao final de `activateActorSheetListeners` e outra em `NexusActorSheet._onRender`, depois da atualização de mídia e dos componentes vinculados. A segunda chamada incrementava a geração, cancelava a ativação anterior e reinstalava viewport/interações; a primeira ativação podia ser descartada antes de concluir.

A ativação agora tem um único proprietário: `_onRender`. O módulo de listeners continua responsável pelos listeners da interface e pela montagem dos painéis flutuantes, mas não inicializa o Canvas. Um teste de regressão verifica essa fronteira.

A mudança reduz trabalho duplicado e elimina uma corrida desnecessária de inicialização sem alterar a interface, o layout ou os dados persistidos.

## Auditoria inicial do ciclo de vida — 2026-12-05

A leitura estática da `main` confirmou os seguintes pontos:

- `NexusActorSheet` concentra a coordenação de preparação de contexto, renderização, listeners, Canvas, inscrições de propriedades e janelas.
- `activateActorSheetListeners()` e `_onRender()` chamavam `_activateCanvas()` no mesmo ciclo; a duplicidade foi removida, deixando `_onRender()` como proprietário único da ativação.
- `_onRender()` aguarda `super._onRender()`, migração de dados legados e garantia dos dados de regras antes de instalar listeners e inscrições da interface.
- `_onClose()` invalida gerações de refresh/Canvas e encerra escopos de viewport, interações, mídia, propriedades, Hooks, listeners namespaced, UI flutuante e janelas de painel.
- O renderizador de mídia mantém um `IntersectionObserver` por ficha e o desconecta no fechamento.
- Existe um ciclo de vida separado para documentos Actor em `scripts/core/actor-document-lifecycle.js`; ele administra Hooks de criação/atualização de Actor e Token, não substitui o lifecycle da ApplicationV2 da ficha.

### Risco a investigar antes de alterar

`_onRender()` contém operações assíncronas antes da instalação dos listeners e, no trecho auditado, não verifica uma geração de renderização nem se a aplicação continua conectada após cada `await`. Como `_onClose()` pode ocorrer enquanto essas operações estão pendentes, devemos investigar se uma continuação antiga pode reinstalar inscrições ou controles após o fechamento. Esta é uma hipótese de corrida identificada por inspeção estática, não um bug reproduzido.

Também deve ser verificado se o cleanup de `_nexusInspectorKeyCleanup` é idempotente e se deve ser zerado após execução, seguindo o padrão já usado pelos demais cleanups.

### Próximo passo proposto

Criar testes reproduzíveis para:
1. Fechar a ficha enquanto migração/garantia de dados está pendente.
2. Sobrepor duas renderizações assíncronas e garantir que somente a mais recente instale listeners.
3. Fechar e reabrir a mesma ficha sem duplicar Hooks, inscrições ou listeners.
4. Garantir cleanup idempotente de mídia, Canvas, Inspector e janelas.

A hipótese foi convertida em uma proteção pequena e testável na etapa seguinte. A proteção não cancela nem altera as operações de migração já iniciadas; ela impede apenas que uma continuação obsoleta prossiga para instalar listeners, Hooks, inscrições ou controles.


## Proteção de renderizações assíncronas — fase 2

A API ApplicationV2 do Foundry V14 define `_preClose()` como uma etapa aguardada pelo fechamento e `_onClose()` como uma etapa posterior não aguardada. Por isso, invalidar o ciclo somente em `_onClose()` não oferece a barreira mais antecipada possível.

Foi adicionado `scripts/sheets/sheet-render-lifecycle.js`, um controle pequeno por instância que emite uma geração para cada renderização, invalida gerações anteriores quando uma nova renderização começa e invalida todas as gerações quando o fechamento começa.

A integração em `NexusActorSheet` segue estas regras:

- A geração é criada antes do primeiro `await` de `_onRender()`.
- A continuação verifica se ainda é a renderização atual após `super._onRender()`, `_migrateLegacyActorData()` e `_ensureNexusRulesData()`.
- `_preClose()` invalida a geração antes de aguardar o hook-base do Foundry.
- `_onClose()` invalida novamente como proteção final, mantendo o cleanup existente.
- Uma renderização antiga não pode prosseguir para instalar listeners, Hooks, inscrições de propriedades ou ativar o Canvas depois de perder a propriedade.

A proteção não interrompe uma migração ou atualização de Actor que já tenha começado. Essas operações mantêm o fluxo atual; apenas o restante da continuação obsoleta da interface é descartado.

O arquivo `tests/actor-sheet-render-lifecycle.test.mjs` cobre invalidação durante fechamento, renderizações sobrepostas, reabertura e a integração dos guards nos pontos assíncronos da ficha. A validação de pacote também voltou a verificar que o `.catch()` está ligado ao fluxo de gravação serializada, e não apenas presente em algum ponto do listener.

### Estado desta etapa

- [x] Controle de geração isolado e testável.
- [x] Proteção integrada em `_onRender()`, `_preClose()` e `_onClose()`.
- [x] Testes de regressão adicionados.
- [x] Verificação do contrato do listener reforçada.
- [x] CI do HEAD `34bf097` aprovada: workflows `Validate NEXUS` push (47532224720) e PR (47532229230), com 97/97 arquivos de teste aprovados.
- [x] Verificação de sintaxe JavaScript: 102/102 arquivos aprovados.
- [x] Workflow `Validate and Release` (47532229114): validação, build do ZIP e upload do artifact aprovados; a publicação foi ignorada por se tratar de PR Draft.
- [ ] Teste funcional no Foundry VTT 14.360.

A PR #170 foi integrada à main por autorização explícita, apesar da validação funcional ainda pendente. O teste real de fechamento, reabertura e renderização concorrente no Foundry VTT 14.360 continua obrigatório antes de declarar esta etapa funcionalmente validada ou promover o checkpoint.


## Integração autorizada — PR #170

- PR #170 integrada à `main` pelo commit `0ad8b20ae22a2b4601f484e35d4c6d8d9113bdc1`.
- A integração foi autorizada com os testes automatizados aprovados, embora a validação funcional no Foundry VTT 14.360 ainda esteja pendente.
- O merge não representa aprovação funcional. O roteiro manual de abertura, alternância de modos, fechamento e reabertura continua obrigatório antes de promover o checkpoint.


## Fase 3 — projeções de contexto da ficha

**Atualização:** 2026-12-06  
**Branch:** `refactor/remove-legacy-left-sheet-rail-2026-12-05`

A preparação do contexto em `NexusActorSheet._prepareContext()` continha a montagem das view models de aliases, propriedades nativas, camadas e componentes. As projeções foram extraídas para `scripts/sheets/actor-sheet-context.js`, mantendo a ficha como coordenadora e injetando os resolvedores e definições existentes.

- `buildActorSheetAliasViewModels()` deriva os valores, modo de edição, classificação, valor escalar e percentual dos aliases.
- `buildActorSheetNativePropertyViewModels()` deriva valor atual, limite, tipo de editor, classificação e metadados de rolagem das propriedades nativas.
- `buildActorSheetCanvasViewModels()` deriva a árvore visível de camadas, metadados de grupos e estado efetivo de visibilidade/bloqueio dos componentes a partir da hierarquia canônica já construída.
- A projeção de Canvas preserva grupos recolhidos, imagens de camada, rótulos, ordenação e herança de estado dos grupos ancestrais.
- `buildActorSheetComponentBasePresentation()` normaliza tipografia, estilos, empilhamento e posição dos rótulos.
- `buildActorSheetComponentVisualPresentation()` normaliza propriedades visuais de imagens, tabelas, bordas, opacidade, molduras e prévias.
- A resolução de bindings, fórmulas, ações, proficiências, recursos e permissões continua em `NexusActorSheet._componentContext()`; essas regras não foram deslocadas para a camada de apresentação.
- Os helpers não conhecem Foundry UI, não executam gravações e não mantêm estado. Recebem Actor, definições, hierarquia e funções de leitura/contextualização como dependências.
- A ficha continua responsável por obter definições e dados do Actor, manter `_groupHierarchy` e inserir as projeções em `context.nexus`.
- Não foram alterados IDs, caminhos, flags, schemas, valores persistidos, permissões ou APIs públicas.

O teste `tests/actor-sheet-context.test.mjs` cobre valores escalares e compostos, aliases vinculados, fórmulas, recursos, atributos, modos de edição, árvore de camadas, grupos recolhidos, herança de visibilidade/bloqueio, imagens, ausência de mutação e a cadeia de imports usada pelo Foundry.

### Estado desta entrega

- [x] Extração das projeções de aliases e propriedades nativas.
- [x] Extração das projeções de camadas e contextos de componentes.
- [x] Dependências explícitas, sem novo serviço ou registry.
- [x] Testes unitários dos resultados, hierarquia e ausência de mutação.
- [x] CI completa: 107/107 arquivos JavaScript com sintaxe válida e 105/105 arquivos de teste aprovados.
- [x] Build do ZIP Foundry concluído e arquivo validado com `unzip -t`; artifact `nexus-1.0.0.191` anexado à execução 47591265513.
- [x] Revisar a montagem do contexto dos componentes e extrair somente normalizações visuais puras; bindings, fórmulas, ações e regras de recursos permanecem na ficha.
- [ ] Validação manual da ficha no Foundry VTT 14.360.

Esta é uma fatia ampliada da Fase 3, não a conclusão integral da preparação de dados e renderização. O manifesto estável e a versão publicada permanecem inalterados até o pacote candidato passar pelos gates do projeto.


## Revisão de estabilidade da ficha e dos menus

**Atualização:** 2026-12-06  
**HEAD revisado:** `855e81e28cb37fe123e6cd5dc01a7e6b2eacaee3`

A revisão estática da navegação, do ciclo de vida dos painéis ApplicationV2, da abertura contextual da Biblioteca Universal e das projeções da ficha encontrou um problema de estado visual: ao fechar a janela ativa pelo controle nativo, o botão correspondente podia continuar marcado como ativo. O fechamento agora limpa o estado ativo dos botões da navegação, e o contrato de regressão foi acrescentado.

- [x] Corrigida a sincronização visual ao fechar o painel ativo.
- [x] Verificada a cadeia de imports locais do pacote; nenhum import relativo ausente.
- [x] Sintaxe: 107/107 arquivos JavaScript aprovados.
- [x] Suíte: 105/105 arquivos de teste aprovados.
- [x] Build e integridade do ZIP Foundry aprovados.
- [ ] Teste visual/funcional autenticado no Foundry VTT 14.360.

A revisão de código e a CI estão aprovadas, mas a entrega ainda não é considerada 100% validada enquanto não houver teste real no Foundry, especialmente de abertura/fechamento dos seis painéis, alternância entre modos, seleção do Canvas, foco/teclado, re-renderização com janelas abertas e contexto da Biblioteca Universal. A versão estável e os manifestos continuam inalterados nesta etapa.


## Checkpoint funcional aprovado — 1.0.0.192

- [x] PR #182 integrada à `main` pelo commit `ec275897da8358fd31513dfa0eba3205d5d44af9`.
- [x] Navegação da ficha e menus aprovados pelo responsável do projeto após teste no Foundry VTT 14.360 em 2026-12-06.
- [x] CI da PR aprovada: sintaxe 107/107, suíte 105/105, build e ZIP íntegro.
- [x] O checkpoint funcional do projeto foi promovido para 1.0.0.192.
- [ ] Publicação oficial da 1.0.0.192 e sincronização do manifesto pelo workflow.

A próxima etapa estrutural está na PR #183, focada em consolidar a renderização de grupos do Canvas. Essa etapa não faz parte do checkpoint aprovado e permanece em revisão isolada.

## Fase 4 — consolidação da renderização de grupos do Canvas

**Atualização:** 2026-12-06  
**Branch:** `refactor/canvas-group-controller-boundaries-2026-12-06`

A revisão da fronteira entre o renderer e o controlador de gestos encontrou duas implementações da renderização de grupos: o módulo `canvas-group-rendering.js` e uma segunda implementação local dentro de `canvas-interactions.js`. A duplicidade permitia divergência entre a renderização inicial e as atualizações após gestos, além de manter o cálculo de profundidade repetido no controlador.

A primeira fatia da Fase 4 passa a usar `renderCanvasGroups()` como implementação única para montar superfícies e hierarquia. O controlador de gestos continua responsável pela interação, seleção e atualização incremental dos limites, recebendo do renderer os mapas de grupos, membros e superfícies.

- A renderização preserva superfícies independentes; componentes continuam como filhos diretos do Canvas.
- A normalização de wrappers legados `.nexus-group-container` permanece preservada.
- A hierarquia canônica e o índice `depthById` são reutilizados, evitando uma segunda caminhada pelos ancestrais.
- A projeção de membros é indexada por ID, evitando buscas lineares repetidas por componente.
- Cores de fundo, bordas, raio, cabeçalhos, estados oculto/bloqueado e estilo de grupos aninhados permanecem aplicados.
- O controlador continua mantendo seleção, movimento de grupos e sincronização de limites; nenhuma regra de persistência ou formato de layout foi alterado.
- O renderer devolve a hierarquia e os índices DOM necessários ao controlador, sem criar um segundo estado persistido.

### Estado desta fatia

- [x] Renderer compartilhado conectado ao controlador de gestos.
- [x] Implementação duplicada removida de `canvas-interactions.js`.
- [x] Contratos de desempenho e integração atualizados.
- [x] CI completa no HEAD `c0508cc`: sintaxe 107/107, suíte 105/105 e build/ZIP validados (workflows 47593346247 e 47593346227).
- [ ] Teste funcional no Foundry VTT 14.360, incluindo grupos aninhados, seleção, movimento, redimensionamento, ocultação/bloqueio e gravação do layout.

Esta etapa não conclui a Fase 4. A próxima revisão deve tratar o ciclo de vida de gestos e a sincronização incremental dos limites, sem misturar essa responsabilidade com a montagem visual das superfícies.
