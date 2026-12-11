## Renderizadores da Biblioteca — revisão 1.0.0.154

A camada de pré-visualização compartilha moldura, ciclo de vida e estados, mas mantém estratégias por tipo. O palco DOM escalonado de temas possui classe própria para não herdar contratos CSS legados; imagens, ícones, fontes e recursos tipados não devem ser forçados a utilizar esse palco. A família tipográfica é resolvida por um helper compartilhado entre Grid e Inspector. O Design System global exclui as árvores de espécimes de fonte e de miniaturas de tema para preservar a tipografia declarada pelo próprio recurso. O diagnóstico de fontes distingue definição registrada, fonte carregada pelo Foundry, face CSS carregada e família genérica; não afirma qual fonte foi selecionada por glifo quando a API do navegador não expõe esse dado.

## Atualização 1.0.0.125 — bootstrap por serviços

O bootstrap agora constrói serviços centrais por factories registradas em `game.nexus.services` e resolve dependências síncronas em ordem durante `init`. Design, Design Library, Design Studio, Resource Lifecycle, Document Bridge, Library Registry/Transfer/Backup/Application, Media Format/Capabilities/Pipeline/Storage e Logic Registry/Runtime/Foundry Integration usam contratos explícitos. A fachada `game.nexus.*` continua disponível para compatibilidade. Fábricas assíncronas continuam usando `resolve()` fora do caminho síncrono de `init`.

Esta etapa migra a criação de serviços, não extrai ainda a ficha, os listeners, CSS ou templates. Consulte `docs/ARCHITECTURE_REVIEW_2026-11-26.md` para o plano por domínio.

## Atualização arquitetural — revisão 1.0.0.124

A revisão de ponta a ponta de 2026-11-26 está documentada em [ARCHITECTURE_REVIEW_2026-11-26.md](ARCHITECTURE_REVIEW_2026-11-26.md). A base 1.0.0.123 já possui módulos especializados, mas ainda concentra responsabilidades na ficha, listeners, CSS e validador de pacote. A nova camada `scripts/core/service-registry.js` publica serviços compartilhados em `game.nexus.services`, com dependências explícitas, resolução lazy, detecção de ciclos, diagnóstico e disposal. A primeira migração removeu a dependência dos schemas de Lógica em módulos de engine/Foundry ao centralizar contratos em `logic-events.js`.

O registro de serviços é uma fundação incremental, não uma declaração de que todo o bootstrap já usa DI. A sequência aprovada é modularizar o bootstrap, extrair serviços puros da ficha, normalizar lifecycle de listeners, separar Explorer/Inspector, consolidar CSS por domínio e dividir validadores. Manter dados, IDs, schemas e comportamento compatíveis; não remover legado sem mapear consumidores e migração.

## Atualização arquitetural — Biblioteca 1.0.0.122

- library-search-query.js define um parser puro de consultas com termos AND, frases, qualificadores e exclusões.
- foundry-document-bridge.js indexa metadados leves de documentos do mundo e de compêndios, pede campos adicionais por getIndex({ fields }) e mantém a resolução completa sob demanda.
- O payload de arraste de documentos usa o contrato nativo { type, uuid }; o NEXUS não substitui handlers de diretório, Canvas ou ActorSheetV2.
- O Canvas aceita arraste de componentes pessoais salvos; coordenadas de tela são convertidas para o espaço lógico e submetidas ao snap/limites da grade.
- A janela ApplicationV2 da ficha é fixa em 800 × 836 px. Dimensões do Canvas continuam persistidas no layout e independentes da janela.
- A busca/indexação não equivale a um adaptador de conteúdo externo. Fontes web, conversão de schemas e destinos especializados exigem adaptadores explícitos, prévia e confirmação.
- Nenhuma mecânica de personagem é inferida pelo importador: o mapeamento depende dos schemas oficiais do NEXUS RPG.
# NEXUS — Arquitetura técnica e plano de estabilização

## Estado deste documento

Referência atual: branch `main`, versão `1.0.0.99`, Foundry VTT 14 build 360. O estado funcional e as limitações vigentes estão registrados em `PROJECT_OVERVIEW.md` e `ROADMAP.md`.

Este documento reúne contratos arquiteturais e registros históricos de extrações incrementais. Seções que mencionam versões 1.0.0.1, 1.0.0.2 ou 1.0.0.70 descrevem o contexto da época; não devem ser interpretadas como a árvore atual nem como a sequência de trabalho vigente. Para o estado presente, consulte `PROJECT_OVERVIEW.md` e `ROADMAP.md`.

A arquitetura deve ser evoluída por mudanças pequenas, preservando contratos e dados persistidos. A existência de um serviço no repositório não significa que a interface ou todos os adaptadores estejam concluídos.

## Princípios que não podem regredir

1. Dados do personagem e configuração/aparência da ficha têm ownership separado.
2. Preparação de contexto deve ser predominantemente leitura; migrações persistentes devem ser explícitas, idempotentes e controladas.
3. Alterações visuais não podem alterar regras ou valores do personagem.
4. IDs internos permanecem estáveis e independentes dos rótulos exibidos.
5. A extração de módulos deve preservar os contratos e o comportamento existentes.
6. Usar APIs públicas compatíveis com Foundry VTT V14.
7. Não declarar teste real no Foundry sem executá-lo em uma instalação real.

## Responsabilidades-alvo

| Área | Responsabilidade | Não deve assumir |
|---|---|---|
| Inicialização | Registrar sistema, documentos e fichas | Persistência de layouts |
| Sheet coordinator | Ciclo de vida da ficha e coordenação da interface | Implementar todos os serviços |
| Persistence | Ler/gravar dados de layout e configuração | Definir apresentação visual |
| Migration | Detectar e converter estruturas legadas | Rodar gravações dentro de preparação de contexto |
| Component registry | Definições e metadados dos componentes | Guardar estado específico de cada personagem |
| Component renderer | Transformar instâncias em contexto/renderização | Decidir regras de jogo |
| Editor/Canvas | Seleção, gestos, posicionamento e ferramentas | Persistir diretamente o mapa completo |
| Groups | Relações estruturais e operações de grupo | Ser apenas decoração CSS |
| Library | Definições reutilizáveis e importação/exportação | Alterar instâncias sem confirmação |
| Design system | Tokens, temas e estilos; precedência sistema/campanha/usuário | Alterar dados ou mecânicas |
| Media | Resolver e apresentar mídia | Executar conteúdo não confiável |

### Design System e propriedade da aparência

A aparência global mantém ownership separado dos documentos de jogo. O padrão NEXUS é a restauração do sistema; o perfil da campanha usa configuração Foundry `world`; o perfil pessoal usa `user`; e a preferência `world/system/personal` define a origem efetiva. O `design-profile.js` valida paleta, tipografia, densidade, espaçamento, geometria e acessibilidade. O Estúdio ApplicationV2 edita rascunhos com prévia local, diagnóstico de contraste, importação/exportação versionada e salvamento explícito por escopo. O cliente aplica tokens localmente; uma política mundial pode forçar o perfil da campanha sem apagar preferências pessoais. Integrações nativas são limitadas a superfícies identificadas, sem estilos indiscriminados em módulos externos.

Perfis reutilizáveis ficam na coleção `themes` do armazenamento canônico da Universal Library, por meio de `scripts/core/design-library.js`. O serviço mantém operações de criação, leitura, atualização, duplicação, renomeação, remoção, aplicação e intercâmbio de perfis completos. A Biblioteca pessoal e o perfil ativo da campanha têm responsabilidades distintas: aplicar um perfil copia seus dados validados para as configurações Foundry já existentes, sem compartilhar a coleção pessoal nem introduzir um segundo armazenamento de aparência mundial.

## Sequência segura de refatoração

### Etapa 0 — Linha de base atual
- Usar a main 1.0.0.99 como referência de código, sem confundi-la com o último checkpoint funcional confirmado no Foundry.
- Validar manifesto, imports relativos, sintaxe, templates, testes de regressão e pacote antes de cada alteração.
- Registrar limitações e cenários ainda não testados; consultar RELEASE_STABILITY_POLICY.md.

### Etapa 1 — Persistência e migrações
- Mapear todos os leitores e escritores de layouts, aliases e flags.
- Definir invariantes e ownership de cada campo.
- Separar normalização em memória de migração persistente.
- Garantir idempotência e comportamento de falha seguro.
- Investigar concorrência com testes reproduzíveis antes de introduzir fila, lock ou merge.

### Etapa 2 — Testes de regressão
- Testar valores zero, strings vazias, checkbox, select, tabelas, campos locais e propriedades vinculadas.
- Testar criar, renomear, alternar e excluir layouts.
- Testar migração de formatos antigos e repetição da migração.
- Testar duas alterações concorrentes e comprovar que nenhuma atualização é perdida.

### Etapa 3 — Extração incremental
- Extrair primeiro funções puras e registries sem dependência de DOM.
- Em seguida separar persistência e migrações com contratos explícitos.
- Depois separar renderer, biblioteca e ferramentas do Canvas.
- Manter a classe da ficha como coordenadora até que cada módulo esteja validado.
- Atualizar imports e executar a suíte após cada extração.

### Etapa 4 — CSS e templates
- Organizar CSS por domínio (base, ficha, Canvas/editor, biblioteca, painéis, temas).
- Preservar a ordem da cascata durante a primeira reorganização.
- Remover regras duplicadas somente após comparação visual e testes de regressão.
- Extrair Handlebars para partials por região funcional, mantendo a estrutura e os seletores esperados.

### Etapa 5 — Validação de release
- Instalação limpa e atualização sobre 1.0.0.1.
- Verificação de preservação dos Actors e layouts existentes.
- Teste de abrir/fechar/reabrir fichas, múltiplas fichas e múltiplas janelas.
- Teste real no Foundry VTT V14.
- Gerar ZIP, validar sua raiz e confirmar o manifesto de distribuição.

## Implementação registrada na 1.0.0.2

- A migração de flags/aliases foi extraída para `scripts/core/migration-manager.js`; `_prepareContext()` permanece sem gravações persistentes.
- A primeira renderização é refeita quando a migração altera dados, evitando exibir valores antigos até a próxima abertura.
- A lógica de merge de snapshots está isolada em `scripts/core/layout-merge.js`. A ficha serializa gravações por Actor no cliente e combina alterações concorrentes por propriedade e por ID de componente/grupo/vínculo.
- O merge de três vias reduz a perda de alterações simultâneas no mesmo cliente. Não é um bloqueio transacional entre clientes/usuários diferentes; esse cenário ainda exige teste funcional no Foundry e pode exigir controle de versão no servidor.
- Os testes automatizados cobrem a preservação de edições em componentes distintos e propriedades diferentes, além da idempotência da migração. Ainda não substituem testes de concorrência com duas janelas/usuários no Foundry real.

## Critério de conclusão

Uma etapa só está concluída quando os testes automatizados adequados passam e, para mudanças que afetem interface, ciclo de vida, permissões, persistência ou APIs do Foundry, os fluxos correspondentes também foram testados no Foundry VTT 14 build 360. Se um teste real ainda não foi executado, a limitação deve permanecer explícita e a release não deve ser descrita como integralmente validada.

## Revisão incremental da base 1.0.0.70

Esta seção registra mudanças reais feitas na branch de auditoria, sem declarar a versão publicada como estável.

### Ciclo de vida de eventos

- `scripts/core/listener-scope.js` fornece `createListenerScope()`, um escopo de listeners controlado por `AbortController`.
- `scripts/sheets/canvas-interactions.js` registra os eventos da ativação atual por esse escopo e o encerra por meio do cleanup da ficha.
- O encerramento remove listeners locais e globais registrados pelo controlador e impede que uma ativação anterior continue reagindo após a substituição da interface.
- O escopo é testado com `EventTarget`: o listener responde antes do cancelamento e deixa de responder depois dele.

### Autocomplete e seletor de propriedades

- `scripts/sheets/actor-property-picker-listeners.js` controla o portal de autocomplete, posicionamento, filtragem por contexto e inserção de caminhos/fórmulas.
- O catálogo de propriedades e o renderer são dependências injetadas; o controlador não define o schema nem a semântica de avaliação.
- O módulo mantém os eventos namespaced pelo identificador da ficha, permitindo que o ciclo de vida existente encerre seus listeners sem introduzir um segundo mecanismo de registro.
- A ficha principal de listeners apenas instancia o controlador e fornece suas dependências.

### Renderização de mídia e previews

- `scripts/sheets/actor-sheet-media.js` concentra a classificação de fontes de mídia e os helpers reutilizáveis de preview de recursos.
- A resolução de imagem do token, que depende do Actor e do resolvedor de propriedades, permanece na fachada da ficha; a classificação de formatos e a construção/atualização do preview são responsabilidades separadas.
- Os testes cobrem URLs HTTP(S) assinadas sem extensão, caminhos locais por extensão, expressões não resolvidas e esquemas executáveis.

### Persistência de propriedades do Actor

- `scripts/core/actor-property-writes.js` concentra a fila serializada por Actor e a persistência de expressões de propriedades.
- O listener da ficha e os métodos da classe usam o mesmo serviço, evitando que a fila dependa do módulo visual.
- A fila continua sendo local ao cliente. Ela não equivale a uma transação ou lock compartilhado entre usuários diferentes.

### Contratos de dependência

- `activateCanvasInteractions` recebe somente `COMPONENTS`, `clone` e `clamp`, as dependências utilizadas pelo controlador.
- `activateActorSheetListeners` deixou de receber dependências não utilizadas.
- Essas reduções diminuem acoplamento e tornam explícito o contrato de cada módulo.

### Limitações ainda abertas

- A suíte automatizada não substitui o teste no Foundry VTT 14.
- A fila por Actor ainda precisa de validação com múltiplas janelas e usuários.
- O CSS requer consolidação por domínio, mas alterações de cascata e tema devem ser acompanhadas de comparação visual.
- A extração de partes do listener da ficha e da classe principal deve ocorrer por domínio, após mapear as variáveis compartilhadas e os pontos de persistência.

### Editor de valores de propriedades

- `scripts/sheets/actor-property-value-listeners.js` contém o ciclo de entrada e salvamento dos campos `data-property-value`.
- `activateActorSheetListeners` delega esse domínio ao módulo especializado, mantendo os demais eventos do Inspector no controlador geral.
- O módulo recebe a ficha, o namespace do Inspector, a verificação de propriedade do controle e as dependências de domínio; não mantém estado global próprio.
- A serialização de gravações e a persistência de expressões continuam centralizadas em `scripts/core/actor-property-writes.js`.
- A extração preserva o comportamento de fórmulas, literais entre aspas, valores numéricos vazios, aliases, caminhos virtuais, imagens e propriedades somente de leitura.
- As verificações de regressão foram redirecionadas para o módulo especializado e a validação automatizada do pacote passou.



### Regras reutilizáveis de identificadores de aliases

- `scripts/core/actor-aliases.js` concentra a normalização de rótulos, validação de caminhos e geração de identificadores únicos.
- A geração considera identificadores atuais e históricos (`legacyKeys`) tanto de aliases personalizados quanto de propriedades nativas, evitando reutilizar caminhos que ainda podem ser referenciados por layouts antigos.
- Criação, cópia e renomeação usam a mesma regra de colisão; o identificador interno (`id`) permanece independente do caminho editável.
- Os testes cobrem acentos, entradas vazias, prefixos de caminho, segmentos perigosos, colisões com chaves históricas e exclusão do próprio registro durante a renomeação.

### Migração de identificadores de aliases

- `scripts/core/actor-aliases.js` concentra também a movimentação de dados personalizados e a atualização de referências de componentes quando uma chave muda.
- `moveActorAliasCustomData()` move o payload entre caminhos sem sobrescrever um destino já existente; a função altera apenas o objeto recebido, por isso os chamadores passam um clone e mantêm a persistência sob responsabilidade da ficha.
- `replaceActorAliasLayoutReferences()` atualiza `dataPath`, `currentPath`, `maxPath` e `customBinding` em todos os layouts, reconhecendo raízes legadas singulares `attribute.` e `resource.`.
- Os fluxos de renomeação e restauração de aliases/propriedades nativas reutilizam os mesmos helpers, em vez de manter cópias da lógica de movimentação e substituição de caminhos.
- Testes comportamentais verificam movimentação de payload, proteção contra sobrescrita, migração de referências canônicas e legadas.


### Operações de aliases — integridade e persistência

- `moveActorAliasCustomData()` retorna um resultado explícito (`moved`, `missing`, `conflict` ou `invalid`) para que a interface não conclua uma renomeação quando o destino já possui dados ou quando os caminhos se sobrepõem. A função muta somente o objeto recebido após validar origem e destino; os chamadores fornecem um clone antes de persistir.
- A validação do destino ocorre antes de qualquer mutação; conflitos não deixam estruturas parcialmente criadas nem sobrescrevem o payload original.
- `createActorAliasDefaultValue()` concentra os valores iniciais de atributos, recursos e aliases escalares. `createActorAliasCopyDefinition()` prepara a cópia com novo ID, armazenamento personalizado e sem vínculo externo.
- A renomeação e a restauração só gravam layouts quando pelo menos uma referência de componente realmente foi alterada.
- O listener usa o mesmo normalizador de slug do serviço de domínio, eliminando a implementação local duplicada.
- Os testes comportamentais cobrem conflitos, caminhos sobrepostos, ausência de payload, entradas inválidas, preservação do estado em falhas, valores padrão e preparação de cópias.


### Controlador de aliases da ficha

- `scripts/sheets/actor-alias-listeners.js` concentra os eventos de criação, edição, renomeação, cópia, restauração e exclusão, além da restauração de foco/rolagem do editor.
- `activateActorSheetListeners()` delega esse domínio ao controlador especializado; o módulo recebe somente as dependências de leitura, normalização e persistência necessárias.
- A regra de negócio e os helpers puros permanecem em `scripts/core/actor-aliases.js`; o controlador não passa a ser dono do schema de Actor nem do armazenamento.
- A extração reduz o controlador geral de eventos sem alterar a classe da ficha nem introduzir um segundo mecanismo de persistência.


### Normalização e migração de aliases legados

- `normalizeActorAliasDefinition()` foi movida para `scripts/core/actor-aliases.js`, com geração de ID injetada para manter o serviço independente do ambiente Foundry.
- Quando uma chave antiga é normalizada (por exemplo, prefixos de categoria repetidos), a chave original é adicionada a `legacyKeys`. Layouts e fórmulas que ainda usam o caminho anterior continuam resolvendo para a definição canônica.
- `migration-manager.js` reutiliza `moveActorAliasCustomData()` para mover payloads, removendo a lógica de movimentação duplicada.
- Se o destino já contém dados, a migração preserva ambos os caminhos no armazenamento, mantém o destino canônico e informa a quantidade de conflitos no resultado. A ficha registra o aviso no console; nenhum payload é sobrescrito.
- Os testes verificam a normalização de caminhos repetidos, a preservação da chave legada, a idempotência e a não sobrescrita em caso de colisão.


### Serialização das operações do editor de aliases

- Criação, edição, renomeação, cópia, restauração e exclusão de aliases passam por `serializeActorPropertyWrite()`, compartilhando a fila local por Actor com as demais gravações de propriedades.
- A fila impede que operações concorrentes da mesma sessão usem snapshots antigos umas sobre as outras. Ela não é um lock distribuído e não impede conflito entre clientes diferentes.
- `getActorAliasCustomValue()` prioriza o caminho canônico e consulta `legacyKeys` quando o payload ainda não pôde ser movido por conflito. Isso mantém os dados legíveis sem sobrescrever o destino.
- Falhas são reportadas pelo serviço central da fila; o controlador não emite uma segunda notificação para o mesmo erro.


### Controladores de perícias e recursos da ficha

- `actor-sheet-skill-listeners.js` agrupa os eventos de rolagem e proficiência; os cálculos e a persistência continuam nos métodos da classe da ficha.
- `actor-sheet-resource-listeners.js` concentra interação por ponteiro, atualização visual dos medidores e envio do valor final ao atualizador da ficha.
- `actor-sheet-listeners.js` permanece como ponto de composição dos controladores, sem duplicar as regras desses domínios.
- As dependências usadas por cada controlador são recebidas explicitamente, reduzindo referências implícitas ao escopo do módulo.


## Biblioteca unificada — fundação 1.0.0.80

A evolução da Biblioteca deve preservar os dados legados enquanto consolida um contrato comum para coleções reutilizáveis. A fundação inicial fica em `scripts/core/library-store.js` e é independente do DOM e do Foundry.

### Coleções previstas no contrato

- `components`: definições reutilizáveis de componentes.
- `groups`: grupos estruturais com subgrupos e membros.
- `layouts`: layouts completos de ficha.
- `templates`: modelos e presets reutilizáveis.
- `assets`: entradas do catálogo de elementos.
- `media`: referências e metadados de mídia; os arquivos binários não são embutidos automaticamente no JSON.
- `themes`: paletas e temas.
- `styles`: estilos visuais independentes de temas.
- `rules`: conjuntos de regras serializáveis como dados.
- `behaviors`: definições de comportamento reutilizáveis.
- `flows`: fluxos de interação já suportados pelo motor.

### Regras de integridade

- IDs locais e sourceIds são preservados como identidades distintas.
- Importação padrão ignora conflitos sem sobrescrever silenciosamente itens existentes.
- Políticas de duplicar ou substituir são explícitas no serviço de merge e deverão ser apresentadas pela interface de importação.
- Conteúdo importado é tratado como JSON/dado inerte. Strings HTML, CSS ou JavaScript avançadas nunca são executadas pelo importador.
- Limites de tamanho, profundidade, quantidade e tipos JSON são validados antes de aceitar os dados.
- Migração de flags antigas é uma operação explícita em memória; a persistência canônica só deve ocorrer depois da integração e validação do adaptador da Biblioteca.

### Compatibilidade

O backup completo passa a usar `NEXUS-LIBRARY/2`, incluindo modelos, mídia, estilos, regras e comportamentos. O parser continua aceitando backups `NEXUS-LIBRARY/1` e preenche as coleções novas com listas vazias quando não existirem.

### Estado real

Esta etapa estabelece o contrato de dados, merge e compatibilidade de backup. A interface unificada, a migração persistente para um único armazenamento e o gerenciamento visual de todas as coleções ainda são etapas seguintes; não devem ser descritos como concluídos.


## Núcleo de Lógica e mídia — diretrizes aprovadas

A Biblioteca passa a organizar Propriedades, Regras, Comportamentos, Fluxos e Funções/Expressões sob uma única área de trabalho chamada Lógica. A unificação é de navegação, metadados, dependências e ferramentas; cada subtipo mantém schema, editor e executor próprios. Ver docs/LOGIC_WORKSPACE_SPEC.md.

A camada de mídia possui registry independente da UI e do Foundry. Identificação, decodificação e armazenamento são responsabilidades distintas. O registry inicial está em scripts/core/media-format-registry.js; a estratégia e as limitações de upload estão em docs/MEDIA_COMPATIBILITY_SPEC.md. O registry não equivale a decodificadores já incorporados: os adaptadores WASM serão adicionados e validados em etapas próprias.


## Serviços centrais — versão 1.0.0.85

- Lógica: `logic-registry.js`, `logic-library.js` e `logic-runtime.js` separam o envelope de ativos, persistência e execução declarativa. O runtime utiliza o parser de expressões existente e executores explicitamente registrados.
- Biblioteca: schema 2 adiciona coleções `properties` e `functions`; backups são compatíveis com a versão anterior e incluem as novas coleções.
- Mídia: `media-service.js` separa capacidades nativas, pipeline e Workers; `media-storage.js` separa upload Foundry, storage externo e cache local.
- A interface da Lógica, decoders WASM especializados e teste funcional em instalação real Foundry continuam como etapas pendentes. Nenhuma delas deve ser presumida concluída por CI.


## Grupos do Canvas — integridade da hierarquia e estratégia de renderização

A hierarquia lógica dos grupos é definida por `parentGroupId` (relação entre grupos) e `componentIds` (componentes diretamente pertencentes a cada grupo). A normalização persistida, a construção em memória e a validação de reparentamento devem aplicar a mesma regra para IDs repetidos: a primeira definição válida prevalece. Assim, renderização, operações estruturais e persistência não interpretam o mesmo layout de maneiras divergentes.

O renderer estável mantém os componentes como filhos diretos do Canvas e desenha as superfícies de grupo separadamente. Essa decisão é intencional: a tentativa anterior de containers DOM aninhados foi revertida na versão 1.0.0.232 após regressões de cards ausentes/intermitentes. Não reintroduzir reparentagem como correção isolada. Uma nova estratégia de containers só poderá substituir a atual após mapear e testar coordenadas, seleção, gestos, ordenação, listeners, estado dos campos, clipping e persistência em conjunto.

A hierarquia derivada em memória não deve reescrever dados persistidos durante renderização. Reparos de dados legados pertencem à normalização/migração explícita e idempotente. Testes automatizados devem cobrir IDs duplicados, pais inválidos, ciclos, propriedade direta única, subárvores e snapshots sem mutação dos dados de origem.\n\nO protótipo DOM também deve resolver o elemento raiz sem indexar indiscriminadamente objetos DOM: um `HTMLFormElement` expõe o primeiro filho em `[0]`, portanto a detecção de `nodeType` precisa preceder o tratamento de coleções jQuery/array-like. Como os wrappers do protótipo usam `pointer-events: none` para deixar o plano do Canvas transparente, componentes e superfícies filhos devem reativar explicitamente o hit-testing.
