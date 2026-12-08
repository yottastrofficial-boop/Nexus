# Estratégia de testes do NEXUS

## Objetivo

Complementar as validações estáticas e unitárias do CI com testes funcionais executados em uma instalação real do Foundry VTT 14.

## Camadas

1. **Validação estática (CI):** sintaxe, manifesto, imports, templates, CSS, empacotamento e contratos de regressão.
2. **Testes unitários:** funções puras, migrações, normalização, merge e cálculos sem depender do Foundry.
3. **Testes funcionais locais:** cenários executados em uma instalação real do Foundry, com roteiro manual reproduzível e evidências registradas. Não dependem de Playwright.
4. **Validação manual:** inspeção visual, responsividade, usabilidade e cenários que exigem julgamento humano.

## Preparar homologação da candidata 1.0.0.185

Para testar a branch de recuperação sem Playwright, use o [roteiro de homologação manual no Foundry VTT](FOUNDRY_TEST_HANDOFF_185.md). O CI gera um ZIP de teste como artefato da execução do workflow **Validate NEXUS**; instale-o somente em uma cópia descartável do sistema e teste em um mundo descartável.

O artefato contém o pacote instalável, não é uma release e não altera o manifesto estável. Confirme sempre `game.system.version` no Foundry antes de começar.

## Testing Bridge automatizado opcional

O repositório também mantém o harness local em [tools/foundry-testing](../tools/foundry-testing/README.md). Ele usa Playwright; **não faz parte do caminho manual descrito acima e não será executado nesta homologação**.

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


## Recuperação da ficha 1.0.0.185 — homologação de grupos e Canvas

**Estado:** CI automatizado aprovado; execução funcional no Foundry VTT 14.360 ainda pendente. Executar somente em um mundo descartável com sessão GM. Não usar a campanha principal.

### Preparação
- [ ] Instalar a branch candidata em uma cópia de teste do Foundry VTT 14.360.
- [ ] Registrar a versão NEXUS carregada e confirmar que o mundo é descartável.
- [ ] Criar um Actor temporário do tipo `player-character` e abrir sua ficha.
- [ ] Registrar os dados iniciais de `flags.nexus.layouts` para comparação; não usar Actors reais.

### Hierarquia e reparentamento
- [ ] Criar um grupo raiz, um subgrupo e um segundo nível de subgrupo, cada um com componentes diretos.
- [ ] Reparentar o subgrupo para outro grupo válido; confirmar que os componentes permanecem e a hierarquia é preservada após fechar/reabrir a ficha.
- [ ] Tentar definir o grupo raiz como filho de seu subgrupo ou neto; a operação deve ser recusada sem alterar os dados.
- [ ] Repetir a tentativa por todos os controles de reparentamento disponíveis: Inspector e comando de destino da lista de camadas.
- [ ] Mover um componente para outro grupo e removê-lo do grupo; confirmar que ele não é excluído.
- [ ] Remover o último componente de uma subárvore; somente os grupos que realmente ficarem sem descendentes devem desaparecer.
- [ ] Reordenar membros diretos e subgrupos; confirmar que a ordem persiste após reabrir.

### Composição e geometria
- [ ] Alternar entre Livre, Pilha horizontal, Pilha vertical e Grade; confirmar que dimensões dos componentes não são escaladas.
- [ ] Mover um grupo-pai que contenha subgrupos em layout automático; desativar o layout do pai e confirmar que os subgrupos não retornam à posição anterior.
- [ ] Reaplicar o mesmo layout várias vezes; as posições não devem deslocar progressivamente.
- [ ] Recolher e expandir uma Seção; confirmar que apenas a apresentação muda e que os dados dos descendentes permanecem.
- [ ] Testar foco por teclado e ativação do controle de recolhimento.
- [ ] Confirmar que o modo de jogo não exibe controles ou contornos exclusivos de edição.

### Duplicação, cópia, colagem e exclusão
- [ ] Duplicar uma seleção que contenha grupo e subgrupos completos; todos os IDs devem ser novos e as relações internas preservadas.
- [ ] Duplicar apenas parte dos membros; não deve ser criada uma cópia incompleta do grupo original.
- [ ] Copiar e colar uma subárvore; a raiz colada não deve manter referência ao grupo externo de origem.
- [ ] Excluir um componente de grupo com vários membros; o grupo deve continuar existindo.
- [ ] Excluir o último descendente; a subárvore vazia deve ser removida sem afetar grupos vizinhos.
- [ ] Usar Desfazer/Refazer após cada operação e comparar a hierarquia e as posições.

### Biblioteca e persistência
- [ ] Salvar um grupo aninhado na Biblioteca pessoal e confirmar que a hierarquia completa foi incluída.
- [ ] Fechar a ficha, reabri-la e inserir a composição em outro layout.
- [ ] Confirmar que todos os IDs foram regenerados e referências internas remapeadas.
- [ ] Confirmar que `layoutOrigin` relativo mantém a geometria ao inserir em uma posição diferente.
- [ ] Inserir uma composição antiga sem `_layoutOriginRelative`; suas coordenadas devem continuar sendo interpretadas pelo comportamento legado.
- [ ] Repetir salvar → fechar → reabrir → inserir e confirmar que não há duplicação ou perda de configuração.

### Gestos e ciclo de vida
- [ ] Arrastar e redimensionar componentes; confirmar uma única gravação/histórico por gesto.
- [ ] Cancelar um gesto com Escape/perda de captura quando aplicável; confirmar rollback integral.
- [ ] Fechar a ficha durante um gesto e reabri-la; nenhum movimento parcial deve ser persistido.
- [ ] Abrir duas fichas do mesmo Actor ou de Actors diferentes; confirmar que seleção, painéis e gravações não vazam entre instâncias.
- [ ] Repetir abertura/fechamento de painéis e confirmar ausência de duplicação, listeners repetidos ou foco preso.

### Critérios de aprovação
- [ ] Nenhum ciclo ou referência órfã é criado.
- [ ] IDs e dados do Actor permanecem íntegros.
- [ ] Todas as operações persistem após reabrir a ficha.
- [ ] Nenhum erro novo no console atribuído ao NEXUS.
- [ ] Registrar Foundry/NEXUS, resultado por item e evidências de falha.
- [ ] Remover o Actor temporário e demais dados de teste.

**Bloqueio:** não retirar o Draft nem declarar a recuperação homologada antes de concluir os casos aplicáveis e revisar os dados persistidos.
