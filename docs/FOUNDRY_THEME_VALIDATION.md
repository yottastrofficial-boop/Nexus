# Validação manual — Temas NEXUS 1.0.0.155

## Catálogo e migração
- [ ] Confirmar que o seletor contém somente Padrão NEXUS, sete temas cromáticos e quatro temas de estilo.
- [ ] Confirmar que presets antigos não aparecem mais no seletor nem na Biblioteca.
- [ ] Confirmar que perfis ativos antigos são normalizados para o padrão NEXUS e que regras/dados de ficha permanecem intactos.
- [ ] Confirmar que a Biblioteca apresenta somente as quatro pilhas tipográficas padrão NEXUS.
- [ ] Confirmar que fontes importadas antigas não aparecem no catálogo.
- [ ] Confirmar que a migração única remove temas salvos e fontes antigas da Biblioteca pessoal e preserva estilos não tipográficos e demais coleções.

## Temas cromáticos
- [ ] Testar Vermelho, Laranja, Amarelo, Verde, Azul, Anil e Violeta em fichas, Biblioteca, Estúdio e superfícies Foundry integradas.
- [ ] Confirmar que somente a paleta muda: hierarquia, espaçamento, geometria e comportamento permanecem equivalentes ao padrão NEXUS.
- [ ] Verificar legibilidade, estados hover/ativo/foco, campos, menus, rolagem, bordas e texto secundário.

## Temas de estilo
- [ ] Fantasia Medieval: conferir tom rústico dourado, serifas e acabamento suave sem prejudicar leitura.
- [ ] Horror Cósmico: conferir verde sombrio e misterioso, mantendo contraste suficiente.
- [ ] Herói: conferir vermelho vibrante, sem contraste excessivo ou brilho agressivo.
- [ ] Cyberpunk: conferir azul futurista, bordas e brilho neon discretos, sem poluição visual.
- [ ] Confirmar que nenhum tema altera fórmulas, dados, rolagens, regras ou comportamento dos componentes.

## CSS e Biblioteca
- [ ] Abrir um tema no Inspector e expandir a amostra CSS; conferir valores coerentes com a paleta.
- [ ] Abrir Estúdio > Personalização avançada; editar CSS escopado e confirmar prévia local.
- [ ] Confirmar rejeição de seletores globais, URLs, imports, código executável e declarações fora da allowlist.
- [ ] Confirmar que cards em grade não exibem `nexus-library-favorite`.
- [ ] Confirmar que a ação de favorito permanece na Lista e no Inspector e que a visão Favoritos continua funcionando.

## Regressão
- [ ] Testar GM e jogador simultaneamente, troca de tema de campanha, preferência pessoal e persistência.
- [ ] Confirmar isolamento de aplicações de terceiros e ausência de erros no console.
- [ ] Registrar versão do NEXUS, build do Foundry, navegador, módulos ativos e capturas dos quatro temas de estilo.

**Aprovação:** não declarar validação visual concluída apenas com CI ou testes de contrato. Todos os itens visuais devem ser verificados em Foundry VTT 14 real.

---
## Regressão 1.0.0.122 — Biblioteca e ficha

- [ ] Testar consultas com frases, qualificadores combinados e exclusões.
- [ ] Confirmar que os subtipos e campos de descrição disponíveis no índice do compêndio são pesquisáveis.
- [ ] Confirmar que compêndios não selecionados ou sem permissão não são consultados.
- [ ] Arrastar Actor de um card da Biblioteca para o diretório de Actors e para o Canvas; confirmar que o destino executa o fluxo nativo.
- [ ] Arrastar Item compatível para a ficha e confirmar que o fluxo nativo da ActorSheetV2 é preservado.
- [ ] Arrastar componente pessoal salvo para o Canvas; confirmar posição, snap da grade e limites.
- [ ] Confirmar que a janela da ficha permanece 800 × 836 px e não redimensiona ao alterar dimensões internas do Canvas.
- [ ] Confirmar que o Canvas maior que a área visível continua acessível por sua viewport.
- [ ] Console sem erros novos.
## Regressão 1.0.0.119 — sidebar nativa e Canvas\n- [ ] Confirmar que NEXUS não altera display, flex-direction, largura ou posicionamento de #sidebar/#sidebar-tabs; Foundry mantém o rail padrão.\n- [ ] Verificar controles reais V14 dentro de menu > li > button[role=tab], com estados hover/ativo sem fundo contínuo do painel.\n- [ ] Confirmar que Canvas ocupa todo o workspace, sem coluna vazia de 72 px.\n- [ ] Limpar seleção e confirmar que o Inspector não continua editando o alvo anterior.\n\n## Regressão 1.0.0.118 — sidebar, foco, Canvas e Estúdio

- [ ] Confirmar que as abas nativas do Foundry continuam fora do conteúdo do painel, em rail vertical próprio, com controles individuais NEXUS.
- [ ] Confirmar que a largura padrão do painel/sidebar do Foundry não foi alterada além do rail nativo.
- [ ] Selecionar componentes distintos e confirmar que Propriedades e Comportamento acompanham sempre o alvo atual.
- [ ] Seleção múltipla e IDs obsoletos não deixam campos apontando para um componente anterior.
- [ ] Abrir/fechar/reabrir os painéis, trocar layout e re-renderizar sem perda de foco.
- [ ] Modo padrão/play usa uma única coluna de Canvas; não há colunas vazias nem grid deslocado.
- [ ] Ficha abre com altura 900 px e o conteúdo inferior permanece acessível; testar redimensionamento.
- [ ] Estúdio abre pelo menu de Configurações e pelo atalho direto, reutilizando a mesma instância.
- [ ] Biblioteca de layouts continua acessível nos rails da ficha.
- [ ] Console sem erros; conferir padding, bordas, rolagem e clipping em conteúdo longo.

# Validação manual — Design System Foundry V14

Este roteiro é o gate funcional da versão 1.0.0.119. CI, pacote ZIP, release e manifesto serão confirmados pelo workflow; isso não substitui a validação manual no Foundry VTT 14 build 360. CI (64/64 scripts e 43/43 testes), pacote ZIP, release e manifesto foram confirmados; isso não substitui a validação em uma instalação real do Foundry VTT 14 build 360, com pelo menos um usuário GM e um usuário jogador conectados simultaneamente.

## Preparação

- [ ] Fazer backup do mundo de teste.
- [ ] Instalar a build de teste do NEXUS sem substituir a instalação principal.
- [ ] Confirmar Foundry VTT 14 build 360 e registrar os módulos ativos.
- [ ] Abrir o mundo com um GM e um jogador em clientes/navegadores separados.
- [ ] Abrir o console dos dois clientes e registrar erros anteriores ao teste.

## Configuração da campanha

- [ ] Como GM, abrir Configurações do jogo e localizar as opções de aparência do NEXUS.
- [ ] Selecionar cada tema disponível e confirmar que a alteração é aplicada sem recarregar.
- [ ] Confirmar que o jogador conectado recebe o tema da campanha.
- [ ] Alterar o tema novamente enquanto o jogador mantém o mundo aberto e confirmar a sincronização.
- [ ] Desativar **Permitir temas individuais** e confirmar que a opção efetiva do jogador passa a ser o tema da campanha.

## Preferências individuais

- [ ] Com a permissão mundial ativada, selecionar **Seguir aparência da campanha**.
- [ ] Selecionar **Padrão original do NEXUS** e confirmar que apenas o cliente atual muda.
- [ ] Selecionar **Minha aparência**, escolher outro tema e confirmar que apenas o cliente atual muda.
- [ ] Alterar o tema da campanha e confirmar que a preferência pessoal continua aplicada.
- [ ] Desativar e reativar a permissão individual; confirmar que a preferência pessoal é preservada e volta a valer quando permitido.
- [ ] Sair e entrar novamente no mundo; confirmar a persistência da preferência individual.

## Estúdio de Aparência

- [ ] Abrir o Estúdio pelo menu de Configurações do Jogo e confirmar que a janela realmente aparece.
- [ ] Abrir o Estúdio novamente pelo atalho direto; confirmar que a mesma instância é reutilizada, sem duplicar janelas.
- [ ] Redimensionar a janela para larguras estreitas e confirmar que o editor continua acessível, sem ficar fora da tela.
- [ ] Clicar em Paleta, Tipografia, Layout e Acessibilidade; confirmar que as seções alternam dentro da mesma janela, sem abrir guias ou janelas do navegador.
- [ ] Confirmar que cada aba expõe corretamente o estado selecionado e que a prévia mostra painel, container, botão com texto, tipografia, input, select, textarea e barra de rolagem.
- [ ] Confirmar que GM pode editar campanha e que jogador pode editar apenas o próprio perfil quando permitido.
- [ ] Alterar preset e nome do perfil; confirmar prévia imediata sem persistência automática.
- [ ] Ajustar as 18 cores, tipografia, tamanhos, densidade, espaçamento, raio e altura dos controles.
- [ ] Confirmar diagnóstico dos quatro pares de contraste e comportamento do modo alto contraste.
- [ ] Ativar redução de movimento e confirmar que transições/animações são reduzidas.
- [ ] Salvar perfil da campanha e confirmar sincronização no cliente do jogador.
- [ ] Salvar perfil pessoal e confirmar que ele não altera a aparência dos outros usuários.
- [ ] Descartar alterações e fechar o Estúdio com rascunho aberto; confirmar restauração da aparência anterior.
- [ ] Exportar e reimportar um perfil JSON válido; confirmar preservação dos valores.
- [ ] Tentar importar arquivo JSON inválido, formato incompatível e arquivo acima de 64 KB; confirmar rejeição segura.
- [ ] Restaurar preset e confirmar que todas as personalizações do rascunho são substituídas.

## Superfícies do Foundry

Inspecionar visualmente estados normal, hover, foco, selecionado, desabilitado e conteúdo longo quando aplicável.

- [ ] Sidebar vertical nativa do Foundry: confirmar orientação, todas as abas nativas e adicionadas por módulos, seleção e rolagem dos painéis.
- [ ] Diretório de Actors, incluindo pastas, entradas, busca e controles.
- [ ] Diretório de Cards.
- [ ] Diretórios de Items, Journals, Playlists, Compêndios, RollTables e Scenes.
- [ ] Navegação de cenas.
- [ ] Controles de canvas.
- [ ] Hotbar: confirmar transparência do fundo externo/action bar, mantendo os 10 slots, páginas, controles e ações de macros.
- [ ] Lista de jogadores: confirmar que a moldura externa está transparente e que todos os jogadores/controles permanecem visíveis e utilizáveis.
- [ ] Ficha NEXUS: confirmar que os botões de layout são controles flutuantes independentes, sem painel lateral atrás deles, e que o botão da Biblioteca continua acessível.
- [ ] Ícones: testar classes nativas do Foundry/Font Awesome com diferentes fontes personalizadas do perfil; confirmar que glifos não viram quadrados nem são substituídos pela fonte de texto.
- [ ] Lista de jogadores.
- [ ] Chat: conferir fundo geral, área de rolagem, cabeçalho e cartões internos sem áreas brancas residuais.
- [ ] Controles de janela: conferir que minimizar, fechar e opções mantêm formato circular e ícones centralizados.
- [ ] Auditoria geral de ícones: verificar sidebar, controles do Canvas, Hotbar, cabeçalhos ApplicationV2, ficha, Biblioteca, Estúdio e painéis; nenhum glifo pode aparecer como quadrado, caractere ausente ou fonte de texto.
- [ ] Janelas ApplicationV2 nativas identificadas pelo sistema.
- [ ] Campos, menus, botões, ícones, bordas, rolagem e textos em cada superfície.

## Temas e compatibilidade visual

- [ ] Testar todos os temas disponíveis, incluindo o tema claro.
- [ ] Confirmar legibilidade e contraste de textos, placeholders, controles e estados ativos.
- [ ] Confirmar que Medieval utiliza sua fonte de preset e Pixel Art utiliza sua fonte de preset.
- [ ] Confirmar que uma fonte explicitamente definida no layout continua tendo precedência local.
- [ ] Verificar que ícones, imagens, miniaturas e indicadores nativos não ficam ocultos ou deformados.
- [ ] Redimensionar a janela e a área do Foundry; verificar overflow e barras de rolagem.
- [ ] Manter fichas NEXUS abertas durante a troca de tema e confirmar que os estilos próprios continuam coerentes.

## Isolamento e regressão

- [ ] Abrir janelas de módulos de terceiros e confirmar que não recebem a classe de tema do NEXUS nem têm sua aparência alterada indevidamente.
- [ ] Testar os módulos usados na campanha, especialmente os que adicionam diretórios ou janelas.
- [ ] Confirmar que nenhuma configuração visual foi gravada em Actor, Item, Token ou Scene.
- [ ] Confirmar que dados, layouts, rolagens, inventário e operações de ficha continuam funcionando.
- [ ] Verificar console dos dois clientes e ausência de erros novos relacionados ao Design System.
- [ ] Repetir a troca de tema após fechar e reabrir diretórios e janelas.

## Regressão 1.0.0.118 — rails e inspetor de componentes

- [ ] Abrir a ficha em modo Aparência e confirmar que o rail esquerdo e o rail direito são irmãos do conteúdo da ficha no DOM, ambos portados para o portal em `document.body`.
- [ ] Confirmar que o rail direito fica fora da borda da ficha e não se torna uma coluna/sidebar interna ao redimensionar ou mover a janela.
- [ ] Confirmar que o rail direito não possui fundo, borda, sombra ou blur de contêiner; Biblioteca, cada layout e Adicionar página têm superfície individual igual aos botões do rail esquerdo.
- [ ] Clicar em cada layout uma vez; confirmar troca de layout e estado ativo. Dar duplo clique; confirmar que o editor de layout abre sem trocar indevidamente de página.
- [ ] Abrir Biblioteca pelo botão flutuante e confirmar que o comando continua funcional.
- [ ] Abrir Propriedades; selecionar componente A e depois B no Canvas. Confirmar que todos os campos e comandos do inspetor passam a editar B.
- [ ] Selecionar múltiplos componentes; confirmar que o alvo individual é invalidado e que campos antigos não alteram A ou B inadvertidamente.
- [ ] Fechar Propriedades e Comportamento; confirmar que o alvo de edição e os atributos de destino obsoletos são limpos.
- [ ] Com Propriedades aberta, clicar em campos, menus e controles do inspetor; confirmar que o foco não muda o componente editado.
- [ ] Re-renderizar a ficha por atualização do Actor; confirmar que a janela flutuante permanece associada à ficha e que a seleção/alvo válidos são preservados.
- [ ] Confirmar ausência de erros no console e testar com mais de uma ficha aberta.

## Resultado

- **Aprovado:** todos os itens aplicáveis foram verificados nos dois clientes, sem regressões.
- **Aprovado com ressalvas:** somente problemas visuais não bloqueadores, documentados com tema, superfície, módulo e captura.
- **Reprovado:** sincronização, persistência, isolamento, legibilidade ou funcionamento de recursos existentes falhou.

Registrar versão/build do NEXUS, versão do Foundry, navegador, módulos ativos, usuário afetado, tema selecionado e evidências de cada falha. Não marcar a PR como pronta para release enquanto houver falha bloqueadora ou itens funcionais não testados.


## Refinamento visual 1.0.0.93

- [ ] Confirmar que todas as aplicações NEXUS (Biblioteca, Estúdio, painéis da ficha e janelas futuras) herdam o shell sem alterar janelas de módulos externos.
- [ ] Abrir Biblioteca pela janela independente e pelo painel da ficha; comparar filtros, cartões, Inspector, estados ativos e rolagem.
- [ ] Redimensionar Biblioteca para largura estreita e confirmar que filtros não ficam cortados nem comprimidos.
- [ ] Abrir duas fichas; confirmar que as ferramentas de aparência e a navegação de layouts permanecem dentro das barras laterais de cada ficha, sem trilhos flutuantes externos.
- [ ] Na ficha, abrir Configurações, Aparência, Propriedades, Organização, Estrutura de dados e Comportamento; confirmar que os painéis aparecem no drawer interno.
- [ ] Sair dos painéis Propriedades/Comportamento e confirmar que a seleção do Canvas é limpa; alternar entre os dois e confirmar que a seleção é preservada.
- [ ] Abrir a Biblioteca pelo botão interno da ficha e confirmar que a Biblioteca Universal recebe o contexto correto.
- [ ] Conferir controles do Canvas, navegação, Hotbar e Players em estados normal, hover, ativo e foco; confirmar que fontes e controles nativos usam os tokens globais, preservando fontes de ícones.
- [ ] Enviar mensagens curtas e longas no Chat; conferir que a área de rolagem, o cabeçalho e o corpo usam a mesma família de tema, com cartões internos elevados e sem áreas brancas residuais.
- [ ] Conferir imagens, GIFs, vídeos, áudio, links e embeds enriquecidos nativos no Chat; validar contenção, tamanho e rolagem.
- [ ] Confirmar que URLs comuns não são convertidas em conteúdo executável e que o NEXUS não injeta scripts de mídia.

## Geometria e navegação — etapa de integração nativa

- [ ] Alterar a altura dos controles no Estúdio (mínimo, padrão e máximo) e confirmar que controles nativos e barras internas da ficha acompanham o perfil.
- [ ] Confirmar que os ícones dos controles laterais permanecem centralizados, proporcionais e sem cortes.
- [ ] Abrir uma cena com nome longo e um mundo com muitas cenas; confirmar rolagem horizontal sem sobreposição ou perda de acesso.
- [ ] Diferenciar visualmente cena visualizada e cena ativa; confirmar que os indicadores nativos de permissão GM continuam legíveis.
- [ ] Redimensionar a viewport para uma largura estreita; confirmar que os controles continuam acessíveis e que as barras internas da ficha rolam sem cobrir o Canvas.
- [ ] Abrir painéis da ficha e confirmar que o drawer interno e a barra de layouts não cobrem o Canvas nem bloqueiam os controles.
- [ ] Testar foco por teclado e `prefers-reduced-motion`.
- [ ] Repetir os testes nos perfis escuro, claro e alto contraste, em cliente GM e jogador.


## Histórico: dock compacto do sidebar — candidata 1.0.0.113

- [ ] Conferir a faixa nativa de abas em uma única linha, sem quebra e sem barra de rolagem horizontal.
- [ ] Confirmar que todas as abas nativas e de módulos continuam acessíveis.
- [ ] Verificar ícones, hover, seleção, foco por teclado e tooltips nativos.
- [ ] Testar alternância de todas as abas, recolhimento e expansão da sidebar.
- [ ] Confirmar que a largura padrão da sidebar e o tamanho do painel de conteúdo permanecem inalterados.
- [ ] Avaliar a precisão dos cliques com a quantidade real de abas e módulos ativos.
- [ ] Registrar captura do Foundry VTT 14 build 360; o teste de contrato CSS não substitui essa validação.


## 1.0.0.120 — itens de validação

- Confirmar seleção única, múltipla e por grupo e a atualização do Inspector.
- Confirmar que Configurações Gerais mantêm contraste legível no tema selecionado.
- Confirmar o Canvas 800 × 800 sem cortes em janelas menores e maiores.
- Confirmar a coluna vertical nativa da sidebar e os controles flutuantes da ficha.
