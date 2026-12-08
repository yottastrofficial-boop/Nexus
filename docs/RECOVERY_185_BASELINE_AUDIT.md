# Reconstrução seletiva da ficha — auditoria da base 1.0.0.185

**Status:** auditoria estática inicial em andamento; nenhuma alteração de código aplicada.  
**Branch de trabalho:** `recovery/185-selective-sheet-remaster`  
**Base:** tag `v1.0.0.185` — commit `81dddf85091f11c5d472914054cd8d24b0548c46`  
**Ambiente-alvo documentado:** Foundry VTT 14.360  
**Princípio:** recuperar e preservar a experiência da 1.0.0.185; incorporar melhorias posteriores apenas quando resolverem um problema demonstrável sem impor uma nova experiência ou quebrar contratos existentes.

---

## 1. Objetivo e método

Esta reconstrução não é uma reversão indiscriminada da `main`, nem uma reescrita integral da ficha. A 1.0.0.185 será tratada como referência de comportamento, composição visual e compatibilidade. As alterações posteriores serão avaliadas como propostas independentes.

Cada incorporação deverá responder, antes de ser implementada:

1. Qual problema concreto ela resolve?
2. Esse problema existe na base 1.0.0.185?
3. Qual contrato, dado persistido ou fluxo de interface ela toca?
4. A base já possui uma solução equivalente que possa ser reutilizada?
5. A mudança altera comportamento, aparência, formato de dados ou apenas organização interna?
6. Como demonstrar que a alteração não regrediu a ficha, o Canvas, a Biblioteca ou a persistência?

Uma PR não será aceita integralmente apenas por estar mesclada na `main`. A unidade de avaliação será a capacidade específica, seu contrato e sua dependência — não o conjunto inteiro de commits da PR.

## 2. Identificação da base e evidências iniciais

### 2.1 Integridade da referência

- A branch de recuperação existe e aponta exatamente para o commit da tag 1.0.0.185.
- A árvore dessa referência contém **270 caminhos**.
- A comparação entre `v1.0.0.185` e a `main` consultada registra **287 commits**, **129 arquivos alterados**, aproximadamente **12.290 adições** e **3.879 remoções**.
- Portanto, transportar o estado atual da `main` como um bloco seria uma mudança de grande porte e não uma estratégia segura.

### 2.2 Validação histórica

O commit exato da 1.0.0.185 possui execução do workflow de validação concluída com sucesso no GitHub Actions. Isso comprova que a validação automatizada e o empacotamento daquele commit foram aprovados pelo workflow.

A documentação da própria versão, entretanto, registra que a validação visual e funcional em uma instalação real do Foundry VTT 14.360 ainda estava pendente. Assim, a 1.0.0.185 é a referência escolhida pelo projeto e possui CI aprovada, mas não deve ser descrita como integralmente homologada em runtime sem uma nova sessão de teste.

### 2.3 Divergência de metadados a investigar

Na árvore da tag consultada, `system.json` declara a versão **1.0.0.185**, enquanto `manifest.json` declara **1.0.0.184** e aponta para o download da versão 1.0.0.184.

Essa diferença será registrada como questão de distribuição e rastreada com o workflow e a release correspondentes. **Não será corrigida nesta etapa por edição manual**, pois a política do repositório atribui ao workflow oficial a sincronização dos metadados de distribuição. A auditoria da ficha não deve alterar acidentalmente o canal de atualização do sistema.

## 3. Inventário técnico da 1.0.0.185

### 3.1 Ficha e apresentação

A ficha não é um arquivo isolado. A implementação principal está em:

- `scripts/sheets/actor-sheet-v1.0.0.js`
- `scripts/sheets/actor-sheet-rendering.js`
- `scripts/sheets/actor-sheet-listeners.js`
- listeners especializados de propriedades, aliases, recursos e perícias;
- controladores de foco, seleção, painéis e viewport;
- renderizadores de grupos e mídia;
- `templates/actors/actor-sheet.hbs`;
- folhas de estilo da ficha, Design System, painéis e Biblioteca.

A classe principal da ficha possui cerca de **4.108 linhas e 266 KB** na referência consultada. Isso não significa que todo o código deva ser extraído: significa que precisamos identificar fronteiras reais de responsabilidade, dependências e estado antes de qualquer divisão.

O template da ficha possui cerca de **435 linhas e 65 KB**. Sua estrutura contém a navegação lateral esquerda e os painéis associados ao modo de aparência. Essa estrutura faz parte da experiência visual da referência e não deve ser substituída automaticamente pela navegação horizontal ou pelo Workspace introduzidos posteriormente.

A folha principal de estilos é extensa (aproximadamente 602 KB na referência consultada). A dimensão, por si só, não autoriza uma limpeza. A cascata, a ordem das regras, os seletores usados por templates e os estilos injetados por ApplicationV2 precisam ser mapeados antes de remoções.

### 3.2 Serviços e domínios já existentes

A 1.0.0.185 já contém uma arquitetura modular considerável. Entre os módulos existentes estão:

- **Core e inicialização:** service registry, diagnóstico, ciclo de vida de documentos, migração, persistência e gravações serializadas.
- **Propriedades:** schema, catálogo, caminhos, registry, aliases e gravação de propriedades.
- **Canvas:** geometria, viewport, interações, grupos, composição, hierarquia, seleção e ajuste de visualização.
- **Biblioteca:** store, modelos, registry de recursos, busca, organização, importação, compartilhamento, backup, transferência e aplicação.
- **Aparência:** Design System, perfis, temas, tokens, biblioteca de temas e Estúdio.
- **Janelas e workspace:** painel flutuante, camadas, workspace manager, sessão e coordenação de janelas.
- **Lógica e mídia:** schemas, registry, runtime, integração Foundry, formatos, armazenamento e serviços de mídia.

Consequência: não se deve criar uma segunda infraestrutura para resolver algo que a base já oferece. Antes de introduzir qualquer serviço, será verificado se a responsabilidade pertence a um módulo existente, se o contrato pode ser ampliado e se os consumidores atuais podem ser preservados.

### 3.3 Testes existentes

A referência possui uma suíte Node que descobre automaticamente os arquivos `tests/*.mjs`, verifica sintaxe dos scripts e assets e executa os testes em ordem estável. Há cobertura específica para ciclo de vida, persistência, propriedades, aliases, Canvas, grupos, Biblioteca, Design System, janelas, foco e contratos de imports.

O repositório também possui um harness Playwright para uma instalação local do Foundry. O próprio documento do harness deixa claro que ele exige Node 20+, Foundry em execução, mundo descartável e sessão GM. O smoke test atual não cobre integralmente Canvas, Biblioteca, layouts, persistência ou concorrência.

A estratégia será manter essas camadas separadas:
- validação estática e de pacote;
- testes unitários e de contrato;
- testes funcionais automatizados contra Foundry real, quando o ambiente estiver disponível;
- inspeção visual/manual dos fluxos que dependem de julgamento humano.

## 4. Contratos que a reconstrução deve preservar

Nenhuma refatoração poderá alterar implicitamente os seguintes contratos:

### 4.1 Dados do personagem

- IDs de Actor, componentes, grupos, layouts e recursos.
- Chaves e caminhos persistidos em `Actor.system` e flags NEXUS.
- Valores físicos, valores personalizados, aliases e propriedades derivadas/virtuais.
- Fórmulas, expressões, permissões e regras de leitura/gravação.
- Metadados de recursos, mídias e referências internas.

### 4.2 Layouts e Canvas

- Formato persistido dos layouts e identidade dos componentes.
- Coordenadas, dimensões, ordenação e vínculos.
- Hierarquia canônica de grupos: `parentGroupId` e `componentIds`.
- Distinção entre membros diretos e descendentes.
- Seleção visual, alvo de edição, foco, bloqueio, visibilidade e estado de gesto.
- Diferença entre geometria automática e moldura manual.
- Regras de cópia/duplicação e remapeamento de referências internas.

Não será introduzido um segundo modelo de filhos por meio de `childGroupIds` sem uma necessidade comprovada e uma estratégia explícita de compatibilidade.

### 4.3 Biblioteca e aparência

- A Biblioteca Universal permanece uma aplicação independente, com seu próprio ciclo de vida e armazenamento.
- A ficha pode abrir a Biblioteca com contexto de inserção, mas não deve absorver sua janela ou seu estado.
- Definições reutilizáveis e instâncias de componentes permanecem conceitos distintos.
- Aparência global, perfil da campanha, preferência pessoal e aparência local continuam com ownership e precedência definidos.
- Mudanças visuais não podem modificar dados do Actor nem valores mecânicos.

### 4.4 APIs e ciclo de vida

- A fachada pública `game.nexus.*` deve continuar compatível.
- Serviços lazy não devem ser inicializados apenas por inspeção ou renderização que não os utiliza.
- Listeners, Hooks, observers, janelas e continuações assíncronas precisam ter proprietário e teardown explícitos.
- A preparação de contexto deve permanecer predominantemente de leitura; migrações persistentes devem ser explícitas, idempotentes e seguras.
- Não se pode declarar compatibilidade com Foundry V14 apenas porque a sintaxe passa; APIs e ciclo de vida ApplicationV2 precisam ser testados no cliente.

## 5. Avaliação seletiva das evoluções posteriores

Esta seção estabelece a direção inicial. A decisão final de portar cada implementação depende da inspeção do diff e de sua compatibilidade concreta com a 1.0.0.185.

| Origem | Capacidade candidata | Direção inicial | Condição de aceitação |
|---|---|---|---|
| PR #169 | Resolver contextual, definições e Read Model de propriedades; fachada pública; notificações | **Incorporar seletivamente** | Reutilizar schema, registry, aliases e fila de gravação existentes; preservar destinos e validações |
| PR #170 | Geração de renderização, invalidação e teardown | **Incorporar** | Provar que não interrompe migrações/gravações iniciadas e que a ficha não instala listeners obsoletos |
| PR #172 | Renderizador do Inspector e correções de seleção/gestos | **Incorporar por capacidade** | Preservar painéis separados da 185; não adotar automaticamente a janela única com abas |
| PR #173 | Registry de ferramentas e metadados | **Incorporar se reduzir duplicação real** | Preservar a navegação e a ordem visual da 185 |
| PR #174 | Serialização de abertura de painéis | **Incorporar** | Manter instância por ficha, foco opcional, fechamento e reabertura previsíveis |
| PR #182 | Projeções de contexto e normalizações visuais | **Incorporar seletivamente** | Não mover regras, fórmulas, permissões ou persistência para renderizadores |
| PR #186 | Navegação horizontal e Canvas lógico fixo 800×800 | **Não adotar como pacote** | Mudança de experiência e normalização potencialmente incompatível com dimensões antigas |
| PR #188 | Remoção de CSS e helpers antigos | **Adiar** | Só remover depois de mapear todos os seletores e consumidores da interface restaurada |
| PR #189 / #194 / #196 | Workspace e reorganização da navegação | **Não adotar como estrutura-base** | Não substituir o shell, o Canvas e os painéis que definem a referência 185 |
| PR #198 | Fluxo contextual e operações de grupos | **Incorporar seletivamente** | Preservar hierarquia, identidade, seleção e formato persistido |
| PR #202 / #204 | Posicionamento dos trilhos e recuperação de superfícies | **Avaliar em conjunto** | A #204 registra a reversão do portal interno introduzido pela #202; validar clipping, foco e re-renderização no Foundry |
| PR #205 | Geometria compartilhada de grupos e molduras manuais | **Candidata prioritária** | Uma única geometria deve servir a renderização, movimento, redimensionamento, alinhamento e persistência |
| PR #206 | Recuperação integral a partir da 1.0.0.192 | **Não transplantar** | É uma recuperação de outra base e outro estado de ficha; aproveitar somente correções isoladas comprovadamente compatíveis |
| PR #207 | Persistência de molduras, bloqueios herdados e ciclo de vida de ponteiro | **Incorporar seletivamente** | Validar com o modelo e os eventos da 185; impedir movimentos indiretos e gestos residuais |
| PR #208 | Isolamento de interações, rollback, observers e vínculos | **Incorporar seletivamente** | Preservar os contratos da 185 e demonstrar que cancelamento não perde alterações confirmadas |

### 5.1 Mudanças visuais que não serão presumidas

A reconstrução não adotará automaticamente:
- barra horizontal superior;
- Canvas padronizado em 800 × 800;
- modo Canvas-only;
- unificação dos inspetores em uma janela única;
- integração da Biblioteca ao ciclo de vida das janelas da ficha;
- nova organização de ferramentas ou remoção dos painéis históricos.

Essas decisões alteram a experiência, não são meras refatorações internas. Só poderão ser reconsideradas por decisão explícita do projeto, nunca como efeito colateral de portar uma PR.

## 6. Plano de execução — pacotes de trabalho e critérios de saída

As fases abaixo são deliberadamente mais detalhadas que uma lista de correções. Cada pacote precisa produzir evidência verificável e só libera o seguinte depois de cumprir seus critérios.

### Pacote 0 — Baseline reproduzível e inventário de referência

**Objetivo:** estabelecer o que existe, o que funciona segundo evidência disponível e quais lacunas ainda precisam ser reproduzidas.

Atividades:
1. Congelar SHA, árvore, metadados, workflow e artefatos da 1.0.0.185.
2. Catalogar arquivos de entrada, classes, serviços, templates, estilos e testes por domínio.
3. Mapear imports e dependências entre bootstrap, ficha, Canvas, Biblioteca e serviços.
4. Identificar os pontos de entrada de cada interação do usuário e seus destinos.
5. Separar fatos verificados, hipóteses e comportamentos que dependem de execução real.
6. Registrar divergências de versão, manifesto, documentação e contratos.
7. Preparar uma matriz de cenários funcionais para o Foundry VTT 14.360.

Entregáveis:
- inventário técnico da base;
- mapa de dependências e pontos de entrada;
- matriz de funcionalidades e evidências;
- lista de riscos, divergências e lacunas;
- baseline de testes automatizados e pacote.

Critério de saída:
- toda área crítica da ficha possui arquivos responsáveis, contratos conhecidos e testes associados ou lacunas explicitamente registradas;
- nenhuma alteração funcional começa com dependências desconhecidas.

### Pacote 1 — Contratos de domínio e fronteiras de responsabilidade

**Objetivo:** impedir que a modernização misture estado de personagem, estado de edição, apresentação e infraestrutura.

Atividades:
1. Definir ownership de dados do Actor, layout, estado transitório de interface, seleção, foco, aparência e Biblioteca.
2. Mapear cada caminho de leitura e escrita de propriedades.
3. Distinguir propriedades físicas, personalizadas, derivadas, virtuais e somente leitura.
4. Mapear as relações entre seleção visual, alvo do Inspector e foco de janela/campo.
5. Documentar quem cria, mantém e encerra listeners, Hooks, observers e janelas.
6. Identificar APIs públicas e chamadas internas que dependem de métodos privados da ficha.
7. Estabelecer fachadas de compatibilidade antes de mover implementação.

Entregáveis:
- matriz de ownership;
- contratos de leitura/gravação;
- contrato de seleção e Inspector;
- contrato de ciclo de vida;
- mapa de APIs públicas e internas.

Critério de saída:
- nenhuma responsabilidade crítica fica sem proprietário;
- não há dois serviços concorrentes para o mesmo domínio;
- consumidores legados têm caminho de compatibilidade definido.

### Pacote 2 — Ciclo de vida da ficha e consistência assíncrona

**Objetivo:** garantir que renderizações, painéis e listeners não sobrevivam a uma instância ou estado que já deixou de ser atual.

Atividades:
1. Rastrear `_prepareContext`, `_onRender`, `_preClose`, `_onClose` e os awaits executados nesses caminhos.
2. Identificar renderizações sobrepostas e operações que podem terminar fora de ordem.
3. Introduzir controle de geração/cancelamento apenas onde houver risco reproduzível.
4. Definir o momento exato de ativação do Canvas e impedir ativações duplicadas.
5. Serializar abertura de painéis por instância e chave.
6. Tratar fechamento durante abertura, reabertura imediata e duas solicitações simultâneas.
7. Centralizar teardown de listeners, Hooks, observers e inscrições.
8. Garantir que erros sejam registrados e comunicados uma única vez, sem rejeições silenciosas nem notificações duplicadas.

Entregáveis:
- ciclo de vida documentado;
- controlador de geração integrado;
- coordenador de abertura de painéis;
- testes de concorrência, cancelamento, fechamento e reabertura.

Critério de saída:
- uma continuação obsoleta não altera a interface atual;
- uma ficha não mantém recursos após o teardown;
- duas solicitações concorrentes não criam painéis duplicados;
- gravações já iniciadas não são descartadas pelo cancelamento de renderização.

### Pacote 3 — Propriedades, aliases e reatividade

**Objetivo:** oferecer uma leitura coerente para ficha, Canvas, Inspector e integrações sem duplicar a lógica de domínio.

Atividades:
1. Documentar o comportamento atual de schema, catálogo, caminhos, aliases e fila de gravação.
2. Comparar a implementação posterior do resolver e Read Model com os serviços da 185.
3. Definir um único caminho de leitura contextual, mantendo a semântica de cada tipo de propriedade.
4. Definir um único contrato de escrita por destino, sem gravar propriedades virtuais ou somente leitura.
5. Preservar serialização de gravações, validação de tipos, fórmulas, mídia, cores e permissões.
6. Integrar notificações e invalidação sem atualizar consumidores duas vezes.
7. Conectar seletor e Inspector à mesma fonte de leitura.
8. Garantir atualização reativa de componentes vinculados após alterações no Actor.
9. Manter aliases personalizados no destino correto e metadados separados dos valores físicos.
10. Testar valores ausentes, zero, vazios, percentuais, expressões, referências e falhas de gravação.

Entregáveis:
- contrato unificado de propriedades;
- fachada pública compatível;
- testes unitários e de integração;
- matriz de destinos editáveis e não editáveis.

Critério de saída:
- todos os consumidores relevantes leem o mesmo valor contextual;
- cada escrita chega ao destino correto;
- nenhuma fórmula ou propriedade derivada passa a ser persistida indevidamente;
- alterações em propriedades atualizam a interface sem renderizações duplicadas.

### Pacote 4 — Preparação de contexto e renderização modular

**Objetivo:** reduzir a concentração da classe principal sem deslocar regras de domínio para a camada visual.

Atividades:
1. Identificar blocos puros de projeção de aliases, propriedades, camadas e componentes.
2. Separar normalização de apresentação de resolução de bindings e fórmulas.
3. Extrair renderizadores com dependências explícitas e sem estado canônico paralelo.
4. Preservar ordem de preparação, dados esperados pelos templates e seletores usados pelos listeners.
5. Comparar o contexto antes e depois da extração para os mesmos Actors e layouts.
6. Evitar cópia profunda desnecessária e mutações de objetos persistidos durante a renderização.
7. Atualizar contratos de imports e dependências.

Entregáveis:
- módulos de projeção e normalização;
- contratos de contexto;
- testes de equivalência e ausência de mutação.

Critério de saída:
- o contexto renderizado preserva valores, IDs, estrutura e estados da 185;
- módulos visuais não decidem regras, permissões ou persistência;
- a classe da ficha continua coordenando o fluxo sem se tornar um segundo container de serviços.

### Pacote 5 — Seleção, Inspector e ferramentas de edição

**Objetivo:** tornar previsível a relação entre Canvas, árvore, painéis e alvo de edição, preservando a organização visual da referência.

Atividades:
1. Formalizar transições de seleção simples, múltipla, grupo, vazio e seleção por árvore.
2. Separar seleção visual, alvo do Inspector e foco de teclado.
3. Definir quando o alvo permanece, muda ou é limpo explicitamente.
4. Extrair a renderização do Inspector sem duplicar estado ou listeners.
5. Preservar Propriedades, Organização e Comportamento como painéis independentes na experiência 185.
6. Centralizar metadados de ferramentas quando houver duplicação comprovada.
7. Garantir acessibilidade de foco, rótulos e navegação por teclado.
8. Testar fechamento de um painel sem apagar o estado necessário ao outro.
9. Testar seleção de grupos vazios, grupos com um membro, multisseleção e alvos removidos.

Entregáveis:
- modelo de transição de seleção;
- renderizador modular;
- registro de ferramentas, se aprovado;
- testes de foco, seleção e persistência do alvo.

Critério de saída:
- o Inspector sempre representa o alvo atual;
- blur ou troca de foco não apaga seleção de forma acidental;
- selecionar um componente não é confundido com selecionar seu grupo;
- os painéis mantêm comportamento independente.

### Pacote 6 — Canvas: eventos, gestos e estado transitório

**Objetivo:** estabilizar o editor antes de alterar a geometria ou a composição dos grupos.

Atividades:
1. Mapear o fluxo completo de pointerdown, pointermove, pointerup, pointercancel e perda de pointer capture.
2. Identificar o proprietário de cada gesto e o identificador do ponteiro de origem.
3. Garantir que o último movimento válido seja aplicado antes da persistência.
4. Distinguir clique, seleção por área, arraste, redimensionamento e interação com painéis.
5. Garantir rollback do estado temporário quando um gesto é cancelado.
6. Impedir que cliques secundários ou eventos incompletos contaminem o gesto seguinte.
7. Definir fronteiras entre modo de edição e modo de uso.
8. Preservar atalhos, menus contextuais e integração com campos interativos.
9. Testar seleção simples/múltipla, arraste, teclado, undo/redo e troca de layout durante interações.

Entregáveis:
- mapa de eventos e estados;
- controlador de gesto com cancelamento previsível;
- contratos de fronteira de interação;
- testes de pointer lifecycle e rollback.

Critério de saída:
- todo gesto iniciado tem conclusão ou cancelamento explícito;
- nenhum gesto deixa estado residual;
- cancelamento não persiste alterações parciais;
- edição do Canvas não intercepta controles de painéis e campos.

### Pacote 7 — Grupos, subgrupos e geometria

**Objetivo:** consolidar as operações hierárquicas e a geometria sem alterar o formato persistido.

Atividades:
1. Confirmar o modelo canônico `parentGroupId` e `componentIds`.
2. Distinguir membros diretos, descendentes e grupo proprietário.
3. Definir regras de criação, agrupamento, desagrupamento, reparenting e exclusão.
4. Impedir ciclos e relações inválidas.
5. Definir a composição geométrica de grupos automáticos e molduras manuais.
6. Garantir que a mesma geometria seja usada por renderização, movimento, redimensionamento, alinhamento e teclado.
7. Propagar bloqueios e visibilidade pelos ancestrais sem permitir deslocamento indireto de descendentes bloqueados.
8. Preservar molduras manuais durante gravação, re-renderização, movimento de ancestrais e cópia.
9. Remapear IDs e referências internas em cópia, duplicação e colagem.
10. Testar hierarquias profundas, grupos vazios, subgrupos, membros removidos e dados legados.

Entregáveis:
- contrato de operações de grupo;
- geometria compartilhada;
- testes de hierarquia, bloqueio, moldura e persistência.

Critério de saída:
- a hierarquia persiste sem achatamento;
- molduras manuais não são sobrescritas por limites automáticos;
- operações em um nível não destroem relações dos outros níveis;
- bloqueios são respeitados em todas as formas de movimento.

### Pacote 8 — Biblioteca Universal e fronteira de integração

**Objetivo:** manter a Biblioteca independente, com integração previsível à ficha.

Atividades:
1. Mapear todas as entradas para abrir a Biblioteca e seus contextos.
2. Garantir que todas usem a aplicação e a fachada oficiais.
3. Preservar ciclo de vida, abas, busca, Inspector, favoritos, recentes e organização.
4. Verificar drag-and-drop nos dois sentidos e validação do payload.
5. Distinguir definição de Biblioteca de instância aplicada ao Actor.
6. Preservar IDs, versões, overrides e identidade dos recursos.
7. Validar importação, exportação, backup, compartilhamento e restauração.
8. Evitar que fechamento da ficha encerre a Biblioteca ou que a Biblioteca retenha uma ficha obsoleta.
9. Testar múltiplas fichas, janelas e alternância de contexto.

Entregáveis:
- contrato de integração ficha/Biblioteca;
- matriz de fluxos de entrada e transferência;
- testes de identidade, contexto e ciclo de vida.

Critério de saída:
- a Biblioteca continua independente;
- transferências preservam identidade e dados;
- contexto de inserção aponta para a ficha correta;
- nenhuma janela ou listener permanece associado a uma ficha fechada.

### Pacote 9 — Aparência, CSS e fidelidade visual

**Objetivo:** recuperar a composição da 185 e incorporar apenas correções visuais comprovadas.

Atividades:
1. Catalogar as superfícies visuais e sua origem de estilo.
2. Mapear seletores dos templates, estados de seleção, foco, hover, grupos e painéis.
3. Identificar precedência entre tokens globais, perfil, layout e estilos locais.
4. Comparar visualmente a referência e a implementação candidata no Foundry.
5. Isolar correções por domínio, sem reorganizar toda a cascata de uma vez.
6. Remover regras apenas quando não houver markup, uso dinâmico, compatibilidade ou consumidor.
7. Preservar dimensões configuráveis e layouts antigos.
8. Testar temas, contraste, fontes, ícones, imagens, janelas e resoluções.
9. Manter Biblioteca e Estúdio fora de seletores globais que possam corromper suas prévias.

Entregáveis:
- mapa de estilos e precedência;
- matriz de regressão visual;
- alterações CSS pequenas e rastreáveis.

Critério de saída:
- a interface mantém a identidade da 185;
- estados de seleção não alteram cores-base ou conteúdo indevidamente;
- nenhum estilo de um domínio vaza para outro;
- nenhuma regra é removida apenas por parecer redundante.

### Pacote 10 — Compatibilidade, migrações e persistência

**Objetivo:** garantir que a reconstrução funcione com Actors, layouts e recursos criados em versões anteriores.

Atividades:
1. Inventariar formatos antigos ainda aceitos.
2. Distinguir normalização em memória de migração persistente.
3. Garantir idempotência e execução controlada das migrações.
4. Preservar dados desconhecidos e campos adicionais quando possível.
5. Testar leitura, gravação, fechamento, reabertura e atualização de versão.
6. Testar concorrência de gravação e merge de snapshots sem presumir transação entre clientes.
7. Validar backup e restauração antes de qualquer mudança de formato.
8. Documentar qualquer conversão inevitável e seu caminho de retorno.

Entregáveis:
- matriz de compatibilidade;
- testes de migração e persistência;
- procedimento de backup e recuperação.

Critério de saída:
- nenhum dado é descartado silenciosamente;
- migrações repetidas não alteram novamente dados já normalizados;
- a atualização não exige recriar Actors ou layouts;
- falhas de gravação são visíveis e recuperáveis.

### Pacote 11 — Homologação e preparação de release

**Objetivo:** transformar a reconstrução em uma candidata verificável, sem confundir CI com validação real.

Atividades:
1. Executar a suíte integral e validar o pacote.
2. Instalar a candidata em mundo descartável do Foundry VTT 14.360.
3. Testar instalação limpa e atualização sobre uma instalação com dados anteriores.
4. Executar os cenários da ficha, Canvas, grupos, Biblioteca, aparência e persistência.
5. Testar duas fichas e múltiplas janelas simultâneas.
6. Conferir console, erros, listeners, observers e dados temporários.
7. Registrar capturas e resultados por cenário.
8. Corrigir falhas antes de avançar; não acumular exceções conhecidas.
9. Confirmar manifesto, versão, ZIP e workflow oficial somente no processo de release autorizado.

Critério de saída:
- CI e pacote aprovados;
- cenários funcionais aplicáveis aprovados;
- validação visual registrada;
- nenhum bloqueador de dados ou ciclo de vida aberto;
- distribuição sincronizada pelo processo oficial.

## 7. Estratégia de integração e controle de mudanças

- Uma PR posterior será dividida em capacidades pequenas quando trouxer mudanças de naturezas diferentes.
- Cada pacote de trabalho terá commits focados e mensagens que expliquem o motivo, não apenas o arquivo alterado.
- Não haverá limpeza especulativa, renomeação em massa ou formatação geral durante correções funcionais.
- Não haverá mudança simultânea de estrutura visual, persistência e mecânica no mesmo pacote, salvo dependência inevitável documentada.
- Cada alteração terá teste de regressão próximo ao comportamento corrigido.
- Contratos antigos serão mantidos por adaptadores/fachadas quando necessário; não serão removidos apenas para simplificar a implementação nova.
- `main`, releases e manifesto estável permanecerão fora do escopo até a homologação e autorização de integração/publicação.

## 8. Estado da auditoria

### Confirmado nesta revisão
- A branch de recuperação aponta para o SHA exato da 1.0.0.185.
- A árvore da base contém 270 caminhos.
- O workflow de validação do commit da 1.0.0.185 concluiu com sucesso.
- A documentação da versão deixa a validação manual no Foundry como pendente.
- A classe principal da ficha é extensa e concentra responsabilidades que precisam ser mapeadas antes de extração.
- A 1.0.0.185 já possui serviços e módulos especializados para propriedades, Canvas, Biblioteca, aparência, mídia, lógica e ciclo de vida.
- O diff até a `main` é amplo o suficiente para exigir seleção por capacidade.
- Há divergência entre `manifest.json` e `system.json` na referência, que precisa ser explicada pelo processo de release antes de qualquer alteração de metadados.

### Ainda não confirmado
- Execução local da suíte completa nesta sessão.
- Instalação e execução do pacote 1.0.0.185 em um Foundry real.
- Reprodução independente de todos os problemas percebidos na ficha atual.
- Compatibilidade de cada commit posterior com os dados e fluxos da 185.
- Resultado visual das mudanças no Foundry após cada pacote.

### Próxima atividade técnica
Concluir o mapa de dependências da ficha e dos eventos do Canvas, confrontar os contratos da 185 com os diffs das PRs selecionadas e produzir a matriz de adoção por arquivo/função. Nenhuma alteração funcional deve anteceder esse mapa.


## 9. Mapa inicial de dependências — ficha e Canvas

A leitura estática dos módulos da ficha confirmou as seguintes relações:

### 9.1 Coordenação da ficha

A classe `NexusActorSheet` concentra, na mesma unidade, preparação de contexto, migração, resolução de bindings, fórmulas, atualização reativa, perícias, recursos, ações de componentes, layouts, Biblioteca, aparência, grupos, histórico, camadas, seleção, montagem de painéis e ativação do Canvas.

Essa concentração não deve ser resolvida com uma extração em massa. A sequência segura é identificar primeiro estado e ownership; depois extrair operações puras e projeções; por último separar coordenadores com contratos explícitos. A classe principal deve continuar como fachada/coordenadora enquanto os módulos forem migrados.

### 9.2 Relação entre renderização e listeners

O fluxo observado em 1.0.0.185 é:

1. `_onRender` aguarda a renderização-base.
2. Executa migrações e inicialização de dados do Actor.
3. Aplica o escopo visual da ficha e ativa listeners.
4. Instala o ajuste do viewport e Hooks de atualização.
5. Renderiza grupos, vincula edição rápida e renderiza mídia.
6. Atualiza componentes vinculados e ativa o Canvas.
7. A função `activateActorSheetListeners`, chamada durante o passo 3, também chama `_activateCanvas` antes de montar a UI flutuante.

**Achado concreto:** a referência 185 possui dois caminhos de chamada para `_activateCanvas` durante o mesmo ciclo de renderização: um dentro da ativação dos listeners e outro ao final de `_onRender`. A PR #170 remove a chamada do caminho dos listeners e estabelece um único ponto de ativação após as etapas de renderização. Essa correção é uma candidata de alta prioridade, mas deverá ser portada com teste de ordem: a ativação única não pode ocorrer antes de os elementos de Canvas, mídia e componentes vinculados estarem prontos.

### 9.3 Contrato dos listeners

A função `activateActorSheetListeners(sheet, html, dependencies)` recebe a instância da ficha e um conjunto explícito de dependências. Os listeners especializados de aliases, propriedades, recursos, perícias, Canvas e modo de uso chamam métodos privados da ficha.

A verificação estática inicial dos métodos `sheet._*` referenciados pelos módulos inspecionados não encontrou chamadas sem método correspondente na classe principal. Isso é um sinal positivo de consistência, mas não substitui testes de execução: métodos podem existir e ainda receber argumentos ou estados incompatíveis.

Antes de extrair métodos, cada chamada entre listener e ficha deverá ser classificada como:
- comando de domínio;
- leitura de estado;
- alteração de estado transitório;
- persistência;
- atualização visual;
- abertura/fechamento de janela.

O objetivo é reduzir o acoplamento sem transformar a ficha em um objeto global de acesso irrestrito.

### 9.4 Fronteiras já existentes a reutilizar

A 185 já separa partes importantes:
- renderização de mídia e conteúdo adaptativo;
- listeners de aliases, propriedades, recursos e perícias;
- interações do Canvas e interações do modo de uso;
- viewport, ajuste de Canvas e renderização de grupos;
- geometria, hierarquia e composição de grupos;
- estado de seleção/interação e resolução de foco;
- janela de painel e camada de janelas;
- serviços de propriedades, fórmulas, persistência e Biblioteca.

Essas fronteiras serão avaliadas antes de novas extrações. Não será criado um módulo novo apenas para renomear ou encapsular uma função sem reduzir dependência, duplicação ou risco.

### 9.5 Riscos imediatos identificados

| Risco | Evidência inicial | Tratamento |
|---|---|---|
| Ativação duplicada do Canvas | Chamada em `activateActorSheetListeners` e ao final de `_onRender` | Portar a responsabilidade única da PR #170 e testar ordem/teardown |
| Classe principal muito concentrada | 4.108 linhas; múltiplos domínios na mesma classe | Extrair por fronteira e contrato, não por tamanho de arquivo |
| Dependência de métodos privados nos listeners | Listeners recebem a instância `sheet` e chamam métodos `_*` | Inventariar comandos e estado antes de criar fachadas |
| Re-renderização e eventos repetidos | Listeners e ativação são chamados no ciclo de renderização | Testar renderizações sucessivas, fechamento e reabertura |
| Cascata visual extensa | CSS principal com aproximadamente 10 mil linhas | Não limpar antes de mapear seletores e comparar a interface |



## 10. Pacote de propriedades — integração e correção de concorrência

**Estado:** implementação integrada na branch; validação automatizada própria desta branch ainda pendente.

### 10.1 Arquitetura integrada

Foi adaptada seletivamente a evolução de propriedades da PR #169, cuja base era o commit imediatamente posterior à tag 1.0.0.185 e cuja diferença em relação à tag era apenas a sincronização do manifesto.

Foram incorporados:
- `property-resolver.js`: extração do resolvedor contextual, reutilizando o schema, caminhos, motor de expressões e resolução de aliases existentes.
- `actor-property-definitions.js`: composição das definições nativas e aliases por Actor, sem assumir responsabilidade pela persistência.
- `property-read-model.js`: visão somente de leitura que combina propriedades Core, nativas, personalizadas e externas, identificando valor, origem e destino.
- `actor-property-service.js`: fachada pública com leitura, listagem, catálogo, descrição, gravação serializada, assinatura e invalidação.
- Registro lazy de `game.nexus.properties` no Service Registry, preservando a possibilidade de publicar uma fachada já existente.
- Correções no registry para manter os índices por ID e caminho consistentes.
- Resolução de aliases com distinção entre valores físicos, metadados em `nexus.customData` e valores derivados/virtuais.
- Validação dos caminhos usados para armazenar expressões e prevenção de conflitos estruturais.

A API pública passa a concentrar o contrato entre ficha, Inspector e consumidores futuros. O Read Model não persiste dados; o serviço de propriedades é a fronteira de gravação. Isso evita que cada painel implemente seu próprio caminho de leitura ou escrita.

### 10.2 Valores dinâmicos e categorias

A evolução também remove a dependência de um tipo primitivo fixo nas definições de propriedades e aliases. A categoria continua organizando o campo; o formato do valor é reconhecido a partir do valor efetivamente armazenado.

A adaptação correspondente:
- preserva os valores existentes, inclusive `0`, `false`, texto vazio e objetos;
- mantém metadados de aliases separados dos valores físicos;
- não interpreta qualquer objeto com chave `value` como um contêiner legado;
- determina o modo do editor pelo formato observado em tempo de execução;
- mantém o editor de atributos e recursos estruturados, sem exigir que todos os demais campos sejam tipados antecipadamente.

O painel de aliases foi ajustado para usar categoria e formato observado, sem redesenhar a organização geral da ficha. Os valores antigos de `type` continuam aceitos como dados legados de entrada, mas deixam de ser o contrato ativo de definição.

### 10.3 Falha de integração encontrada e corrigida

Durante a revisão da integração, foi identificado um deadlock potencial no Inspector:

1. O listener envolvia toda a alteração em `serializeActorPropertyWrite(actor, ...)`.
2. A nova API pública `propertyService.write()` também serializava a gravação pelo mesmo Actor.
3. A operação externa aguardava a operação interna, que ficava na fila atrás da própria operação externa.

A correção estabelece um único proprietário da fila:
- quando `game.nexus.properties.write` está disponível, o listener chama a operação sem envolvê-la em uma segunda fila;
- a fila local antiga é usada somente como fallback para integrações sem a API pública;
- fórmulas de perícias também passam pela fachada pública quando disponível;
- a substituição de um valor que possuía fórmula remove a expressão anterior dentro da mesma operação serializada, mas somente depois de a gravação física ter sucesso.

Foram adicionados testes para impedir a regressão do aninhamento e para confirmar que uma falha ao gravar o valor não apaga a fórmula anterior.

### 10.4 Cobertura adicionada

A integração trouxe testes específicos para:
- resolução contextual e caminhos virtuais;
- leitura dinâmica e preservação de valores falsy;
- composição do Read Model e identificação de destinos;
- definições nativas e aliases legados;
- gravação física, customData e expressões;
- rejeição de caminhos inseguros;
- assinaturas, eventos duplicados e cleanup;
- consistência dos índices do registry;
- normalização do schema;
- serialização e remoção segura de fórmulas anteriores.

O runner do projeto descobre automaticamente os arquivos `tests/*.mjs`, portanto os novos testes entram na suíte sem uma lista paralela de execução.

### 10.5 Limite de validação

A PR #169, no seu HEAD `4dd732171c57e398ca3e8bdd67db43dad9bd8fba`, registrou CI aprovada (95/95 arquivos de teste, 101/101 verificações de sintaxe e build/integridade do pacote). Esse resultado pertence ao commit upstream e **não comprova** a aprovação da adaptação atual.

Para o HEAD desta branch, a consulta ao GitHub não retornou execução do workflow `Validate NEXUS`; apenas um check externo permanecia enfileirado. Também não foi possível executar `node tests/run-all.mjs` localmente nesta sessão, pois o ambiente não conseguiu resolver o host do GitHub para obter a árvore do repositório. Assim, a validação própria permanece pendente e não é declarada aprovada.



## 11. Pacote de interação do Canvas — foco, gestos e rollback

**Estado:** implementação integrada seletivamente; validação automatizada e homologação real ainda pendentes.

### 11.1 Abertura de painéis sem duplicação

A adaptação da PR #174 foi aplicada à estrutura de janelas da 1.0.0.185 sem adotar a reorganização do Inspector posterior.

- Cada ficha mantém um mapa próprio de promessas de abertura por chave de painel.
- Chamadas concorrentes para o mesmo painel aguardam a mesma renderização.
- Uma abertura nova aguarda a conclusão da geração anterior antes de criar outra instância com a mesma chave.
- A promessa só remove o registro se ainda for a proprietária daquela chave.
- A restauração de painéis pode ocorrer sem roubar o foco do usuário.
- O fechamento da ficha limpa os registros pendentes.

A organização de painéis permanece a da 185: não houve unificação de Propriedades, Organização e Comportamento em uma janela única.

### 11.2 Contexto do portal flutuante

Foi incorporado o contexto de interação da PR #172 por meio de `sheet-panel-context.js`.

- A ficha mantém uma referência explícita ao portal flutuante que foi reparentado para `document.body`.
- A referência é limpa quando o portal é desmontado.
- O Canvas consegue reconhecer eventos originados no portal e nas janelas ApplicationV2.
- A identificação de painéis de edição considera apenas os painéis que realmente editam componentes, sem confundir a Biblioteca ou painéis auxiliares com o Inspector.

Isso evita que atalhos e eventos de foco tratem controles reparentados como se estivessem fora da ficha.

### 11.3 Ciclo de vida de gestos do ponteiro

A evolução do ciclo de eventos do Canvas foi adaptada sem transplantar as mudanças de Workspace ou o novo modelo de molduras manuais.

- Cada gesto permanece associado ao `pointerId` que o iniciou.
- Movimentos de outros ponteiros não podem alterar ou encerrar o gesto ativo.
- O `pointerup` aplica as coordenadas finais antes de persistir.
- `pointercancel` e perda inesperada de captura restauram o estado inicial, em vez de salvar um movimento parcial.
- O rollback restaura estilos inline, metadados dos grupos, seleção original de marquee e captura do ponteiro.
- O snapshot de histórico criado pelo gesto é removido apenas quando pertence àquele gesto cancelado.
- A limpeza do Canvas cancela o gesto ativo antes de abortar os listeners.

### 11.4 Movimentos por teclado

O movimento por teclado agora possui ciclo de cancelamento separado do ciclo de confirmação.

- A seleção é verificada antes de criar um snapshot de histórico.
- Estilos inline e metadados dos grupos são capturados antes do primeiro deslocamento.
- Um movimento limitado a zero não cria uma alteração persistida nem deixa uma entrada inútil no histórico.
- A perda do ciclo do Canvas restaura o estado original e remove somente o snapshot criado por aquele movimento.
- O encerramento normal por tecla liberada ou perda de foco continua confirmando movimentos válidos; o teardown cancela em vez de confirmar.

### 11.5 Limite de adoção de grupos e molduras

A análise das PRs #205, #207 e #208 mostrou que parte da evolução posterior depende de um modelo de molduras manuais e do módulo `group-frame-geometry.js`, que não existe na referência 1.0.0.185. A PR #205 também reestrutura `group-composition.js` e o cálculo de frames para considerar subgrupos manuais.

Essas mudanças **não foram transplantadas como pacote**. Introduzir agora `boundsMode`, molduras manuais e geometria paralela alteraria o modelo de grupos da referência antes de termos uma matriz de compatibilidade. O próximo trabalho de grupos deverá separar:
- correções compatíveis com a hierarquia existente `parentGroupId` / `componentIds`;
- preservação de `layoutOrigin` em movimentos de grupos aninhados;
- bloqueios efetivos e seleção múltipla;
- recursos novos de molduras manuais, que exigem decisão de produto e testes de migração.

### 11.6 Cobertura adicionada

Foram adicionados testes estáticos de regressão para:
- abertura concorrente e limpeza de painéis;
- contexto de portal e janelas flutuantes;
- identificação de gestos por ponteiro;
- aplicação das coordenadas finais no `pointerup`;
- rollback de `pointercancel` e perda de captura;
- restauração de seleção, geometria e metadados;
- cancelamento de movimento por teclado;
- remoção de snapshots de histórico sem alterações efetivas.

### 11.7 Validação

O workflow `Validate NEXUS` foi executado com sucesso no commit `1c836ce25c88dcd3804ae9c42e69b7972e64b4d3`, pela branch espelho `refactor/recovery-185-ci-validation-stage12e`. O espelho aponta para o mesmo commit e a mesma árvore da branch de recuperação.

- Sintaxe: 103/103 arquivos aprovados.
- Suíte automatizada: 104/104 arquivos de teste aprovados.
- Os testes de ciclo de vida, propriedades, painel, Canvas, hierarquia e bloqueios foram incluídos na execução.

A aprovação do CI não substitui a homologação visual e funcional no Foundry VTT 14.360, especialmente pointer capture, foco, abertura/fechamento de janelas e persistência.


## 12. Hierarquia, composição e bloqueios de grupos

**Estado:** correções integradas na branch; suíte automatizada aprovada; homologação real ainda pendente.

### 12.1 Preservação das origens dos subgrupos

A composição continua processando os grupos em ordem de profundidade, dos mais internos aos mais externos. Quando um grupo-pai reposiciona um subgrupo, o deslocamento agora também é aplicado ao `layoutOrigin` do próprio subgrupo e de todos os grupos descendentes.

A atualização é limitada ao ramo efetivamente deslocado. Isso mantém a origem de composição coerente com a nova posição dos componentes e evita que o conteúdo retorne à posição antiga quando o layout do grupo-pai for desativado ou alterado.

A implementação reutiliza a árvore canônica de `buildGroupHierarchy`; não introduz geometria de molduras nem altera o formato persistido dos grupos.

### 12.2 Bloqueios durante movimentos múltiplos

Foi centralizada a seleção dos elementos que podem participar de um movimento por meio de `getMovableCanvasElements`.

- O arraste por ponteiro exclui componentes bloqueados da lista de elementos movimentados.
- O movimento por teclado usa o mesmo filtro.
- A classe `is-locked` já representa tanto bloqueio direto quanto bloqueio herdado de grupos ancestrais.
- Se a seleção contiver apenas elementos bloqueados, nenhum gesto de movimento é iniciado.
- A seleção visual não é apagada por causa do filtro; apenas os elementos efetivamente movimentáveis são retirados do gesto.

O comportamento de movimento de um grupo inteiro permanece conservador: se o grupo ou algum ancestral estiver bloqueado, ou se algum componente descendente estiver efetivamente bloqueado, o movimento do grupo inteiro é impedido.

### 12.3 Testes adicionados

- `tests/group-composition-nested-origin.test.mjs`: verifica o deslocamento das origens em subgrupos aninhados e a ausência de retorno à posição antiga após desativar o layout do pai.
- `tests/canvas-locked-movement.test.mjs`: verifica a exclusão de elementos bloqueados, a ausência de movimento quando todos estão bloqueados e o uso do filtro tanto no arraste quanto no teclado.

Os dois arquivos são descobertos automaticamente por `tests/run-all.mjs`. A validação estática do pacote também verifica a presença desses contratos.

### 12.4 Limites da etapa

Não foram alterados:
- o formato de armazenamento de grupos;
- a semântica de `parentGroupId` e `componentIds`;
- o comportamento de superfícies visuais independentes;
- a seleção e a organização de camadas;
- o modelo de molduras manuais das PRs posteriores.

O CI mais recente foi executado com sucesso no commit `72747f78faa53b0535711c5f20bb0beaae97ca44`, pela branch espelho `refactor/recovery-185-ci-sections-hardened`, que aponta para o mesmo commit e árvore da branch de recuperação. Resultado: 104/104 arquivos passaram na verificação de sintaxe e 107/107 arquivos de teste passaram. A homologação visual e funcional ainda depende do Foundry VTT 14.360.


## 13. Integridade das operações de grupo

**Estado:** implementado e aprovado pelo CI; homologação visual/funcional pendente.

### 13.1 Exclusão

A exclusão agora remove apenas componentes e grupos que realmente ficaram sem descendentes. Grupos com um único membro direto ou cuja composição depende de subgrupos continuam existindo. Grupos vazios são removidos.

### 13.2 Duplicação, cópia e colagem

Foi criado `scripts/core/group-operations.js` para centralizar operações conscientes da hierarquia.

- A duplicação gera novos IDs para componentes e grupos.
- A hierarquia interna é reconstruída com os novos IDs.
- Subgrupos completos são preservados, inclusive quando não possuem membros diretos.
- Uma seleção parcial não produz uma cópia de grupo incompleta.
- A duplicação mantém o grupo copiado como irmão do grupo de origem quando o pai não faz parte da seleção.
- A cópia para a área de transferência desacopla a raiz do contexto externo; a colagem cria novas identidades e preserva apenas as relações internas.
- `layoutOrigin` acompanha o deslocamento aplicado à cópia, evitando retorno à posição antiga.

### 13.3 Reparentamento e normalização

- Mover um elemento para o mesmo pai não cria histórico nem gravação sem alteração.
- `normalizeGroupHierarchy` persiste as relações canônicas derivadas da hierarquia.
- Ciclos, pais inexistentes e propriedade direta duplicada de componentes são corrigidos durante a normalização da ficha.
- A alteração de grupo superior pelo Inspector e pelo comando de movimentação valida a hierarquia antes de persistir.
- O reposicionamento por ordenação valida o destino para todas as posições (antes, depois e dentro); um grupo não pode ser movido para um descendente indireto.
- As operações continuam utilizando `parentGroupId` e `componentIds`; nenhum formato de armazenamento paralelo foi introduzido.

### 13.4 Cobertura

`tests/group-operations.test.mjs` cobre exclusão, subgrupos, cópia, duplicação, mapeamento de IDs, deslocamento de origens e normalização de hierarquias inválidas.

## 14. Biblioteca e origens relativas de composição

**Estado:** implementado e aprovado pelo CI; compatibilidade visual com entradas antigas ainda exige homologação no Foundry.

Ao salvar um grupo, suas origens de layout são convertidas para coordenadas relativas ao início da composição. O marcador `groupSettings._layoutOriginRelative` identifica entradas novas. Ao inserir a composição, as origens são traduzidas para o ponto de inserção no Canvas e limitadas às dimensões do layout.

A conversão foi aplicada aos dois caminhos de salvamento:
- salvar diretamente pelo Inspector;
- arrastar uma composição do Canvas para a Biblioteca.

O marcador é preservado pelo fluxo de pacote/compartilhamento. Entradas antigas sem o marcador mantêm o tratamento anterior, evitando reinterpretar coordenadas históricas como relativas.

Testes: `tests/library-sheet-drag-transfer.test.mjs`, `tests/library-sheet-save.test.mjs` e `tests/group-operations.test.mjs`.

## 15. Seções recolhíveis

**Estado:** implementado e aprovado pelo CI; interação real pendente de homologação.

- O estado `collapsed` é válido apenas para grupos do tipo `section` com cabeçalho visível.
- O controle de recolhimento é um botão acessível no cabeçalho e só aparece no modo de edição.
- Recolher oculta visualmente os componentes descendentes e as superfícies dos subgrupos, sem apagar, desagrupar ou modificar os componentes.
- Expandir restaura a apresentação a partir dos mesmos dados persistidos.
- O Inspector permite alterar o estado; ocultar o cabeçalho ou mudar o tipo da seção desativa o recolhimento.
- O cabeçalho e a superfície consideram o espaço reservado ao título e ao preenchimento.

A cobertura de `tests/canvas-group-collapse.test.mjs` verifica grupos aninhados, componentes descendentes, estado expandido e restrições do tipo de grupo.

## 16. Cobertura dos modos de organização

`tests/group-composition-layouts.test.mjs` verifica:
- modo livre sem reposicionamento;
- pilha horizontal e vertical;
- alinhamento transversal;
- grade em ordem de leitura e última linha parcial;
- preservação das dimensões dos componentes;
- cabeçalho de seção e sua altura;
- idempotência ao aplicar o mesmo layout novamente.

O CI mais recente desta etapa foi executado com sucesso no commit `7458f940184a26567cec1af4240c8683a27ac2a2`, pela branch espelho `refactor/recovery-185-ci-reparent-guard`, com a mesma árvore da branch de recuperação: 104/104 arquivos de sintaxe e 107/107 arquivos de teste aprovados. O workflow executa `node tests/run-all.mjs`; não foi executado no runner um teste de interface real do Foundry.

**Pendência global:** os testes automatizados não substituem a homologação no Foundry VTT 14.360. Ainda precisam ser exercitados visualmente: recolhimento/expansão de seções, foco e teclado no botão, seleção de subgrupos, movimentação após colagem, persistência após reabrir a ficha e compatibilidade de grupos salvos antes da nova marcação de origem relativa.


## 17. Revisão final de reparentamento e pendência funcional

A revisão encontrou uma proteção incompleta em `_reorderLayer`: a validação contra ciclos era aplicada somente ao drop "dentro de". Ao reposicionar um grupo antes/depois de um componente ou subgrupo que estivesse dentro de sua própria subárvore, o destino calculado ainda poderia ser um descendente. A hierarquia resolveria o ciclo de forma defensiva, mas isso não seria uma operação válida solicitada pelo usuário.

A correção passou a validar `targetParentId` em qualquer posição de reposicionamento, antes de alterar `parentGroupId`. Foi adicionado um contrato de regressão em `tests/validate-package.mjs` para manter essa proteção na integração.

**Validação atual:** commit `7458f940184a26567cec1af4240c8683a27ac2a2`; CI aprovado, 104/104 arquivos de sintaxe e 107/107 arquivos de teste.

**Pendência que não pode ser concluída por CI remoto:** homologação em Foundry VTT 14.360. O Testing Bridge é explicitamente local e exige uma instalação Foundry, um mundo descartável e uma sessão GM no computador em que o teste será executado. A suíte automatizada não comprova renderização real, foco, pointer capture, persistência visual ou compatibilidade de dados antigos. Os casos específicos foram registrados em `docs/TESTING.md`; a PR permanece Draft até essa homologação.
