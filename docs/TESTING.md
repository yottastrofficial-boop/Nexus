# Estratégia de testes do NEXUS

## Objetivo

Complementar as validações estáticas e unitárias do CI com testes funcionais executados em uma instalação real do Foundry VTT 14.

## Camadas

1. **Validação estática (CI):** sintaxe, manifesto, imports, templates, CSS, empacotamento e contratos de regressão.
2. **Testes unitários:** funções puras, migrações, normalização, merge e cálculos sem depender do Foundry.
3. **Testes funcionais locais:** cenários executados em uma instalação real do Foundry, com roteiro manual reproduzível e evidências registradas. Não dependem de Playwright.
4. **Validação manual:** inspeção visual, responsividade, usabilidade e cenários que exigem julgamento humano.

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


### Importação da Biblioteca para a sidebar nativa — candidata

- [ ] Em mundo descartável e como GM, arrastar Actor, Item, Scene, Journal Entry, Macro, Playlist, RollTable e Cards para suas respectivas abas nativas; cada destino deve criar uma cópia do mesmo tipo, sem substituir a origem.\n- [ ] Soltar um Actor em Cenas, um Item em Atores ou qualquer outro tipo incompatível; deve avisar o tipo aceito e não criar nenhum documento.
- [ ] Repetir soltando diretamente sobre o ícone/aba Cenas na navegação da sidebar e sobre o conteúdo da pasta; ambos os destinos devem importar a mesma cópia sem executar duas vezes.
- [ ] Repetir com uma Scene de compêndio; deve usar a importação nativa do Foundry e gerar um documento do mundo.
- [ ] Arrastar mídia (áudio, vídeo ou imagem) para uma aba de documento nativo; deve recusar sem converter o recurso em Actor, Item ou outro documento indevido.
- [ ] Arrastar vários documentos do mesmo tipo; deve importar cada documento e informar claramente qualquer falha parcial.\n- [ ] Arrastar seleção com tipos misturados; deve recusar o lote inteiro antes de criar documentos.
- [ ] Fechar e reabrir a sidebar durante a sessão; o destino de arrasto não deve acumular listeners.
- [ ] Confirmar que a cena original e seus dados continuam intactos e que a nova cópia aparece na lista de Cenas.

### Cartões universais e transferência entre Foundry, Biblioteca e Ficha — candidata

- [ ] Arrastar um Actor do diretório do Foundry para a Biblioteca; deve surgir um atalho UUID na pasta-alvo sem duplicar o Actor.
- [ ] Arrastar uma Scene e um Journal Entry para a Biblioteca; os atalhos devem abrir os documentos originais e respeitar permissões.
- [ ] Arrastar Actor, Scene, Journal Entry, Playlist e RollTable da Biblioteca para o Canvas; cada conteúdo deve virar o mesmo tipo de Cartão universal.
- [ ] Abrir um Cartão universal de documento Foundry; deve abrir a ficha nativa ou visualizar a Scene, sem criar cópia.
- [ ] Arrastar um Cartão universal do Canvas para a Biblioteca e depois de volta; referência, título, descrição, miniatura e etiquetas devem permanecer.
- [ ] Arrastar um componente ou grupo NEXUS da Biblioteca para o Canvas; o fluxo nativo existente deve continuar inserindo componente/grupo, não um Cartão universal.
- [ ] Arrastar um cartão universal de módulo sem ação de abertura; a ficha deve manter a referência e informar que o provedor ainda não oferece uma ação.
- [ ] Arrastar áudio, vídeo e imagem da Biblioteca para a Ficha; o mesmo Cartão universal deve exibir controles de mídia ou miniatura conforme o formato, sem pré-carregar áudio/vídeo.
- [ ] Revalidar permissões após a referência ser criada; perder acesso ao documento deve produzir aviso, nunca exibir dados em cache como se o acesso continuasse válido.
