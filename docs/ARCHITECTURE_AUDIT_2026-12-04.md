# Auditoria arquitetural — Fase 0

> **Atualização de 06/12/2026 — estado histórico:** as referências deste documento a menus/painéis embutidos da ficha, Inspetor contextual, janelas internas, barra flutuante de ferramentas e listeners de edição descrevem uma arquitetura anterior. A decisão vigente é remover integralmente essa interface e suas rotas; consulte [LEGACY_SHEET_MENUS_REMOVAL.md](./LEGACY_SHEET_MENUS_REMOVAL.md). Os contratos de dados, persistência, schemas e runtime continuam válidos, salvo quando explicitamente indicado como UI removida.

**Data:** 2026-12-04  
**Repositório:** `yottastrofficial-boop/Nexus`  
**Branch de referência:** `main`  
**Branch desta auditoria:** `refactor/phase-0-architecture-audit-2026-12-04`  
**Escopo:** linha de base para a modernização incremental da ficha e integração dos subsistemas.

## 1. Resultado executivo

A auditoria confirma a direção do plano: o NEXUS já possui serviços e subsistemas especializados suficientes para evitar uma reconstrução geral. O trabalho deve priorizar contratos entre domínios, integração dos consumidores e redução gradual dos pontos de concentração na ficha.

A base consultada já contém Service Registry, schemas e catálogo de propriedades, serialização de gravações por Actor, tipos de componentes, modelos de Biblioteca, hierarquia/composição de grupos, Runtime de Lógica, Design System, infraestrutura de mídia e coordenação de janelas/Workspace.

**Não foi identificada justificativa para criar um segundo registry de serviços, um segundo motor de propriedades, um segundo motor de grupos ou um segundo runtime de Lógica.**

Esta auditoria é estática: leitura do repositório, documentação, imports, contratos e inventário. Não houve execução local da suíte nem teste em uma instância real do Foundry nesta etapa.

## 2. Linha de base confirmada

| Item | Estado observado |
|---|---|
| Branch principal | `main` |
| Versão em `system.json` | `1.0.0.185` |
| Foundry declarado | V14, build 360 |
| HEAD atual consultado | `c62209e15cb2e683c7df7d67e1ae75f05bf9b18e` |
| Commit de integração da 1.0.0.185 | `81dddf85091f11c5d472914054cd8d24b0548c46` |
| CI da integração | Workflow `Validate NEXUS`, conclusão `success` |
| Execução CI observada | `47414463476` |
| Testes automatizados | 87 arquivos `.mjs` em `tests/` |
| Scripts em `scripts/core/` | 65 arquivos |
| Scripts em `scripts/sheets/` | 20 arquivos |
| Documentos em `docs/` | 36 arquivos |

O workflow de validação utiliza Node.js 22 e executa `node tests/run-all.mjs`. Esse runner descobre automaticamente todos os arquivos `.mjs` em `tests/` e também verifica a sintaxe dos arquivos JavaScript em `scripts/` e `assets/`.

A CI aprovada comprova os gates automatizados do commit de integração. Ela não comprova a validação visual/funcional no Foundry. A auditoria de interface da 1.0.0.185 mantém explicitamente essa validação manual como pendente.

## 3. Inventário arquitetural

### 3.1. Inicialização e serviços

**Existente:**
- `scripts/core/service-registry.js`: registro por nome, factories, dependências declaradas, resolução síncrona/assíncrona, detecção de ciclos, diagnóstico de estados e encerramento em ordem reversa.
- `scripts/core/system-diagnostics.js`: diagnóstico público.
- `scripts/nexus-v1.0.0.js`: bootstrap e fachada `game.nexus.*`.

O bootstrap já publica/resolve serviços de Design, Biblioteca, documentos Foundry, mídia e Lógica, entre outros. A fachada pública continua existindo para compatibilidade.

**Limite confirmado:** o próprio histórico arquitetural registra que o Service Registry foi introduzido incrementalmente. A existência do registro não significa que todos os consumidores tenham migrado para injeção de dependências. Parte do bootstrap ainda cria serviços diretamente e publica-os depois.

**Direção:** continuar a migração por domínio, sem substituir a fachada pública e sem transformar o registro em um local para estado de interface.

### 3.2. Propriedades e Actor

**Existente:**
- `property-schema.js`: definições canônicas do sistema.
- `property-registry.js`: registry imutável de leitura, normalização e resolução por ID/caminho.
- `property-catalog.js`: catálogo hierárquico usado pelo seletor da ficha.
- `actor-property-writes.js`: serialização das gravações por Actor.
- `actor-aliases.js`: aliases e compatibilidade.
- `migration-manager.js`: migrações de dados legados.

O registro de propriedades é criado pelo catálogo de seleção; nesta leitura do bootstrap não foi encontrado um serviço público central `game.nexus.properties` que reúna registro, leitura e atualização. Portanto, **não devemos assumir que o domínio de propriedades já está integrado por um único serviço público**. Esse é um candidato prioritário para a Fase 1/2, após mapear consumidores e contratos.

O listener de edição de valores confirma gravações no evento `change` e utiliza a fila serializada por Actor. A atualização visual dos componentes é acionada após a operação. O requisito de atualização imediata deve ser validado com testes de interação e falha de persistência antes de mudar esse fluxo; não se deve introduzir gravação a cada movimento ou tecla sem política específica.

### 3.3. Componentes e Biblioteca

**Existente:**
- `component-types.js`: tipos e dimensões canônicas.
- `library-models.js`: definições, instâncias e overrides.
- `library-store.js`, `library-resource-registry.js`, `library-resource-repository.js`.
- `library-transfer-registry.js`, adaptadores Foundry e serviços de backup.
- Aplicação independente em `scripts/library/library-application.js`.

A Biblioteca possui arquitetura própria e contratos públicos descritos em `LIBRARY_ARCHITECTURE.md`. A ficha deve continuar consumindo ações/adaptadores, não administrar catálogo, preferências ou persistência da Biblioteca.

### 3.4. Canvas e grupos

**Existente:**
- `canvas-geometry.js`: helpers geométricos puros.
- `canvas-interactions.js`: seleção, gestos e operações.
- `canvas-viewport.js`, `canvas-group-rendering.js`.
- `group-hierarchy.js` e `group-composition.js`.

A especificação de grupos confirma os quatro modos `free`, `horizontal`, `vertical` e `grid`, separados dos tipos estruturais `folder`, `container` e `section`. A hierarquia já trata componentes diretos, descendentes e ciclos corrompidos.

A presença de testes específicos para geometria e hierarquia é positiva. A próxima revisão deve mapear as operações persistidas e os caminhos da ficha que ainda coordenam o Canvas diretamente, antes de extrair novos controladores.

### 3.5. Lógica e Flows

**Existente:**
- `logic-events.js`: identificadores de eventos e ações.
- `logic-schemas.js`: validação de payloads.
- `logic-registry.js`: registro de ativos.
- `logic-runtime.js`: execução e simulação.
- `foundry-logic-integration.js`: integração com Hooks/documentos Foundry.
- Editores especializados na Biblioteca.

O bootstrap publica `game.nexus.logic.registry` e `game.nexus.logic.runtime`, além da integração Foundry. O runtime oferece simulação separada da execução. Existem testes para schemas, editores, integração Foundry e criação de Fluxos.

**Direção:** investigar o ciclo de criação/reabertura/execução com um teste de ponta a ponta reproduzível. Não criar outro formato de Flow ou outro runtime.

### 3.6. Design System e mídia

**Existente:**
- Design System, perfis, biblioteca visual e Estúdio de Aparência.
- Registry de formatos, capacidades, pipeline e storage de mídia.
- Cache IndexedDB e adaptadores carregados sob demanda.

As especificações preservam a separação entre dados mecânicos e aparência. Mídia avançada continua condicionada a decoders/adaptadores efetivamente compilados e testados; extensão reconhecida não significa suporte integral.

### 3.7. Ficha e janelas

A classe `NexusActorSheet` possui aproximadamente 266 KB e 4.108 linhas no arquivo consultado. `actor-sheet-listeners.js` possui aproximadamente 95 KB. O controlador `canvas-interactions.js` possui aproximadamente 53 KB. Esses tamanhos indicam concentração e justificam mapear fronteiras, mas não justificam extração automática.

`NexusPanelWindow`, Workspace e coordenadores de janela já existem. O ciclo de vida de janelas e abas recebeu várias correções recentes, portanto qualquer refatoração precisa preservar identidade de aplicações, operações concorrentes e estado por janela.

**Divergência concreta para investigar:** `NexusActorSheet._mountFloatingUI()` cria `.nexus-floating-ui` e o anexa a `document.body`. O contrato visual/arquitetural citado no plano descreve os trilhos ancorados à janela nativa da ficha. Não se deve trocar o portal sem teste de posicionamento, foco, empilhamento, movimentação da ficha e múltiplas fichas abertas.

## 4. Hotspots e riscos prioritários

| Prioridade | Constatação | Tratamento recomendado |
|---|---|---|
| P0 | Consumidores ainda não migrados integralmente para o Service Registry | Mapear grafo real de dependências e migrar um domínio por vez |
| P0 | Não foi encontrado serviço público central de propriedades no bootstrap | Definir contrato público após mapear schemas, catálogo, Actor writes e aliases |
| P0 | Atualização de valores é persistida no evento `change` | Validar latência percebida, rollback e atualização de múltiplos consumidores |
| P0 | Criação e execução de Flows têm vários domínios envolvidos | Criar cenário funcional completo e rastreável |
| P1 | Ficha e listeners continuam concentrando responsabilidades | Extrair somente fronteiras puras/controladores com contrato e testes |
| P1 | Portal flutuante usa `document.body` | Reconciliar implementação e contrato sem regressão de janelas |
| P1 | CSS principal tem aproximadamente 602 KB; folha da Biblioteca, 181 KB; Design System, 108 KB | Auditar cascata por domínio; evitar limpeza global de seletores |
| P1 | Documentação de arquitetura e estado da versão possui referências históricas | Atualizar documentos de estado após consolidar a linha de base |

## 5. Cobertura de testes existente

A suíte cobre vários domínios com arquivos dedicados: Service Registry, grafo de módulos, propriedades, Actor, geometria, hierarquia de grupos, interações/Flows, integração Foundry, Biblioteca, transferências, Design System, mídia, Workspace e camadas de janelas.

O runner também possui validações de pacote e consistência documental. Como todos os testes `.mjs` são descobertos automaticamente, novos testes devem seguir esse formato e permanecer independentes de estado real de campanha.

**Não executado nesta auditoria:** a suíte local, testes de navegador e testes funcionais no Foundry. A execução CI consultada foi aprovada no commit de integração da versão 1.0.0.185.

## 6. Divergências documentais

- `system.json` declara 1.0.0.185 e a `main` contém o commit de sincronização do manifesto da 1.0.0.185.
- O topo de `PROJECT_OVERVIEW.md` ainda descreve 1.0.0.185 como candidata e 1.0.0.184 como versão estável anterior.
- `ROADMAP.md` também mantém a 1.0.0.185 no estado de candidata.
- `ARCHITECTURE.md` contém seções históricas de versões anteriores e orienta consultar os documentos de estado para a implementação atual.

A documentação de estado deve ser sincronizada com a publicação real, mantendo o conteúdo histórico identificado como histórico.

## 7. Decisões para a implementação

1. Preservar a interface atual e a fachada pública `game.nexus.*`.
2. Não criar um segundo Service Registry, Property Registry, Logic Runtime, sistema de grupos ou Biblioteca.
3. Formalizar contratos por domínio e injetar dependências progressivamente.
4. Manter propriedades mecânicas no Actor e configuração/aparência no layout/perfil apropriado.
5. Atualizar a UI de forma responsiva, mas persistir somente em pontos de commit adequados e com serialização.
6. Preservar IDs, caminhos, flags, aliases, schemas e referências persistidas.
7. Manter simulação de Flow sem efeitos reais e revalidar permissões na execução.
8. Fazer refatoração da ficha depois de estabilizar contratos e cobrir regressões.
9. Atualizar documentação de estado no mesmo ciclo das alterações relevantes.
10. Não declarar a release validada sem o gate manual no Foundry VTT 14.360.

## 8. Próxima sequência de trabalho

### Fase 1 — Contratos e inicialização
- Inventariar cada serviço publicado, factory, dependências e consumidores.
- Identificar os consumidores que ainda importam implementações internas.
- Formalizar eventos existentes sem renomear IDs públicos.
- Testar inicialização, resolução sync/async, falhas, ciclos e encerramento.
- Migrar apenas uma fronteira com benefício claro, mantendo as fachadas legadas.

### Fase 2 — Propriedades e Actor
- Definir a API de leitura/descrição de propriedades e a API de gravação.
- Conectar catálogo, aliases, schema e Actor writes sem duplicar ownership.
- Adicionar testes para zero, false, string vazia, negativos, calculadas, caminhos antigos, falhas e concorrência.
- Validar a atualização de todos os componentes que compartilham uma propriedade.

### Fase 3 — Componentes e instâncias
- Auditar IDs e versões de definições da Biblioteca.
- Garantir duplicação com identidade nova e overrides locais preservados.
- Testar atualização explícita de definição sem sobrescrever personalizações.

### Fase 4 — Canvas e grupos
- Mapear geometria canônica, operações e persistência.
- Validar seleção, múltipla seleção, snap, guias, redimensionamento, grupos aninhados e layouts.
- Preservar a semântica de `kind` e `layoutMode`.

### Fase 5 — Lógica e Flows
- Executar ciclo completo de criação, edição, validação, salvar, reabrir, simular e executar.
- Garantir um único modelo de dados/runtime para editores diferentes.

### Fases 6–11
- Integrar Biblioteca, Design System e mídia por adaptadores.
- Refatorar ficha/janelas por domínio.
- Consolidar CSS/templates depois da estabilização dos contratos.
- Validar Foundry V14, migrações, instalação limpa e atualização sobre dados existentes.

## 9. Critério de encerramento da Fase 0

A linha de base arquitetural foi estabelecida por inspeção estática do estado atual de `main`. O próximo passo seguro é concluir o mapa de dependências e contratos da Fase 1 antes de qualquer extração de código da ficha.


## 10. Aditivo de implementação — 5 de dezembro de 2026

Este aditivo atualiza o estado observado na auditoria original, sem reescrever o retrato histórico da branch principal usado como linha de base.

### Propriedades e Actor

A antiga constatação de que não havia uma fachada pública central continua correta para o commit auditado da branch principal, mas deixou de representar a branch de modernização. A branch agora registra `game.nexus.properties` como serviço lazy no Service Registry, composto pelo Actor Property Read Model, resolver contextual e fila serializada existentes.

A fachada oferece leitura, listagem, catálogo, descrição, resolução, gravação, invalidação e assinatura de alterações. O seletor e o Inspector consomem a fachada; a ficha utiliza a assinatura para atualizar componentes e remove o listener no teardown. Os destinos físicos continuam em `Actor.update`, aliases personalizados em `nexus.customData`, fórmulas em `propertyExpressions`; propriedades virtuais sem destino físico e percentuais derivados não aceitam gravação direta.

### Validação automatizada da branch

No HEAD `26f5ec365220af9621ebf83f01b327e1d72a517c`:
- Sintaxe: 101/101 arquivos JavaScript aprovados.
- Suíte: 95/95 arquivos de teste aprovados.
- Contrato de versão e manifesto: aprovado.
- Build do pacote Foundry e verificação do ZIP: aprovados.

Esses resultados cobrem o código e os contratos automatizados. Não substituem a validação visual/funcional em uma sessão real do Foundry VTT 14.360, que permanece pendente antes da promoção para a branch principal e publicação estável.
