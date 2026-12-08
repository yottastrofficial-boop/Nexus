# Estratégia de testes do NEXUS

## Objetivo

Complementar as validações estáticas e unitárias do CI com testes funcionais executados em uma instalação real do Foundry VTT 14.

## Camadas

1. **Validação estática (CI):** sintaxe, manifesto, imports, templates, CSS, empacotamento e contratos de regressão.
2. **Testes unitários:** funções puras, migrações, normalização, merge e cálculos sem depender do Foundry.
3. **Testes funcionais locais:** cenários executados em uma instalação real do Foundry, com roteiro manual reproduzível e evidências registradas. Não dependem de Playwright.
4. **Validação manual:** inspeção visual, responsividade, usabilidade e cenários que exigem julgamento humano.

## Checklist focado — versão 1.0.0.203

Executar os cenários abaixo no Foundry VTT 14.360, em mundo descartável. O checklist não é substituído pela CI:

- [ ] Confirmar que game.system.version identifica 1.0.0.203.
- [ ] Alternar modos da ficha e verificar os trilhos flutuantes no modo Configuração.
- [ ] Selecionar múltiplos componentes, agrupar, desagrupar e repetir com grupos aninhados.
- [ ] Mover e redimensionar molduras; confirmar que os filhos não mudam de tamanho e que o resultado persiste após reabrir.
- [ ] Testar copiar/colar, duplicar, excluir, snap, guias, bloqueios e cancelamento de gestos.
- [ ] Conferir cantos conectados e cores originais dos cards nos estados normal, seleção e hover.
- [ ] Abrir/fechar a Biblioteca e testar salvar, inserir e arrastar recursos compatíveis.
- [ ] Criar, salvar, reabrir e simular um Fluxo; validar a execução real separadamente.
- [ ] Conferir persistência de Actor/layout, duas fichas abertas e ausência de erros novos no console.
- [ ] Registrar evidências e remover os dados temporários.

## Executar o Testing Bridge

Consulte [tools/foundry-testing/README.md](../tools/foundry-testing/README.md).

O harness exige um mundo descartável, sessão GM e o ID exato do mundo por meio de `FOUNDRY_TEST_WORLD_ID`. A sessão é armazenada localmente em uma pasta ignorada pelo Git. O arquivo de estado de sessão pode permitir reutilizar o login e não deve ser compartilhado.

O smoke test atual confirma inicialização, mundo correto, sistema NEXUS, sessão GM e criação/renderização/remoção de um Actor temporário. Ele não executa os fluxos completos do Canvas, Biblioteca, Lógica ou Mídia.

## Regras

- Executar em mundo descartável, separado de campanhas.
- Não usar dados reais de jogadores.
- Criar dados temporários com identificadores claros e removê-los ao final.
- Preservar evidências de falha: relatório, screenshot, trace, vídeo e erros JavaScript.
- Distinguir teste estático, teste simulado e teste funcional no Foundry real.
- Nunca marcar uma versão como integralmente validada apenas porque o CI passou.

## Próximos cenários

- Persistência de valores vinculados e locais.
- Criação, edição, troca e exclusão de layouts.
- Inserção, configuração, duplicação e remoção de componentes.
- Grupos, seleção e operações do Canvas.
- Biblioteca e reutilização de componentes.
- Mídia e comportamento em diferentes resoluções.
- Duas fichas/janelas e concorrência de gravação.
- Atualização sobre a versão anterior preservando Actors e layouts.


## Diagnóstico funcional do sidebar V14

O harness `tools/foundry-testing` inclui `sidebar-diagnostic.spec.js`, que captura a hierarquia DOM real, geometrias, estilos calculados, classes/fontes de ícones e screenshot do sidebar no Foundry VTT 14. Esse relatório é a fonte necessária para orientar alterações estruturais posteriores; testes estáticos de seletores CSS não comprovam a disposição visual.


## Navegação compacta do sidebar — candidata 1.0.0.113

- [ ] Confirmar que todas as abas nativas e adicionadas por módulos permanecem visíveis em uma única linha.
- [ ] Verificar que a navegação não cria rolagem horizontal nem uma segunda linha.
- [ ] Alternar por clique entre todas as abas e confirmar que o controlador nativo mantém o painel correto.
- [ ] Conferir os estados normal, hover, ativo e foco por teclado.
- [ ] Confirmar que os ícones Font Awesome e SVG continuam com os glifos originais.
- [ ] Testar recolhimento/expansão da sidebar e restauração da navegação após reabrir.
- [ ] Testar com módulos que adicionam abas e registrar se a densidade prejudica a precisão dos cliques.
- [ ] Confirmar que a largura padrão da sidebar não foi alterada.
- [ ] Repetir em tema claro, escuro e alto contraste, no Foundry VTT 14 build 360.
- [ ] Não considerar a etapa validada apenas pela aprovação do CI; anexar captura real do cliente Foundry.

## Roteiro manual de estabilidade — Biblioteca Universal (V14)

**Escopo:** validar os fluxos alterados na estabilização 1.0.0.144 diretamente no Foundry VTT 14 build 360. Este roteiro é manual; não requer Playwright, automação de navegador ou alteração na campanha principal.

### Preparação segura

- [ ] Usar uma instalação Foundry VTT 14 build 360 com a branch/pacote candidato instalado.
- [ ] Criar ou selecionar um mundo descartável com NEXUS e entrar como GM.
- [ ] Confirmar a versão carregada em `game.system.version`.
- [ ] Registrar o estado inicial de `game.nexus.getDiagnostics()` e do console.
- [ ] Criar somente recursos de teste identificáveis (por exemplo, prefixo `TESTE ESTABILIDADE`); não importar dados reais.
- [ ] Manter uma lista dos recursos criados para removê-los ao final.

### Casos de teste

| ID | Ação | Resultado esperado |
|---|---|---|
| LIB-M01 | Abrir a Biblioteca, fechar e abrir novamente; repetir após alternar para outra janela. | Uma única janela da Biblioteca; sem duplicação, overlay preso ou listener repetido. |
| LIB-M02 | Pesquisar um recurso NEXUS por nome e texto livre; repetir com `name:`, `type:`, `folder:` e `tag:`. | Resultados coerentes com o campo; texto livre continua encontrando etiquetas; acentos e maiúsculas não alteram indevidamente a correspondência. |
| LIB-M03 | Pesquisar documentos do mundo e de um compêndio visível usando `source:world` e `source:compendium`; combinar com `type:`, `folder:`, `tag:` e uma frase entre aspas. | Qualificadores combinam por AND e a origem distingue mundo de compêndio. Compêndios não solicitados não são indexados automaticamente. |
| LIB-M04 | Usar exclusão como `-tag:...` e combinar dois qualificadores positivos. | Recursos excluídos não aparecem; todos os termos positivos precisam corresponder. |
| LIB-M05 | Adicionar e remover favoritos; abrir recursos diferentes e consultar Recentes na ordenação padrão. | Favoritos persistem; Recentes apresenta o último recurso aberto primeiro. Outras ordenações explícitas continuam funcionando. |
| LIB-M06 | Em rápida sucessão, alterar uma pasta e favoritar outro recurso; fechar e reabrir a Biblioteca. | As duas alterações persistem; uma gravação não sobrescreve a outra. |
| LIB-M07 | Selecionar um recurso e imediatamente selecionar outro ou uma pasta. | O Inspector termina mostrando somente o alvo atual; detalhes antigos não substituem a seleção mais recente. |
| LIB-M08 | Selecionar vários recursos com Ctrl/Cmd e Shift; depois trocar a pesquisa ou a visão. | A seleção múltipla corresponde aos recursos visíveis e não mantém alvos obsoletos para ações em lote. |
| LIB-M09 | Navegar pelas abas do Inspector com setas, Home e End; abrir menu contextual e navegar com setas, Home e End; fechar com Esc. | Foco acompanha a seleção, Esc fecha o menu e o foco retorna ao elemento anterior. |
| LIB-M10 | Alternar Grade/Lista, abrir detalhes, mudar de visão inteligente e carregar páginas adicionais. | Contadores correspondem aos filtros ativos; paginação não cria páginas vazias quando ainda há resultados correspondentes. |
| LIB-M11 | Abrir duas fichas e a Biblioteca, alternar entre elas e fechar a Biblioteca. | Nenhuma ficha perde estado; a Biblioteca fecha sem deixar listeners ou controles presos. |
| LIB-M12 | Consultar `game.nexus.getDiagnostics()` antes e depois de abrir a Biblioteca. | Diagnóstico é somente leitura; serviços não relacionados não são inicializados apenas pela consulta. |
| LIB-M13 | Reduzir gradualmente a altura da janela da Biblioteca até o limite utilizável, mantendo várias pastas e subpastas expandidas; depois rolar a navegação até o fim. | Ícones e linhas mantêm altura legível, nunca se sobrepõem nem são comprimidos; somente a área de navegação rola e todos os destinos continuam acessíveis. |
| LIB-M14 | Rolar a árvore até uma pasta distante, focar seu controle de expansão e expandir/recolher; repetir após renomear ou mover uma pasta. | A árvore mantém a posição de rolagem e restaura o foco no controle correspondente quando ele continua disponível. |

### Pré-visualização universal — roteiro manual

- [ ] Abrir temas diferentes e confirmar mini-janela sem textos ou valores de exemplo.
- [ ] Comparar fontes altas, largas, condensadas e decorativas na grade e no Inspector; nenhum glifo pode ser cortado.
- [ ] Redimensionar a janela e alternar tamanhos de cartão; proporções estáveis.
- [ ] Conferir imagens horizontais, verticais e quadradas sem corte ou esticamento.
- [ ] Abrir componentes, grupos, layouts, mídia, estilos e lógica; confirmar miniatura tipada ou fallback sem execução de payloads.
- [ ] Verificar carregamento tardio de fontes e ausência de erros no console.
- [ ] Confirmar que a grade não resolve documentos completos em massa.

IDs sugeridos: LIB-P01 a LIB-P07; testes visuais não são substituídos por testes unitários.

### Critérios de aprovação

- [ ] Todos os casos aplicáveis aprovados, sem exceções silenciosas.
- [ ] Nenhum erro novo no console atribuído ao NEXUS.
- [ ] Nenhuma alteração inesperada em Actors, layouts, componentes ou dados persistentes.
- [ ] Recursos temporários removidos e mundo descartável mantido isolado.
- [ ] Registrar versão do Foundry, versão NEXUS, resultado por ID e capturas dos casos com falha.

**Regra de bloqueio:** qualquer falha em LIB-M01 a LIB-M10 impede a integração da PR. Falhas em LIB-M11 ou LIB-M12 também precisam ser investigadas antes de declarar a estabilização concluída. CI aprovado, isoladamente, não substitui este roteiro.



## Pré-visualizações adaptativas da Biblioteca — candidata 1.0.0.152

- [ ] Comparar fontes altas, largas, condensadas e decorativas em Pequeno, Médio e Grande; o espécime deve ocupar o cartão sem cortes nem redução excessiva.
- [ ] Confirmar que a amostra de fonte em Lista permanece legível e compacta.
- [ ] Conferir ícones Font Awesome, SVG e imagens pequenas; devem aproveitar a área do cartão sem distorção.
- [ ] Conferir imagens horizontais, verticais e quadradas; nenhuma deve ser esticada ou cortada.
- [ ] Confirmar que a janela abstrata dos temas mantém a composição e as cores em todos os tamanhos.
- [ ] Redimensionar a janela da Biblioteca e alternar Grid/Lista; verificar estabilidade das proporções.
- [ ] Confirmar que miniaturas de recursos importados continuam inertes e que nenhum payload é executado.
- [ ] Verificar carregamento tardio de fontes e ausência de erros no console.

A aprovação visual continua manual no Foundry VTT 14 build 360; CI e contratos automatizados não substituem a inspeção no cliente.


## Biblioteca — semântica de explorador de arquivos (1.0.0.157)

Executar em mundo descartável, GM, Foundry VTT 14; não considerar a suíte automatizada substituta da validação real.

- [ ] Abrir uma pasta com subpastas e confirmar que a pasta pai mostra apenas recursos atribuídos diretamente e as subpastas, sem repetir recursos descendentes.
- [ ] Colocar uma fonte em Assets globais/Fontes; confirmar que aparece em Fontes, não como recurso repetido no pai, e que o Inspector mostra o caminho correto.
- [ ] Confirmar que Temas aparece em NEXUS/Aparência/Temas e que Macros contém Automações e Códigos.
- [ ] Selecionar vários recursos com Ctrl/Cmd ou Shift, arrastar um deles para outra pasta e confirmar que todos os selecionados foram movidos.
- [ ] Arrastar um recurso não selecionado e confirmar que somente ele muda de pasta.
- [ ] Abrir o Inspector e comparar a localização pessoal exibida com a atribuição real; mudar a pasta e confirmar que o caminho atualiza imediatamente.
- [ ] Confirmar que a árvore inicia recolhida e que cada pasta pode ser expandida individualmente, sem controles globais de expandir/recolher.
- [ ] Confirmar que a borda existe somente no contêiner da pesquisa, não no input, incluindo foco e foco visível.
- [ ] Abrir o Estúdio de Aparência pelo submenu nativo e confirmar que não ocorre o erro de opções congeladas/minWidth.


## Actors, Items e Cartões Universais — candidata 1.0.0.165

Executar em mundo descartável, sessão GM, Foundry VTT 14 build 360. Não usar a campanha principal.

- [ ] Arrastar um Actor do diretório nativo para a Biblioteca; deve criar atalho UUID sem duplicar o documento.
- [ ] Arrastar um Item do diretório nativo para a Biblioteca; deve criar atalho UUID e preservar o subtipo.
- [ ] Arrastar Actor e Item da Biblioteca para a ficha; cada um deve virar Cartão universal com tipo, UUID, nome e miniatura corretos.
- [ ] Arrastar Actor e Item do Foundry para a ficha; deve produzir o mesmo Cartão universal, sem serializar o documento inteiro.
- [ ] Arrastar Cartão universal da ficha para a Biblioteca e de volta; referência e metadados devem permanecer.
- [ ] Arrastar Actor para a aba Itens e Item para a aba Atores; ambos devem ser recusados sem criar documentos.
- [ ] Arrastar Actor para Atores e Item para Itens; deve criar cópias com novos IDs e preservar dados, imagem e subtipo.
- [ ] Repetir a importação com documentos de compêndio; deve usar a API nativa de importação do Foundry.
- [ ] Testar um lote com tipos misturados; o lote inteiro deve ser recusado antes de qualquer gravação.
- [ ] Revogar/perder acesso ao documento de origem e tentar abrir o cartão; deve informar indisponibilidade, sem revelar snapshot antigo.
- [ ] Confirmar que componentes e grupos NEXUS continuam sendo inseridos pelo fluxo nativo, não como cartões universais.
- [ ] Confirmar que itens bloqueados pelo filtro de segurança existente continuam indisponíveis.
- [ ] Conferir console, persistência e remoção dos recursos temporários ao final.

**Gate:** CI aprovado não substitui estes testes no Foundry real. Registrar resultado, versão do Foundry/NEXUS e evidências de cada falha.


## Biblioteca — abas, cabeçalho e ciclo de renderização (1.0.0.174)

Executar em Foundry VTT 14 build 360, com a janela em tamanho normal e reduzido.

- [ ] Confirmar que os rótulos das abas ocupam a largura disponível e não viram botões circulares/ovais no cabeçalho.
- [ ] Confirmar que Fechar e Nova aba mantêm dimensões compactas e áreas de clique distintas.
- [ ] Navegar pelas abas com ←/→, Home e End; confirmar foco visível, ordem correta e ativação por Enter/Espaço.
- [ ] Alternar, criar e fechar abas; confirmar que o foco retorna à aba ativa e que o estado de cada aba é preservado.
- [ ] Arrastar uma aba para a borda esquerda/direita de outra; confirmar reordenação e indicador visual de inserção.
- [ ] Arrastar uma aba para o centro de outra; confirmar agrupamento. Usar Shift no destino para desagrupar.
- [ ] Fechar ou desagrupar membros até restar apenas uma aba; confirmar que o indicador de grupo desaparece da aba restante.
- [ ] Repetir alternância de abas, atualização, navegação e operações de arrastar/soltar; confirmar que cada ação é executada uma única vez.
- [ ] Arrastar uma aba lentamente pelo cabeçalho e também arrastar a janela pelo espaço livre; confirmar que as duas interações não disputam o mesmo gesto.
- [ ] Reduzir a altura da janela com muitas pastas abertas; confirmar que as linhas mantêm altura natural e somente a árvore rola.

**Gate:** registrar resultado por caso e capturas dos defeitos visuais. CI aprovado não substitui a validação no Foundry real.


## Regressões da candidata 1.0.0.175

- Arrastar cada componente do painel para o Canvas: confirmar dimensões canônicas, centralização no cursor, snapping, limites e limpeza da prévia em drop/cancelamento.
- Conferir que barras, anéis, Custom Cards, tokens e demais componentes exibem uma prévia compatível com o tipo real.
- Abrir um Custom Card vazio e outro preenchido: confirmar o placeholder somente em modo de edição, rótulo opcional e conteúdo.
- Conferir que somente o painel flutuante esquerdo perdeu blur/fundo glass; o painel direito deve permanecer inalterado.
- Repetir a validação com zoom/escala do Canvas e com diferentes tamanhos de layout.

## Estabilização de grupos do Canvas — versão publicada 1.0.0.209

Executar em Foundry VTT 14 build 360, em mundo descartável e com sessão GM. A Release 1.0.0.209 foi publicada após CI aprovada (118/118 testes e 110/110 scripts) e confirmação do asset; isso não substitui a homologação funcional abaixo. Usar Actors temporários, nunca fichas de campanha.

### Grupos, molduras e persistência

- [ ] Criar grupo com vários componentes e confirmar que a superfície é única, sem divisórias individuais entre membros, tanto sem seleção quanto com o grupo completo selecionado.
- [ ] Selecionar um único membro do grupo; confirmar destaque no membro ativo e realce discreto dos irmãos, sem bordas concorrentes.
- [ ] Redimensionar a moldura manual; salvar, fechar e reabrir a ficha; confirmar que posição e dimensões manuais persistem sem escalar os componentes.
- [ ] Criar subgrupo com moldura manual dentro de grupo superior automático; confirmar que o grupo superior inclui a moldura manual do subgrupo.
- [ ] Criar grupo superior manual com subgrupo maior; confirmar que a moldura manual superior continua independente, conforme a especificação.
- [ ] Mover grupo e subgrupo; confirmar que todos os descendentes e molduras manuais acompanham o movimento e que o estado persiste após reabrir.
- [ ] Bloquear subgrupo dentro de grupo superior; confirmar que o grupo superior não move nem redimensiona, por mouse ou teclado.
- [ ] Bloquear um componente dentro do grupo; confirmar que movimento indireto por seleção múltipla também é impedido.
- [ ] Clicar com botão direito sobre grupo e componente; confirmar que o menu contextual abre sem iniciar movimento ou deixar o Canvas em estado de gesto.
- [ ] Clicar em componente bloqueado e, em seguida, mover outro componente; confirmar que a segunda interação funciona normalmente.
- [ ] Agrupar, desagrupar, duplicar e salvar na Biblioteca; confirmar hierarquia, IDs e geometria após reabrir.

### Encerramento

- [ ] Confirmar ausência de erros novos no console e de alterações em Actors não relacionados.
- [ ] Remover Actors temporários e registrar capturas dos resultados.

**Gate:** CI e pacote foram aprovados, mas isso não homologa o comportamento visual/interativo. A versão 1.0.0.209 só deve ser considerada funcionalmente validada após executar este roteiro no Foundry VTT 14.360 e registrar os resultados.

## Recuperação do Canvas e dos painéis — PR #206 — versão 1.0.0.208

Executar em Foundry VTT 14 build 360, em mundo descartável e com sessão GM. Esta etapa recupera a ficha a partir da referência funcional 1.0.0.192 e reintegra o editor do Canvas à arquitetura atual. A versão do pacote, por si só, não representa aprovação funcional.

### Preparação

- [ ] Confirmar `game.system.id === "nexus"`, versão carregada `1.0.0.208`, Foundry 14.360 e usuário GM.
- [ ] Registrar os diagnósticos iniciais e erros existentes no console.
- [ ] Criar apenas Actors temporários identificados com prefixo `TESTE CANVAS`.
- [ ] Executar o Testing Bridge conforme `tools/foundry-testing/README.md`, com `FOUNDRY_TEST_WORLD_ID` apontando para o mundo descartável.

### Canvas e grupos

- [ ] Alternar Padrão, Configuração e Aparência; confirmar que o modo Aparência ativa os listeners de edição do Canvas nesta implementação.
- [ ] Criar dois componentes, agrupá-los, mover a seleção com snapping e confirmar que a posição persistiu.
- [ ] Redimensionar a moldura do grupo; confirmar que os componentes internos mantêm posição e dimensões.
- [ ] Duplicar o grupo, verificar IDs novos e desagrupar somente o original.
- [ ] Criar subgrupo com moldura manual e grupo superior; mover o grupo superior por mouse e teclado e confirmar que as molduras manuais e os descendentes acompanham o movimento.
- [ ] Bloquear componentes e grupos; confirmar que bloqueios locais e herdados impedem movimentos diretos e indiretos, inclusive por seleção múltipla e teclado.
- [ ] Arrastar componentes da paleta para o Canvas; confirmar posição, dimensões, snapping e ausência de sobreposição com a prévia da Biblioteca.
- [ ] Fechar e reabrir a ficha; confirmar persistência do layout, da hierarquia e das molduras manuais.

### Painéis, Inspector e Comportamento

- [ ] Abrir Propriedades, Camadas, Comportamento, Aparência, Configurações e Propriedades personalizadas; confirmar seis janelas independentes, sem duplicação.
- [ ] Conferir dimensões de 400 × 600 px e que a Biblioteca Universal continua sendo uma aplicação separada.
- [ ] Selecionar componente individual, grupo unitário, grupo vazio e multisseleção; confirmar que o Inspector apresenta o contexto correto.
- [ ] Recolher/expandir grupos aninhados na árvore de Camadas; confirmar seleção, foco, visibilidade, bloqueio e ordenação.
- [ ] Criar um Fluxo com gatilho, condição e ação; renomear, duplicar e remover elementos; fechar e reabrir a ficha e confirmar persistência.
- [ ] Abrir duas fichas simultaneamente; confirmar isolamento de seleção, painéis, foco e fechamento.

### Encerramento e critérios

- [ ] Confirmar ausência de erros novos no console e de gravações inesperadas em Actors ou layouts.
- [ ] Remover todos os Actors temporários e fechar as janelas abertas.
- [ ] Registrar versão, ambiente, resultado de cada caso e capturas das divergências.

**Gate:** a CI aprovada (118/118 arquivos de teste) valida a suíte automatizada e o empacotamento. Ela não executa o Testing Bridge nem substitui a validação visual/funcional no Foundry real. A PR #206 foi integrada e publicada como 1.0.0.208; este roteiro continua sendo necessário para homologar a recuperação.



## Regressão do histórico e das camadas do Canvas

Executar o cenário Playwright `Canvas: histórico, undo/redo, camadas e vínculos preservam a composição` no mundo descartável. O teste cria uma composição temporária e verifica:
- duplicação com IDs novos e remapeamento dos vínculos internos;
- undo/redo da duplicação, mantendo grupos, vínculos, molduras manuais e `layoutOrigin`;
- reordenação de camadas de um grupo sem separar seus membros, com undo/redo;
- exclusão de um membro, limpeza do vínculo incompleto e restauração correta por undo/redo.

O teste remove o Actor temporário em `finally`. Não executar em Actors de campanha.
