## Versão 1.0.0.271 — Estúdio compacto e cascata global

- Integra a PR #337: árvore de componentes simplificada, seletor segmentado de família/componente/variante junto à prévia e indicadores compactos de origem dos valores.
- Reduz o painel de propriedades para 190–220px e remove o cabeçalho redundante da prévia do Button.
- Conecta a cascata System UI aos botões, campos, seletores, painéis, menus e controles globais da barra lateral.
- Mantém o raio como propriedade global personalizável; a altura de botões fica para estudo próprio, distinguindo Button, Icon Button e controles especializados.
- **Validação:** CI pós-merge, construção do ZIP, publicação e sincronização do manifesto pelo workflow oficial.
- **Homologação:** inspeção visual e funcional manual no Foundry VTT 14.360 continua pendente.

## Versão 1.0.0.270 — bancada do Estúdio de Aparência

- Integra a PR #336, com bancada central, visualizador fixo, abas contextuais e navegação por família, componente e variante.
- Consolida restauração de herança, origem explícita das propriedades, prévias temporárias e exportação HTML/CSS baseada na marcação real.
- Mantém os 26 componentes System UI e o schema 8, sem alterar os contratos persistidos.
- **Validação:** workflows da PR aprovados; a CI pós-merge e a publicação do pacote 1.0.0.270 são gates desta etapa. Homologação manual no Foundry VTT 14.360 continua pendente.

## Versão 1.0.0.269 — integração E1–E7 e System UI

- Integra as PRs #330–#335 à `main`, concluindo a sequência E1–E7.
- Acrescenta Accordion, Chip, Avatar e Slider; o catálogo System UI passa a conter 26 componentes.
- Consolida `systemUI` como fonte de aparência e `systemComponentOptions` como configuração comportamental.
- Atualiza os perfis para schema 8, preservando migração e compatibilidade dos dados anteriores.
- **Validação:** a primeira CI pós-merge detectou divergências de versão nos documentos e metadados; a correção e nova execução são gates obrigatórios. Homologação manual no Foundry VTT 14.360 permanece pendente.

## Versão 1.0.0.268 — refinamento e estabilização do Estúdio global

- Consolida o CSS do Estúdio e remove seletores obsoletos sem afetar regras compartilhadas por componentes ativos.
- Divide as prévias dos 22 componentes em templates especializados por família.
- Mantém a edição contextual no painel direito, preserva busca e rolagem do catálogo e restaura a seleção na mesma sessão.
- Melhora nomes acessíveis, relações entre categorias e painéis e estados de seleção; valida a renderização de sete categorias.
- **Validação automatizada:** 197/197 arquivos de teste aprovados nas PRs integradas; a homologação visual e funcional no Foundry VTT 14.360 continua pendente.

## Versão 1.0.0.267 — personalização global e editor seguro da ficha

- Integra o Estúdio global de personalização com catálogo independente de 22 componentes em oito famílias, temas, propriedades visuais e CSS validado, sem misturar o domínio da ficha.
- Aplica opções visuais delimitadas aos controles e superfícies de aplicações NEXUS, preservando estados funcionais e geometrias gerenciadas pelo Foundry.
- Centraliza os sete menus da ficha, padroniza janelas e melhora acessibilidade e navegação por teclado.
- Reorganiza o Inspector por contexto, preservando propriedades existentes e ocultando grupos sem campos aplicáveis.
- Adiciona editor de HTML/CSS seguro por componente, com prévia isolada, validação, desfazer/refazer e fallback para o renderer original.
- Adiciona eventos declarativos com associação opcional a fluxos do motor de interações, sem JavaScript arbitrário.
- Mantém renderers legados compatíveis; o campo de texto recebe opções nativas e a tabela aguarda um modelo persistido de linhas, colunas e células.
- **Validação automatizada:** PR #320 (190/190) e PR #321 (195/195) aprovadas; CI pós-merge executada. A homologação manual no Foundry VTT 14.360 continua pendente e deverá confirmar aparência, foco, persistência, eventos e fallback.

## Versão 1.0.0.266 — biblioteca de componentes e Estúdio de Aparência

- Reorganiza o Estúdio de Aparência em três painéis: componentes, prévia/edição e categorias de personalização, sem abas horizontais.
- Introduz uma biblioteca de componentes funcionais com semântica, apresentação e tema desacoplados; 64 definições semânticas e 62 tipos no runtime independente.
- Adiciona personalização por tipo e por instância, variantes, tamanhos, CSS por categoria e CSS escopado com validação compartilhada.
- Preserva renderizadores especializados de texto e tabela, compatibilidade dos perfis antigos, presets, Biblioteca de Aparências e contratos NEXUS-DESIGN/5 e NEXUS-THEME/1.
- Refina tokens de altura e raio nos menus de Comportamento e Organização.
- **Validação automatizada:** CI de branch aprovada com 189/189 arquivos de teste e construção do pacote.
- **Pendente:** homologação visual e funcional em instalação real do Foundry VTT 14.360. Biblioteca, Propriedades, Estrutura de Dados, Comportamento, Organização, menus de contexto e janelas auxiliares ainda precisam de inspeção.

## Versão 1.0.0.264 — ambiente desktop inspirado em Linux

- Integra cinco perfis visuais para os painéis flutuantes do Editor: Plasma, GNOME, Cinnamon, XFCE e Tiling.
- Adiciona preferências locais independentes para densidade, alinhamento dos títulos, posição dos controles, cantos, sombras e cor de destaque, acessíveis nas configurações nativas do Foundry.
- Implementa minimizar/restaurar, barra de tarefas, maximizar, redimensionamento por bordas e cantos, foco/empilhamento e persistência de geometria por ficha.
- O perfil Tiling permite encaixe em metades e quadrantes próximos às bordas da tela; ainda não redistribui automaticamente todas as janelas nem oferece docking entre elas.
- **Validação:** 181/181 arquivos de teste passaram na PR #317; a validação pós-merge encontrou referências documentais de versão, corrigidas nesta atualização. A CI de publicação está sendo repetida.
- **Pendente:** homologação visual e funcional em instalação real do Foundry VTT 14.360. Testes automatizados não substituem essa etapa.

## Versão estável 1.0.0.263 — padronização e reconstrução dos menus do Editor

- Consolida tokens de cor, geometria e tipografia; padroniza abas, campos, botões, títulos, estados interativos e popups dos menus do Editor e do Estúdio de Aparência.
- Reorganiza os painéis Organização, Configurações, Estrutura de Dados, Comportamento e Aparência Global; consolida o seletor de propriedades e move o bloco histórico do inspector para a fundação dos painéis.
- Remove camadas antigas e regras CSS redundantes comprovadamente sobrescritas; preserva o menu universal compartilhado com Biblioteca e Canvas.
- Inclui contratos de CSS e templates. A branch reportou 179/179 arquivos de teste aprovados e `validate-package` com saída 0; a primeira CI pós-merge apontou apenas referências documentais antigas à versão, agora atualizadas.
- **Estado:** pacote candidato 1.0.0.263 em nova validação/publicação pelo workflow oficial. O manifesto estável só avança após a CI, construção do ZIP e confirmação do asset `nexus.zip`.
- **Pendente:** homologação visual e funcional real no Foundry VTT 14.360, incluindo os seis painéis, popups, temas e a confirmação de que ficha, Canvas e Biblioteca permanecem preservados.
## Auditoria de integração — 17/12/2026

A matriz de PRs, decisões de integração e gates está em [Auditoria de integração e plano de atualização](./INTEGRATION_AUDIT_2026-12-17.md). As PRs #312, #311 e #313 foram integradas por squash na main; as PRs históricas restantes não devem ser integradas em bloco. O manifesto público permanece na última release estável publicada (1.0.0.258), enquanto `system.json` prepara a build 1.0.0.260 para homologação no Foundry VTT 14.360.

## Versão em preparação 1.0.0.261 — limpeza de CSS e consolidação funcional da Biblioteca

- **Concluído e validado por testes automatizados:** remoção de CSS morto e de `!important` comprovadamente anulados, escala tipográfica unificada, favoritos/recentes com regra única, exclusão de pasta consolidada, correções de colar/copiar pastas e lotes de recursos, barra de abas sem duplicação, testes de comportamento com harness de DOM (ver [relatório de consolidação](./NEXUS_LIBRARY_CONSOLIDATION_REPORT_2026-12-19.md)).
- **Estado:** a 1.0.0.260 já foi publicada (2026-12-17) e `manifest.json` aponta para ela. `system.json` declara 1.0.0.261, ainda não publicada.
- **Pendente:** homologação visual e funcional no Foundry VTT 14.360 (Padrão, Steam, Linux, Medieval) com o roteiro do [relatório funcional da Biblioteca](./NEXUS_LIBRARY_FUNCTIONAL_REVIEW_2026-12-18.md). Em seguida, Editor → Ficha → Painéis flutuantes → Chat.

## Versão em preparação 1.0.0.260 — Biblioteca, menus e migração de perícias

- Diagnóstico confirmado: o override de layout adicionado à 1.0.0.258 usava seletores menos específicos que os seletores legados html.nexus-design-system, então não prevalecia na cascata real.
- Corrige os seletores finais com a mesma especificidade do Design System e mantém a distribuição em três áreas: navegação inicial 200px, área de recursos flexível e Inspector inicial 200px.
- Preserva os tokens de largura definidos pela janela ApplicationV2 para que o redimensionamento não seja neutralizado por valores CSS herdados.
- Reorganiza a commandbar, os menus de criação e ações e o menu contextual compartilhado; corrige posicionamento de menus/submenus nos limites da viewport.
- Corrige a clonagem das opções finais mescladas de ApplicationV2 antes da normalização interna de position.
- Inclui testes para cascata CSS, proporções, menus e reprodução de opções congeladas.
- **Estado:** PRs #312, #311 e #313 integradas. A CI pós-merge passou e o workflow construiu `nexus-1.0.0.260`; a publicação foi ignorada e nenhuma release foi criada. `system.json` está em 1.0.0.260; `manifest.json` continua em 1.0.0.258. A homologação visual e funcional no Foundry VTT 14.360 ainda precisa ser executada. Consulte [a matriz de homologação](./FOUNDRY_VALIDATION_1.0.0.260.md).

## 1.0.0.259 — pacote de integração anterior, substituído pela preparação 1.0.0.260

- A linha anterior foi construída como artefato de CI após as integrações, sem publicação de release.
- A referência versionada v1.0.0.259 não deve ser reutilizada para conteúdo adicional.
- A validação funcional no Foundry VTT 14.360 continua pendente.

## 1.0.0.258 — restauração das colunas da Biblioteca e correção dos painéis

- Restaura navegação e Inspector em colunas independentes de aproximadamente 200px; a área de recursos ocupa o espaço restante.
- Sincroniza os tokens históricos e atuais da largura da navegação e normaliza dimensões persistidas fora dos limites suportados.
- Restaura os divisores de redimensionamento entre navegação, recursos e Inspector; em janelas estreitas, o Inspector passa para baixo.
- Corrige a construção de NexusPanelWindow, recriando os padrões congelados de ApplicationV2 como objetos mutáveis.
- Mantém as janelas flutuantes em 400 × 600, sem redimensionamento, até haver um contrato seguro para ApplicationV2.
- CI e construção do pacote são gates obrigatórios; homologação visual e funcional manual no Foundry VTT 14.360 ainda necessária.

## 1.0.0.257 — correção de inicialização e interação da Biblioteca

- Clona profundamente os padrões congelados da aplicação principal antes de mesclar as opções específicas.
- Preserva as configurações originais de ApplicationV2.
- Corrige a barra de comandos para quebrar linhas e não recortar menus suspensos.
- Mantém menus de criação e ações acima do corpo do Explorer.
- Adiciona regressões automatizadas para opções congeladas e overflow dos menus.
- Homologação visual e funcional manual no Foundry VTT 14.360 ainda necessária.

## 1.0.0.256 — restauração do Explorer e correção das janelas

- Reestrutura a Biblioteca com base no Explorer V2 histórico (1.0.0.176).
- Separa as cinco faixas do shell e as grades internas da navegação, recursos e Inspector.
- Mantém o Inspector ao lado dos recursos em desktop e o adapta para baixo em janelas estreitas.
- Corrige o congelamento de opções ao construir janelas ApplicationV2.
- Adiciona regressões automatizadas para layout e inicialização das janelas.
- Homologação manual no Foundry VTT 14.360 pendente.

## 1.0.0.255 — correção estrutural da Biblioteca e padronização dos menus

- Restaura o shell da Biblioteca como grid explícito, removendo a regressão causada pelo override flex-column.
- Mantém navegação, conteúdo e Inspector em colunas adjacentes em desktop.
- Usa painel inferior para o Inspector somente em viewports estreitas.
- Reforça camada, visibilidade e interação dos menus de criação e overflow.
- Preserva grupos de ações horizontais e grades de controles nos menus flutuantes.
- Adiciona contrato automatizado para impedir regressões de layout e interação.
- Homologação visual e funcional manual no Foundry VTT 14.360 ainda necessária.

## 1.0.0.254 — modernização da ficha e consolidação arquitetural

- Moderniza menus e editores com Inspector contextual, busca hierárquica, busca de propriedades e comportamentos e diagnósticos não bloqueantes.
- Torna a sequência de ações explícita e agrega resumos estruturais, conflitos de atalhos e estados de integridade.
- Consolida fronteiras da Biblioteca, serviços de propriedades, runtime de leitura, gravações serializadas e lifecycle da ficha.
- Corrige o Inspector de recursos com prévia visual imediata, persistência serializada e flush em perda de foco/teardown.
- Preserva IDs, aliases, caminhos canônicos, contratos públicos, formatos persistidos e compatibilidade dos layouts.
- PRs #301 e #302 integradas à main; 121/121 arquivos de sintaxe e 127/127 arquivos de teste aprovados; pacote Foundry construído com sucesso.
- Homologação manual no Foundry VTT 14.360 permanece necessária.

## 1.0.0.253 — continuidade das bordas do Canvas

- Detecta intervalos geométricos reais entre bordas, inclusive contatos parciais e junções em T.
- Remove visualmente somente os segmentos compartilhados, preservando as partes não conectadas.
- Mantém a moldura externa do grupo e o destaque individual de seleção.
- Aplica as máscaras na folha CSS base, independentemente da ativação do Design System.
- Testes automatizados e construção do pacote aprovados; homologação manual no Foundry VTT 14.360 ainda necessária.

## 1.0.0.252 — padronização visual e comportamentos

- Introduz tokens visuais compartilhados para menus de ficha, Biblioteca e Estúdio de Aparência, mantendo layouts próprios para cada ferramenta.
- Padroniza hierarquia tipográfica, campos, abas, separadores, agrupamentos, foco e estados vazios.
- Preserva controles compactos e botões acessíveis apenas por ícone.
- Aprimora a criação de comportamentos e a inserção de comportamentos salvos sem alterar o motor ou os dados persistidos.
- CI e construção do pacote Foundry aprovadas; homologação visual e funcional manual no Foundry VTT 14.360 ainda pendente.

## 1.0.0.251 — menus, comportamentos e acessibilidade

- Reorganiza o editor de comportamentos em cartões expansíveis e permite editar propriedade, comparação e valor diretamente.
- Corrige a montagem dos menus contextuais e os atalhos das janelas flutuantes para respeitar o documento/janela de origem.
- Implementa navegação por teclado nas abas do Estúdio de Aparência, incluindo setas e Home/End com foco móvel.
- Amplia a auditoria automatizada dos menus, janelas, editor de comportamentos e contratos de acessibilidade.
- Preserva o motor de execução, os dados persistidos, a arquitetura dos menus e as regras de RPG.
- Release estável v1.0.0.251, asset nexus.zip e sincronização do manifesto confirmados pelo workflow oficial.
- Homologação visual e funcional manual no Foundry VTT 14.360 permanece pendente.

## 1.0.0.250 — Canvas, menus minimalistas e abas da Biblioteca

- Refina contatos geométricos do Canvas, reduz falsos positivos e inclui superfícies de grupos no cálculo.
- Distingue contenção hierárquica de adjacência e mantém o ajuste de cantos no membro que efetivamente toca a superfície.
- Mantém o highlight na cor da borda existente, sem contorno externo, halo ou sombra.
- Padroniza as sete janelas de ferramentas com dimensão-base de 400 × 600 px e limites de viewport.
- Corrige rolagem e adapta a Biblioteca compacta; abas horizontais recebem sublinhado ativo e foco visível.
- Preserva serviços, busca, filtros, persistência e dados existentes.
- CI, testes, construção do pacote, publicação e sincronização do manifesto são gates do workflow oficial.
- Homologação visual e funcional manual no Foundry VTT 14.360 permanece pendente.

## 1.0.0.249 — cantos conectados e seleção sem contorno externo

- Corrige cantos de componentes em contato por borda, junção em T e encontro canto-a-canto.
- Consolida os overrides de raio no final da folha de estilos.
- Highlight passa a substituir a cor da borda normal, sem outline, halo ou sombra externa.
- Adiciona testes automatizados de geometria e contrato CSS.
- Homologação manual no Foundry VTT 14.360 permanece pendente.

## 1.0.0.248 — grupos sem resize e menus padronizados

- Remove alças e gestos de redimensionamento dos grupos, mantendo seleção e movimentação.
- Preserva o resize individual dos componentes e a geometria/hierarquia persistidas.
- Uniformiza os menus contextuais e os controles laterais; remove divisórias decorativas.
- Publicação estável depende da CI, pacote ZIP e sincronização automática do manifesto.
- Homologação manual no Foundry VTT 14.360 permanece pendente.

## 1.0.0.247 — navegação lateral do Canvas (publicada)

- Reorganiza os sete destinos da barra esquerda em três grupos: Editor e aparência; Estrutura e comportamento; Biblioteca.
- Mantém a ficha como Canvas independente, sem menus gerais ou barra superior própria.
- Preserva a navegação de páginas/layouts na barra direita e os sete destinos existentes.
- Aprimora dimensões, estados ativos, foco visível e acessibilidade dos controles.
- Release `v1.0.0.247`, asset `nexus.zip` e sincronização do manifesto estável confirmados pelo workflow oficial.
- Homologação manual no Foundry VTT 14.360 permanece pendente.

## 1.0.0.246 — integridade estrutural e gestos do Canvas (publicada)

- Cópia, colagem e duplicação preservam subárvores completas, grupos vazios, referências internas e quadros fixos.
- O histórico limpa a seleção estrutural antes da nova renderização.
- Gestos são vinculados ao ponteiro de origem; cancelamentos restauram cartões, quadros de grupos e origens de layout sem persistir alterações parciais.
- CI, construção do pacote, release `v1.0.0.246`, asset `nexus.zip` e sincronização do manifesto estável foram confirmados pelo workflow oficial.
- Homologação manual no Foundry VTT 14.360 permanece pendente.

## 1.0.0.245 — hierarquia visual e painel de camadas do Canvas (publicada)

- A ordem visual passa a derivar de `rootOrder` e `childOrder`, com reordenação contextual entre irmãos e movimentação de grupos como subárvores.
- O arrastar e soltar usa transações estruturais para inserir nós antes/depois de irmãos ou dentro de grupos; layouts antigos recuperam sua ordem a partir de `z` e `stackOrder`, incluindo os padrões zero legados.
- Operações estruturais recusam identidades duplicadas, propriedade duplicada de componentes e ciclos, preservando dados ambíguos sem tentar reescrevê-los.
- O painel Organização recebe controles de ordenação, ícones e estados herdados mais claros; controles locais sem efeito são desabilitados quando a restrição vem exclusivamente de um ancestral.
- A borda dos componentes agrupados herda a cor do grupo quando não há personalização individual explícita.
- A release estável `v1.0.0.245` foi publicada; o workflow oficial confirmou o ZIP `nexus.zip` e sincronizou o manifesto estável.
- Homologação manual no Foundry VTT 14.360 permanece pendente; CI não substitui o teste funcional/visual no cliente.

## 1.0.0.244 — agrupamento hierárquico e menu Adicionar do Canvas

- Normaliza a seleção completa de descendentes como seleção da unidade estrutural do grupo.
- Permite agrupar grupos irmãos completos em um novo grupo-pai, preservando os subgrupos existentes.
- Mantém seleções parciais no nível dos componentes e evita reparentamento duplicado entre ancestrais e descendentes.
- Adiciona **Adicionar card** e **Adicionar grupo** ao painel Organização.
- CI e pacote aprovados; homologação manual no Foundry VTT 14.360 pendente.

## 1.0.0.243 — preservação da seleção em painéis flutuantes

- O listener global não limpa a seleção ao receber `pointerdown` dentro de uma janela ApplicationV2 ou menu de contexto pertencente à mesma ficha.
- O menu de contexto do Canvas carrega a identidade da ficha proprietária mesmo sendo anexado ao `document.body`.
- Controles flutuantes e contextuais, incluindo Agrupar seleção, recebem a seleção atual antes de executar sua ação.
- Regressão automatizada, CI, construção do pacote, release v1.0.0.243, asset `nexus.zip` e sincronização do manifesto concluídos; homologação manual no Foundry VTT 14.360 pendente.

## 1.0.0.242 — transações estruturais de movimentação e desagrupamento

- Move seleções mistas de grupos e componentes por uma transação estrutural única.
- Atualiza a ordem dos irmãos nos pais de origem e destino, além de `rootOrder`.
- Desagrupa grupos preservando a ordem original, inclusive em hierarquias com níveis intermediários não selecionados.
- Regressões para ciclos, movimentos em lote e desagrupamento aninhado; validação automatizada, construção do pacote, release v1.0.0.242, asset `nexus.zip` e sincronização do manifesto concluídos; homologação manual no Foundry VTT 14.360 pendente.

## 1.0.0.241 — seleção estrutural de grupos vazios e múltiplos

- Mantém grupos vazios selecionáveis na árvore, mesmo sem componentes descendentes.
- Preserva seleção aditiva de vários grupos com Ctrl/Cmd na árvore e no Canvas.
- Mantém a identidade dos grupos no estado de interação e a encaminha à transação estrutural de agrupamento.
- CI, regressões automatizadas, construção do pacote, release v1.0.0.241, asset `nexus.zip` e sincronização do manifesto concluídos; homologação manual no Foundry VTT 14.360 pendente.

## 1.0.0.240 — integridade da criação de grupos do Canvas

- Corrige o agrupamento misto de grupos e componentes, inclusive grupo vazio com componente solto.
- A operação preserva subárvores e atualiza `rootOrder`/`childOrder` sem deixar referências antigas nos pais de origem.
- A execução do workflow falhou nos contratos de sincronização de versão/manifesto antes da construção do pacote; a publicação não foi confirmada. Homologação manual no Foundry VTT 14.360 pendente.

## 1.0.0.239 — correção do comando Novo grupo

- Corrige a identificação da ficha proprietária na janela ApplicationV2 independente do painel Organização.
- A janela flutuante expõe `data-nexus-floating-for`, permitindo que o listener delegado reconheça os controles portados.
- Teste de regressão, CI e construção do pacote aprovados; homologação manual no Foundry VTT 14.360 pendente.


## Em andamento — correção do comando Novo grupo (candidata 1.0.0.238)

- A candidata corrige o acionamento do botão de criação de grupos por listener delegado, incluindo controles portados para fora da raiz DOM original da ficha.
- Evita acionamentos simultâneos e apresenta notificações quando a criação falha.
- A suíte de regressão e a construção do pacote ainda estão em validação nesta candidata.
- A versão estável publicada permanece 1.0.0.237; o manifesto só será atualizado após a publicação e confirmação do asset `nexus.zip`.
- A homologação funcional e visual no Foundry VTT 14.360 continua pendente.

## Em andamento — homologação manual da versão estável 1.0.0.237: nova hierarquia organizacional do Canvas

- A primeira etapa introduz uma árvore mista de grupos, subgrupos e componentes, com ordenação persistida por `rootOrder` e `childOrder`.
- A árvore permite grupos vazios, componentes soltos, criação de subgrupos e movimentação antes/depois/dentro de grupos pela árvore de camadas.
- A ordem mista também é respeitada pelos layouts automáticos e as referências tipadas são remapeadas na importação de layouts.
- A CI automatizada ainda precisa ser concluída nesta revisão. A homologação manual no Foundry VTT 14.360 permanece pendente.
- A versão estável 1.0.0.237 foi publicada; o manifesto e o asset `nexus.zip` foram sincronizados. A homologação manual no Foundry VTT 14.360 permanece pendente.

## Em andamento — homologação manual da versão estável 1.0.0.236

- A versão 1.0.0.236 corrige a criação de grupos a partir de componentes selecionados, inclusive quando todos pertencem a um grupo existente, e restaura o destaque visível da borda dos componentes selecionados.
- A CI, os testes automatizados, a construção do pacote, a release v1.0.0.236, o asset `nexus.zip` e a sincronização do manifesto foram confirmados pelo workflow oficial.
- A validação funcional e visual no Foundry VTT 14.360 continua pendente. O próximo gate é testar agrupamento aninhado, destaque de seleção, movimentação, desagrupamento, persistência e Undo/Redo.
- O manifesto estável aponta para 1.0.0.236. A compatibilidade verificada permanece Foundry VTT 14.360.

## Em andamento — homologação da versão 1.0.0.235

- A 1.0.0.235 consolida a resolução de bloqueio/ocultação próprios e herdados em grupos e componentes, apresenta o estado efetivo na árvore de camadas, aplica-o às superfícies de grupos aninhados e limpa estados transitórios em caminhos de seleção sem gesto.
- A CI, a construção do pacote, a release v1.0.0.235, o asset `nexus.zip` e a sincronização do manifesto foram confirmados; a homologação funcional e visual no Foundry VTT 14.360 continua pendente.
- A integração de containers DOM permanece fora do renderer de produção. Os componentes continuam como filhos diretos do Canvas; não há migração de layouts persistidos.
- O manifesto estável aponta para 1.0.0.235.

## Em andamento — revisão estrutural dos grupos do Canvas

- Alinhar a normalização persistida, a hierarquia em memória e a validação de reparentamento para que a primeira definição válida de um ID duplicado prevaleça.
- Adicionar regressões para impedir que IDs repetidos criem nós duplicados ou alterem relações pai-filho; rejeitar reparentamento e troca de proprietário quando a coleção de grupos estiver ambígua, sem mutar os dados recebidos.
- Manter o renderer estável sem reparentagem de componentes. A experiência anterior de containers DOM aninhados foi revertida na 1.0.0.232 após regressões de cards; uma nova tentativa depende de revisão integrada de coordenadas, seleção, gestos, listeners, ordenação e persistência.
- Corrigir movimento por teclado para respeitar bloqueio/visibilidade; preservar subgrupos ao desagrupar um grupo explicitamente selecionado; evitar entradas de histórico em reparentamentos inválidos; reparentamento em lote move apenas raízes selecionadas e preserva descendentes. Integrado à main na versão 1.0.0.234: reordenar grupos irmãos na coleção, manter a sequência dos membros diretos coerente com a pilha visual, expandir operações de camada para a subárvore proprietária, preservar reordenações na mesclagem de snapshots, evitar histórico em no-ops e serializar Undo/Redo diante de gravações pendentes. A homologação no Foundry VTT 14.360 continua pendente. A integração DOM permanece condicionada à homologação.
- Homologação manual continua necessária no Foundry VTT 14.360; testes automatizados não substituem essa validação.

## 1.0.0.234 — Modernização hierárquica, interações e ordenação do Canvas

- Integra as PRs #262, #263 e #264 na `main`, preservando a cadeia de dependências.
- Consolida integridade de IDs e relações pai-filho, operações transacionais de reparentamento e preservação de subgrupos.
- Alinha ordem estrutural, sequência de membros e empilhamento visual sem alterar o renderer plano de produção.
- Preserva reordenações nos snapshots e serializa Undo/Redo diante de gravações pendentes.
- **Validação automatizada:** workflows aprovados; pacote Foundry construído, release v1.0.0.234 publicada e asset `nexus.zip` confirmado; manifesto sincronizado.
- **Homologação:** pendente no Foundry VTT 14.360. Testar persistência, reordenação, operações de camada em grupos aninhados e Undo/Redo.

## 1.0.0.233 — Protótipo isolado de containers DOM para homologação

- Integra na main o protótipo reversível da Fase 3, sem conectá-lo ao renderer da ficha de produção.
- Mantém o renderer estável da 1.0.0.232 como comportamento padrão; nenhuma migração de dados é executada.
- Inclui plano de árvore, montagem experimental de wrappers aninhados e funções para restaurar o Canvas plano.
- **Validação automatizada:** a primeira execução da CI nesta candidata identificou documentação de versão desatualizada; corrigir e repetir antes de publicar o pacote.
- **Homologação:** testar no Foundry VTT 14.360 coordenadas, stacking, seleção, hit-testing, foco, hidden/locked, rerender e restauração. A integração definitiva depende desse teste.

## 1.0.0.232 — Hotfix de renderização dos componentes do Canvas

- Reverte a reparentagem dos componentes em wrappers DOM, que causou cards ausentes/intermitentes.
- Restaura os componentes como filhos diretos do Canvas e mantém as superfícies de grupo separadas.
- Remove os estilos experimentais de containers DOM do manifesto.
- **Validação automatizada:** em execução; a suíte deve impedir futuras reparentagens pelo renderer de grupos.
- **Homologação:** testar a ficha no Foundry VTT 14.360 após a publicação.

## 1.0.0.230 — Correções integradas dos grupos do Canvas

- Normaliza os modos de interação do Canvas e conecta o gesto de movimentação coletiva à superfície do grupo.
- Unifica a renderização das superfícies entre edição e jogo.
- Mantém limites derivados fora dos dados persistidos e calcula alinhamentos pela geometria atual dos membros.
- Preserva cores configuradas de grupos e componentes e inclui membros agrupados no cálculo de contatos e cantos.
- **Validação automatizada:** em execução após correção da URL do pacote.
- **Homologação:** disponibilizar para teste no Foundry VTT 14.360; ainda não realizada.

## 1.0.0.229 — Estabilidade da hierarquia e renderização dos grupos aninhados

- Remove a leitura de layouts brutos na inicialização das interações, preservando o resultado de `_normalizeLayout()`.
- Faz a hierarquia em memória preservar a primeira ocorrência de IDs duplicados, em linha com o contrato de normalização persistida.
- Mantém as superfícies de grupo na mesma camada de fundo e usa a hierarquia para determinar a ordem de pintura.
- Resolve as raízes das composições por relação de pai, não pela posição do grupo no array, inclusive na colagem.
- **Validação automatizada:** workflows, regressões e construção do pacote aprovados.
- **Homologação:** testar no Foundry VTT 14.360; permanece pendente.

## 1.0.0.227 — Preservação da seleção múltipla no menu contextual de grupos

- O menu contextual mantém grupos completos e componentes avulsos quando aberto sobre um grupo já selecionado.
- Um alvo fora da seleção substitui a seleção anterior; grupos incompletos são descartados.
- Testes comportamentais cobrem preservação, substituição e alvos inválidos.
- A homologação no Foundry VTT 14.360 permanece pendente.

## 1.0.0.226 — Preservação da hierarquia em agrupamento misto

- Preserva IDs de grupos explicitamente selecionados durante seleção múltipla de componentes.
- Mantém grupos como contêineres ao agrupar seleção mista, sem achatar seus descendentes.
- Teste automatizado cobre retenção e descarte contextual da seleção explícita.
- **Homologação:** validar seleção, agrupamento/desagrupamento misto e persistência no Foundry VTT 14.360.

## 1.0.0.225 — Hierarquia visual contextual de grupos aninhados

- Oculta as bordas internas dos componentes membros por padrão, mantendo visíveis as superfícies externas dos grupos.
- Ao selecionar um componente, revela apenas os componentes diretamente pertencentes ao mesmo grupo.
- Ao selecionar um grupo, destaca seus componentes diretos sem atravessar os limites de subgrupos.
- Preserva fundos e bordas próprios das superfícies aninhadas e personalizações individuais explícitas.
- **Distribuição:** candidata; depende da CI, construção do pacote, release e sincronização do manifesto.
- **Homologação:** testar no Foundry VTT 14.360 com três níveis de grupos, seleção contextual, agrupamento, desagrupamento e persistência.

## 1.0.0.224 — Correções de bordas e grupos do Canvas

- Mantém as bordas próprias de ambos os componentes em contatos, sem ocultação de lados ou gradientes de reconstrução.
- Preserva cores configuradas de componentes e grupos nos estados de seleção.
- Corrige a disponibilidade e o alvo do comando Desagrupar em grupos aninhados, usando uma captura explícita da seleção.
- Restaura o destaque de foco da busca da Biblioteca.
- **Distribuição:** candidata; depende da CI, construção do pacote, release e sincronização do manifesto.
- **Homologação:** testar no Foundry VTT 14.360, incluindo agrupamento misto, grupos aninhados, desagrupamento, movimentação, redimensionamento e persistência.

## 1.0.0.223 — Revisão estrutural do Canvas

- Preserva divisórias internas entre cards agrupados e evita bordas duplicadas nas junções.
- Evita feedback do observador de estilo durante o cálculo das bordas responsivas.
- Usa relações hierárquicas normalizadas na renderização das superfícies.
- Estende o tema de containers às superfícies de grupos e aos componentes internos, preservando personalizações individuais.
- Mantém os modos de layout internos integrados ao processo de normalização e atualiza os testes de regressão.
- **Distribuição:** candidata; aguarda CI, pacote, release e sincronização do manifesto.
- **Homologação:** testar no Foundry VTT 14.360 antes de promover estabilidade funcional.

## 1.0.0.222 — Agrupamento e contatos simétricos do Canvas

- Corrige a captura contextual da seleção e inclui descendentes dos grupos.
- Valida a hierarquia antes de persistir e registrar o histórico.
- Preserva subgrupos e cria moldura persistente para a composição.
- Avalia contatos e cantos de ambos os componentes, incluindo as quatro diagonais.
- **Distribuição:** release `v1.0.0.222`, asset `nexus.zip` e manifesto estável confirmados pelo workflow 48393848191.
- **Homologação:** ainda requer testes manuais no Foundry VTT 14.360.

## 1.0.0.220 — Revisão estrutural do Canvas

- Corrige a direção dos contatos: somente o componente receptor ajusta os cantos, enquanto o componente de referência preserva os cantos externos.
- Representa contatos parciais por intervalos e segmentos de borda, sem ocultar trechos expostos.
- Reforça o destaque de seleção de componentes independentes e a consistência de bordas de grupos em Padrão e Edição.
- Separa a seleção explícita de grupos da seleção individual de componentes nos menus contextuais.
- **Distribuição:** release `v1.0.0.220`, asset `nexus.zip` e manifesto estável 1.0.0.220 confirmados pelo workflow 48317384791.
- **Validação manual:** pendente no Foundry VTT 14.360; conferir agrupamentos independentes/mistos, desagrupamento, grupos aninhados e amostragem nos dois modos.
- **Checkpoint funcional:** não promovido; aguarda homologação no cliente real.

## 1.0.0.218 — Correções de seleção, agrupamentos e cantos conectados do Canvas

- Centraliza a seleção explícita de grupos e preserva seleção múltipla, sem promover automaticamente um grupo quando todos os seus componentes são selecionados individualmente.
- Descarta IDs de grupos obsoletos e sincroniza a seleção durante mudanças de layout e restauração de histórico.
- Corrige a sincronização visual ao clicar em componentes, alternar grupos e iniciar seleção por área.
- Reforça a precedência CSS dos cantos conectados em componentes agrupados com bordas personalizadas.
- **CI e pacote:** validação automatizada, regressões e construção/verificação do ZIP aprovadas no workflow 48219337194; artefato `nexus-1.0.0.218` gerado na `main`.
- **Validação manual:** pendente no Foundry VTT 14.360; testar seleção por clique/arrasto, agrupamento, seleção múltipla, desagrupamento e cantos/bordas conectados.
- **Checkpoint funcional:** não promovido; aguarda homologação no cliente real.

## 1.0.0.217 — Estabilização de seleção, grupos e geometria do Canvas

- Associa cada gesto ao ponteiro de origem e protege movimentos, conclusão e cancelamento contra eventos de outros ponteiros.
- Aplica a posição final do ponteiro antes de salvar; perda inesperada de captura cancela e restaura a operação.
- Corrige a resolução do nível de grupo a desagrupar, preservando composições aninhadas quando a seleção é explícita ou parcial.
- Atualiza os cantos e contatos conectados durante movimentos por ponteiro e teclado, com agendamento limitado a um quadro por vez.
- **CI e pacote:** workflows de validação, regressões e construção/verificação do ZIP aprovados na candidata integrada pela PR #226.
- **Validação manual:** pendente no Foundry VTT 14.360; testar seleção simples/aditiva/por arraste, movimento e resize, cancelamento/perda de captura, desagrupamento de grupos aninhados, contatos parciais e navegação por teclado.
- **Checkpoint funcional:** não promovido; a publicação da build não substitui a homologação no cliente real.

## 1.0.0.216 — Revisão integral de seleção e geometria do Canvas

- Inclui cards e superfícies de grupos no mesmo cálculo de contato geométrico.
- Mantém arredondados os cantos que não participam de uma junção, inclusive em contatos parciais.
- Separa a seleção de um quadro da seleção individual de seus componentes.
- Oculta bordas internas sem seleção; destaca o componente selecionado e os limites dos irmãos relacionados.
- Consolida regras CSS conflitantes e amplia testes de regressão para geometria mista e estados de seleção.
- **CI e pacote:** gates obrigatórios do workflow oficial antes da publicação.
- **Validação manual:** pendente no Foundry VTT 14.360; conferir grupos aninhados, seleção simples/múltipla, quadros adjacentes, contatos parciais e componentes com bordas personalizadas.

## 1.0.0.215 — Estabilidade de atualização e interação no Canvas

- Reutiliza superfícies de grupo entre atualizações para evitar reconstrução visual desnecessária.
- Evita reescrever textos e reconstruir mídias/prévias quando os valores renderizados permanecem iguais.
- Resolve cards pela posição real do ponteiro quando overlays interceptam o evento.
- Inclui membros de grupos no cálculo de cantos conectados e mantém suas bordas individuais visíveis.
- Preserva largura de borda constante entre estados selecionado e não selecionado.
- **CI e pacote:** aprovados pelo workflow oficial.
- **Validação manual:** pendente no Foundry VTT 14.360, incluindo seleção de cards agrupados e não agrupados, atualização de valores e junções de bordas.

## 1.0.0.214 — Geometria estável da seleção no Canvas

- Reserva a mesma borda nos membros de grupo selecionados e não selecionados.
- Faz o destaque de seleção alterar somente a cor da borda, sem adicionar espessura, outline ou halo externo.
- Preserva os overrides individuais de borda e fundo.
- Adiciona teste de regressão que verifica a caixa de layout e o espaço interno do componente.
- Critério de validação: selecionar e desselecionar não pode alterar dimensões, posição ou conteúdo; a aparência deve permanecer consistente com a prévia.

**Integração:** PR #218 incorporada à `main`. **CI:** 98/98 arquivos de script e 91/91 arquivos de teste aprovados; pacote Foundry construído com sucesso. **Validação manual:** pendente no Foundry VTT 14.360, com componentes agrupados e não agrupados, temas, bordas personalizadas e alternância repetida de seleção.

## 1.0.0.213 — Revisão estrutural do Canvas, temas e grupos (publicada)

- Consolida a montagem das superfícies de grupo em um único renderer compartilhado entre a renderização inicial e o controlador de gestos.
- Normaliza wrappers de grupos legados para a estrutura atual, mantendo componentes como filhos diretos do Canvas.
- Usa bordas e cantos reais para redimensionar grupos, sem botões/alças visuais; redimensionar o quadro não escala seus componentes.
- Diferencia seleção explícita de grupos da seleção individual de cards e preserva o nível correto ao criar subgrupos.
- Calcula os novos quadros pela geometria canônica, incluindo quadros manuais de subgrupos.
- Faz pointercancel reverter a geometria e o estado de histórico da interação interrompida.
- Faz cards e superfícies de grupo herdarem as categorias visuais do tema; exceções explícitas por card e componentes especiais são preservadas.
- Mantém o destaque de seleção na borda real, sem recolorir o fundo ou criar contorno externo.
- Arrastar cards para fora da ficha, para chat/Biblioteca, permanece uma ideia futura; não faz parte desta revisão.

**Integração:** PR #217 incorporada à `main`. **Publicação:** versão 1.0.0.213 publicada com ZIP confirmado e manifesto sincronizado. **Validação manual:** necessária no Foundry VTT 14.360, especialmente para resize, subgrupos, cancelamento de gestos e alternância de temas.

## 1.0.0.212 — Build anterior de teste da ficha Canvas

- Integra as correções de geometria, hierarquia, composição, transferência e persistência da ficha/Canvas.
- Prepara uma build específica para validação manual no Foundry VTT 14.360.
- CI e empacotamento precisam passar; a validação funcional/visual continua manual e não é promovida automaticamente a checkpoint.


- Restaura a árvore completa da 1.0.0.185 como base de trabalho.
- Atualiza a versão do pacote e do manifesto para 1.0.0.211.
- Retoma o desenvolvimento a partir desta referência, sem incorporar as alterações posteriores.
- A homologação funcional e visual no Foundry VTT 14.360 permanece necessária.

## 1.0.0.185 — Correções de interação e estados visuais (candidata)

- Torna clicável a superfície livre das abas da Biblioteca sem misturar as ações de seleção e fechamento.
- Limita o estilo genérico de seleção a controles interativos explícitos.
- Acrescenta testes de regressão e auditoria corretiva.
- CI e empacotamento em validação; a publicação depende da inspeção visual e funcional no Foundry VTT 14.360.

## 1.0.0.184 — Estabilização estrutural da Biblioteca e do Editor (em preparação)

- Recupera uma aba válida ao reabrir a Biblioteca após fechar sua última aba.
- Elimina janelas destacadas vazias restauradas de sessões antigas e serializa o fechamento completo da ApplicationV2.
- Expande a área clicável das abas, separa o X circular e revisa o foco/seleção.
- Reorganiza Geral, Propriedades e o botão de criação de fluxo.
- Testes automatizados e validação visual no Foundry VTT 14.360 ainda pendentes.

## 1.0.0.184 — Estabilização estrutural da Biblioteca e do Editor (em preparação)

- Recupera uma aba válida ao reabrir a Biblioteca após fechar sua última aba.
- Elimina janelas destacadas vazias restauradas de sessões antigas e serializa o fechamento completo da ApplicationV2.
- Expande a área clicável das abas, separa o X circular e revisa o foco/seleção.
- Reorganiza Geral, Propriedades e o botão de criação de fluxo.
- Testes automatizados e validação visual no Foundry VTT 14.360 ainda pendentes.

## 1.0.0.183 — Estabilização da Biblioteca, fluxos e Canvas (publicada)

- Normaliza estados da Biblioteca, protege filtros de compêndios e unifica a abertura da janela ApplicationV2.
- Corrige a interação dos controles de abas, reforça o contraste do Canvas e amplia o menu contextual.
- Adiciona testes de regressão para a criação de fluxos de interação.
- Prepara a futura consolidação dos sete menus laterais em Workspace e Inspector contextual, sem remover os painéis existentes.
- CI, pacote, release e manifesto estável foram aprovados pelo workflow oficial. A validação visual/funcional no Foundry VTT 14.360 permanece manual.

## 1.0.0.182 — Refatoração visual dos painéis flutuantes (candidata)

- Habilita redimensionamento dos painéis ApplicationV2, com limites mínimos aplicados por CSS.
- Adiciona uma camada visual compartilhada para cabeçalhos, superfícies, conteúdo, tipografia, foco e responsividade.
- Preserva os módulos de conteúdo, os listeners e o ciclo de vida dos painéis existentes.
- A consolidação dos sete destinos em Workspace/Inspector contextual permanece como etapa posterior, após validação desta base.
- CI e pacote são gates obrigatórios; a validação visual/funcional no Foundry VTT 14.360 permanece manual.

## 1.0.0.181 — Estabilização da ficha, Biblioteca e Workspace (publicada)

- Serializa operações concorrentes de abertura, renderização, fechamento e transferência de janelas.
- Protege a identidade das aplicações e dos adaptadores por janela lógica.
- Corrige operações do Inspector em seleção múltipla e preserva o alvo persistente válido.
- Reforça feedback e validação dos editores de interação.
- Adiciona testes de regressão para concorrência, fechamento, transferência e estado do Inspector.
- CI e pacote foram aprovados no HEAD integrado, e a release/manifesto foram publicados pelo workflow oficial. A validação visual/funcional no Foundry VTT 14.360 permanece manual.

## 1.0.0.180 — Inspector, foco e ciclo de vida da Biblioteca (candidata)

- Preserva o alvo do Inspector, separando seleção visual e componente inspecionado.
- Centraliza a camada dos controles flutuantes no painel focado e aplica tokens aos painéis portaled.
- Fecha a Biblioteca ao encerrar sua última guia e ao transferir/destacar a última guia, sem janela vazia duplicada.
- Remove reticências individuais das guias, mantém ações por clique direito, amplia a área clicável e move a pesquisa para a commandbar.
- Atualiza contratos automatizados, changelog, README, system.json e manifest.json. CI e pacote precisam passar antes da integração; validação no Foundry VTT 14.360 permanece manual.

## Atualização publicada — 1.0.0.178

A versão 1.0.0.178 está publicada. Consolida o ciclo de vida da Biblioteca em Modelos Base, Compartilhados, Referências, Instâncias e Derivações Independentes; inclui migração do Library Store para schema 4, backup NEXUS-LIBRARY/4, importação Foundry por modo e criação de Actors jogáveis independentes a partir de modelos. A validação manual no Foundry VTT 14 permanece pendente.

Release: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.178

## 1.0.0.177 — Biblioteca Explorer (publicada)

- Separa Pop-Out pelo menu de janela de Detach por arraste da guia para fora.
- Move o rodapé de operação para baixo dos painéis e remove resumo e Nova pasta.
- Ajusta alinhamento e recuo da árvore, reduzindo a perda de espaço em níveis profundos.
- Ajusta a geometria do Grid para redimensionamento vertical.
- CI, pacote nexus.zip, release e sincronização do manifesto foram concluídos pelo workflow oficial.
- Validação manual no Foundry VTT 14.360 continua pendente.

## 1.0.0.176 — Biblioteca Explorer V2 e Workspace multi-janela (publicada)

- Introduz Tree Model e renderer acessível com navegação por teclado.
- Extrai seleção múltipla e mantém estado de navegação, expansão, seleção e histórico independente por guia.
- Implementa Workspace Core, adapter da Biblioteca, coordenação de ApplicationV2 e persistência/restauração de sessões.
- Adiciona transferência entre janelas, destaque/reanexação, agrupamento, fixação e recuperação de guias ao fechar janelas.
- Restauração de sessão valida a propriedade e a ordem das guias antes de alterar o estado em memória.
- Mantém compatibilidade do Store e das flags legadas; a consolidação ampla de CSS e a extração de Inspector/renderers/comandos continuam planejadas.
- CI: 297 testes aprovados, 0 falhas, 77/77 arquivos de teste e 90/90 arquivos JavaScript verificados. Pacote, release e manifesto sincronizados.
- Release: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.176. Validação funcional no Foundry VTT 14 build 360 permanece manual; o checkpoint funcional não é promovido por CI.
## 1.0.0.175 — Correções de prévia e geometria do Canvas (candidata)

- Usa as dimensões canônicas dos componentes para a prévia e a inserção definitiva no Canvas.
- Unifica centralização no cursor, snapping e limites, com representações visuais específicas durante o arraste.
- Corrige a prévia de Custom Cards na Biblioteca e mantém cards vazios visíveis em modo de edição.
- Remove blur, backdrop-filter e sombra somente do painel flutuante esquerdo.
- A importação de Actors permanece pendente de confirmação do fluxo afetado: Foundry → Biblioteca, Biblioteca → Foundry ou ambos.
- CI e pacote são gates obrigatórios. A inspeção visual/funcional no Foundry VTT 14.360 continua manual; o manifesto estável permanece em 1.0.0.174 até a publicação confirmada.

## 1.0.0.171 — Biblioteca integrada, Estúdio e Canvas (base restaurada)

- Operações de salvar/mover integradas ao rodapé da Biblioteca original, sem navegador duplicado; seleção de pasta atualiza o destino real.
- Exclusão de pastas padrão e pessoais no Grid/Lista; restauração explícita das pastas padrão ausentes, sem sobrescrever conteúdo pessoal.
- Menus contextuais de pasta no Grid/Lista, seleção de pasta sincronizada com comandos e árvore hierárquica com indentação não cumulativa.
- Breadcrumbs com ancestrais compactados em “…” e nomes completos próximos; pesquisa com superfície única.
- Fluxos de importação/novo recurso em abas da Biblioteca; abas agrupáveis por arrastar e desagrupáveis com Shift+arraste.
- Preferências de aparência individual centralizadas no Estúdio de Aparência; janela inicial do Estúdio alinhada à Biblioteca (900 × 600 px).
- Canvas com área útil mínima de 800 × 800 px, sem padding interno, rolagem em viewport menor e coordenadas/dimensões inteiras.
- CI, pacote e release precisam ser aprovados. Teste visual/funcional no Foundry VTT 14.360 continua manual; checkpoint funcional não é promovido por CI.

## 1.0.0.170 — Correção do navegador de destino (publicada)

- Corrige a atualização do caminho no Inspector quando outra pasta é selecionada.
- Conecta o formulário de nova pasta ao estilo dedicado.
- Acrescenta contratos de regressão para os dois comportamentos.
- CI aprovada (68/68 arquivos de teste), pacote construído e release publicada: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.170. A validação funcional no Foundry VTT 14.360 continua manual.

## 1.0.0.169 — Canvas fixo e Biblioteca visual (publicada)

- Canvas fixo em 800 × 800 px com margem de 8 px e rolagem em viewports menores.
- Janela da ficha fixa; cabeçalho contabilizado separadamente da área do Canvas.
- Biblioteca com janela inicial de 900 × 600 px e painéis laterais de 200 px.
- Salvamento e escolha de destino dentro da Biblioteca, usando navegador visual de pastas.


- Unificação dos menus contextuais da Biblioteca, Canvas e componentes, com submenus e navegação por teclado.
- Criação de pastas e cards pelo menu de contexto em áreas vazias da Biblioteca.
- Seleção programática e criação de conjuntos pela ação Compactar, sem duplicar recursos de origem.
- Inserção de assets nativos como componentes reais no Canvas e melhoria da transferência de barras de recurso.
- Rótulos, ícones, valores, cores e orientação das barras de recurso são preservados e resolvidos na ficha.
- CI, pacote e release da 1.0.0.169 foram confirmados; validação funcional no Foundry VTT 14.360 continua manual.

## 1.0.0.167 — Biblioteca: integridade e organização (publicada)

- Remoção reversível de recursos externos da Biblioteca e restauração pelo verificador de integridade.
- Restauração de pastas padrão ausentes sem sobrescrever conteúdo pessoal.
- Movimento real de recursos para a raiz e miniaturas na prévia.

## 1.0.0.166 — Biblioteca e composições

- Importação em lote de pastas do mundo e compêndios, com prévia antes da confirmação.
- Separação entre cópia independente e referência UUID.
- Organização híbrida por taxonomia, preservando subpastas relevantes.
- Composições de Conteúdo separadas dos Grupos do Canvas, com criação, compartilhamento e backup.
- Salvamento explícito de componentes e grupos da ficha para a Biblioteca.
- Prévia de posicionamento no Canvas e inserção em lote para reduzir operações repetidas.
- A validação funcional no Foundry VTT 14.360 continua manual; o checkpoint funcional permanece em 1.0.0.70.

## 1.0.0.165 — Actors, Items e Cartões Universais (candidata)

- Integra Actors e Items entre Biblioteca, ficha e sidebar nativa por transferências tipadas.
- Representa referências de documentos e recursos sem inserção nativa pelo mesmo componente universal.
- Preserva subtipos e dados de Item; importa compêndios pela API nativa e copia documentos do mundo com novo ID.
- Rejeita destinos incompatíveis antes de qualquer gravação e mantém recursos não documentais fora de diretórios nativos.
- Adiciona testes automatizados de regressão para Items e cartões tipados.
- CI, empacotamento e validação real no Foundry VTT 14.360 são gates; manifesto estável permanece em 1.0.0.164.

## 1.0.0.164 — Preparação da publicação (em validação)

- Atualiza os metadados do pacote para 1.0.0.164, sem declarar funcionalidades novas.
- O manifesto estável permanece em 1.0.0.163 até a suíte, o ZIP e o asset da release 1.0.0.164 serem confirmados.
- A validação automatizada está em correção após apontar divergências documentais entre a versão candidata e a estável.

## 1.0.0.163 — Publicação do pacote (publicada)

- Atualiza a versão declarada do pacote para 1.0.0.163, preservando o código funcional já distribuído na 1.0.0.162.
- Não declara novas funcionalidades nesta atualização de metadados.
- CI e regressões aprovados; pacote ZIP construído; release `v1.0.0.163` publicada; asset `nexus.zip` confirmado; manifesto sincronizado pelo workflow oficial.
- A validação funcional no Foundry VTT 14.360 foi confirmada pelo responsável do projeto; o último checkpoint funcional registrado permanece em 1.0.0.70.

## 1.0.0.162 — Biblioteca modular (publicada)

- Registro namespaced para módulos, tipos de cards, providers e adaptadores de transferência.
- Pastas de módulos criadas sob Sistema, com caminhos estáveis e preparação idempotente.
- Atalhos integrados ao catálogo como cards comuns.
- Transferência bidirecional de componentes e grupos entre Biblioteca e ficha, com validação de payloads e remapeamento de IDs.
- Testes automatizados adicionados; teste visual/funcional no Foundry VTT 14.360 ainda precisa ser executado.
- Release `v1.0.0.162` e asset `nexus.zip` confirmados; o manifesto estável aponta para essa versão.

## 1.0.0.161 — Correção da regressão da Biblioteca e do Estúdio

- Copia páginas imutáveis do registro para uma visão local mutável antes de aplicar filtros de pasta, corrigindo o erro de consulta.
- Usa somente um ícone de vínculo no canto inferior direito dos atalhos; remoção fica no menu de contexto/Excluir.
- Simplifica os defaults do Estúdio e remove minWidth/minHeight que estavam envolvidos na falha de abertura pelo submenu.
- CI e pacote são gates; teste de uso real no Foundry VTT 14.360 permanece manual.

## 1.0.0.160 — Correção de localização da Biblioteca e Estúdio

- Corrige a abertura do Estúdio ignorando opções congeladas fornecidas pelo submenu.
- Define destinos canônicos para temas, fontes e estilos visuais.
- Lista recursos por destino padrão mesmo sem atalhos, respeitando atribuições pessoais.
- Remove filtros de tipo das pastas para permitir movimentação livre de recursos.
- Identifica e remove atalhos sem excluir os recursos originais.
- Preserva a identidade de atalhos no arrastar/soltar e cria acesso de raiz ao mover para a Biblioteca.
- Preserva temas e fontes salvos durante a inicialização.
- CI automatizada é obrigatória; teste manual de Estúdio no Foundry VTT 14 continua pendente.

## 1.0.0.155 — Reconstrução dos temas e fontes (em revisão)

- Reinicia o catálogo com o padrão NEXUS, sete temas cromáticos e quatro temas de estilo.
- Cria Fantasia Medieval, Horror Cósmico, Herói e Cyberpunk mantendo estrutura e comportamento dos componentes.
- Reduz as opções de fonte às famílias padrão do NEXUS e do sistema.
- Perfis ativos antigos são normalizados para o padrão NEXUS; na primeira abertura da Biblioteca, perfis salvos antigos e fontes importadas são removidos uma única vez da biblioteca pessoal de cada usuário, preservando estilos que não sejam fontes.
- Inspector de temas apresenta uma amostra CSS simples; edição avançada continua no Estúdio de Aparência, com CSS validado e escopado.
- Cards em grade deixam de exibir o botão estrela; favoritos continuam disponíveis na Lista e no Inspector.
- Validação visual no Foundry VTT 14 permanece pendente até execução manual.

## 1.0.0.154 — Isolamento e consistência das pré-visualizações (publicada)

- Isola o palco escalonado de temas das regras CSS legadas.
- Preserva a tipografia específica dos espécimes e dos previews de temas.
- Unifica a resolução de famílias de fontes entre Grid e Inspector.
- Distingue registro, carregamento confirmado, disponibilidade genérica e estados não verificáveis.
- Adiciona testes automatizados de geometria e contratos; CI e pacote foram aprovados e a release/manifesto foram publicados. A validação visual/funcional no Foundry VTT 14 continua manual; o checkpoint funcional permanece em 1.0.0.70.

## 1.0.0.153 — Correções dos renderizadores da Biblioteca (publicada)

- Aumenta o glifo na Lista para 22px dentro de uma área de preview de 32px.
- Conecta recursos classificados como tipados à prévia semântica do cartão.
- Registra o estado de carregamento das fontes com FontConfig público e CSS Font Loading.
- Reassocia o fallback de erro às imagens clonadas na Lista.
- Mantém o conteúdo importado inerte e não adiciona dependências externas.

## 1.0.0.152 — Pré-visualizações adaptativas da Biblioteca (publicada)

- Renderiza fontes diretamente no espaço disponível, com espécime responsivo e sem reduzir um palco HTML grande.
- Amplia ícones e SVGs na grade e mantém imagens proporcionais.
- Preserva a mini-janela abstrata de temas e o conteúdo importado inerte.
- Não adiciona dependências de captura HTML, cache persistente ou alterações em regras e schemas.
- A publicação depende do CI e do workflow de release; validação visual no Foundry permanece manual.

## 1.0.0.151 — Pré-visualização universal da Biblioteca (candidata na PR #126)

- Corrige a falha preferences is not defined no Inspector.
- Introduz renderer compartilhado para DOM escalado, imagens e prévias tipadas.
- Simplifica temas para janela abstrata sem texto e ajusta fontes para caber sem cortes.
- Adiciona testes automatizados de escala e contratos, além de LIB-P01 a LIB-P07 para validação visual.
- Não altera regras, fórmulas, schemas, IDs ou formatos persistidos.
- A publicação depende do CI e do workflow de release; validação visual no Foundry permanece manual.

## 1.0.0.150 — Estabilização da Biblioteca e infraestrutura (publicada)

- Unifica a pesquisa estruturada entre provedores NEXUS e documentos nativos do Foundry.
- Corrige concorrência de preferências, paginação/contadores, Recentes, Inspector e seleção múltipla.
- Fortalece feedback de falhas parciais, ciclo de vida e navegação por teclado.
- Corrige diagnóstico de serviços e política LRU do cache de mídia.
- CI e pacote devem passar no workflow; validação funcional manual no Foundry VTT 14 build 360 continua sendo gate de integração.
- A tag v1.0.0.144 já estava reservada por um commit anterior sem release correspondente e foi preservada. A publicação desta revisão usa 1.0.0.150; o manifesto estável permanece em 1.0.0.143 até a confirmação do asset nexus.zip da nova versão.

## 1.0.0.143 — Cache lazy e diagnóstico de serviços (main)

- O cache IndexedDB foi movido para resolução no primeiro acesso à fachada pública.
- Adicionado snapshot somente leitura via `game.nexus.getDiagnostics()`, sem inicializar serviços.
- Testes de diagnóstico e contrato lazy foram incluídos na suíte.
- Release v1.0.0.143 publicada; asset nexus.zip e manifesto estável confirmados pelo workflow oficial.
- Teste funcional no Foundry VTT 14 build 360 permanece manual.

## 1.0.0.142 — Serviços sob demanda e fachada pública (publicada)

- Adiciona accessors de serviços no registry para preservar propriedades de objeto sem inicialização imediata.
- Defer serviços puros da Biblioteca, mídia, recursos e runtime de lógica; mantém eager as dependências necessárias no `init`.
- Preserva a API pública `game.nexus.*` e adiciona teste de contrato para a classificação.
- CI, pacote ZIP, release e manifesto estável foram confirmados pelo workflow 46099909950; teste real no Foundry VTT 14 build 360 permanece manual.

## 1.0.0.141 — Lifecycle seguro do Service Registry (publicada)

- Corrige race condition no encerramento do registro de serviços.
- Bloqueia novas resoluções/registros enquanto o registry está encerrando.
- Aguarda factories em andamento e executa cleanup inverso, incluindo disposers assíncronos.
- Testes de regressão adicionados; CI passou no commit `f58e04e1f93e32e019b852bdd2568204ee7ef62c`.
- CI, pacote ZIP, release e manifesto estável foram confirmados pelo workflow 46099498524; teste real no Foundry VTT 14 build 360 permanece manual.

## 1.0.0.140 — Revisão arquitetural inicial (publicada)

- Mapa integrado dos subsistemas e contratos em `docs/ARCHITECTURE_MAP_2026-11-27.md`.
- Extração de defaults de Actor e sincronização de token para `scripts/core/actor-document-lifecycle.js`.
- Testes de lifecycle com dependências injetadas e cleanup idempotente.
- CI, pacote ZIP, release e manifesto estável foram confirmados pelo workflow 46095904917. Teste real no Foundry VTT 14 build 360 permanece manual.

## 1.0.0.139 — Biblioteca: prévias de temas e fontes (publicada)

- Reescreve a pesquisa em uma única regra compartilhada e responsiva; remove os estilos concorrentes da cascata legada.
- Aplica a paleta real por chave semântica aos previews de tema da grade e do Inspector.
- Reorganiza Padrão/Detalhes conforme o protótipo aprovado e move a paleta para abaixo da amostra.
- Restaura a prévia de barra de recurso em temas e cartões de componentes.
- CI, pacote, release v1.0.0.138, asset `nexus.zip` (496.309 bytes) e manifesto estável foram confirmados. Teste visual no Foundry VTT 14 build 360 permanece manual.


## 1.0.0.136 — Prévia de recursos e Inspector organizado (publicada)

- Aba principal renomeada para Padrão; tabs segmentados acessíveis ficam no topo do Inspector.
- Nome, descrição e meta resumida na visualização Padrão; resumo técnico, fatos e tags na aba Detalhes.
- Prévia tipográfica com família real resolvida, Aa e texto de amostra.
- Prévia de tema com tokens semânticos e chaves hex personalizadas, incluindo amostra de interface.
- Cabeçalhos Nome/Categoria/Tipo usam a célula inteira como área clicável; redimensionadores ficam em alvos próprios.
- Remover bordas e outlines de seleção do modo Lista; selecionar item abre Padrão.
- CI, testes automatizados, release, ZIP e manifesto aprovados/publicados; validação visual no Foundry VTT 14 build 360 permanece pendente.

## 1.0.0.134 — Refinamento da Biblioteca e Estúdio de Aparência

- Consolidar a dimensão efetiva das prévias do Grid em 32/64/128 CSS px, sem regras legadas reduzindo o espaço útil.
- Usar cartões compactos com miniatura de 64 × 64 px e título de até três linhas, sem altura artificial.
- Apresentar cores reais dos temas nos cartões.
- Separar Prévia e Detalhes no Inspector; fatos técnicos e metadados não ocupam a área visual principal.
- Selecionar pastas com clique e abrir com duplo clique (Enter mantém acessibilidade por teclado).
- Corrigir opções aninhadas do ApplicationV2 no Estúdio de Aparência.
- A validação visual/funcional no Foundry VTT 14 build 360 permanece necessária após a instalação.

## 1.0.0.133 — Grid adaptativo e prévias proporcionais da Biblioteca

- Grid adaptativo preenche a largura disponível, sem largura máxima fixa dos cartões.
- Pequeno/Médio/Grande controla o tamanho de exibição das prévias em 32/64/128 CSS px; os arquivos originais mantêm suas dimensões e proporções.
- Imagens são redimensionadas proporcionalmente e recebem ícone representativo quando não há miniatura disponível.
- Cartões Grid mostram somente miniatura e nome; metadados de categoria/tipo permanecem na Lista e nos filtros.
- Pastas são elementos de navegação e não participam das facetas de categoria/tipo.
- Fontes mostram “Aa” no Grid e “Aa” + “Lorem ipsum dolor sit amet.” no Inspector.
- Favoritos ficam no canto superior direito dos cartões.
- CI, regressões, pacote, release e manifesto aprovados/publicados; validação visual/funcional no Foundry VTT 14 build 360 pendente.

## 1.0.0.129 — Refinamento visual e funcional do Explorer

- Pesquisa com um único contorno externo; remover borda interna do input e alinhar ícone/limpar dentro da mesma superfície.
- Breadcrumb alinhado, com ícone de biblioteca/pasta/visão/coleção e texto truncado sem deslocamento.
- Corrigir estrutura da linha de lista: miniatura + nome dentro da coluna Nome; categoria, tamanho, modificação e etiquetas nas colunas alinhadas ao cabeçalho.
- Redimensionar colunas Nome, Categoria, Tamanho e Modificado por arraste e teclado, preservando as larguras durante re-render.
- Corrigir aceitação de todos os modos A–Z/Z–A para nome, categoria, origem, tamanho, modificação e etiqueta.
- Pesquisar categorias e etiquetas disponíveis com listas de sugestões.
- Mostrar specimen Lorem ipsum da fonte e mockup de painel/botão/campo para temas.
- Classificar os temas na Biblioteca como Coleções visuais e migrar apenas o nome da pasta padrão correspondente, sem modificar coleções ou perfis do usuário.
- CI, testes, pacote, release e manifesto; validação visual/funcional no Foundry VTT 14 build 360 pendente.

## 1.0.0.126 — Biblioteca em janela com abas

- Integra a janela de navegação com abas independentes e estado próprio.
- Inclui breadcrumb, histórico Voltar/Avançar, pesquisa ao lado do caminho e navegação para o nível superior.
- Inclui barra de comandos para Novo, Atualizar, Recortar, Copiar, Colar, Renomear e Excluir.
- Permite redimensionar árvore e Inspector com persistência.
- Testes automatizados e pacote em validação; teste funcional no Foundry VTT 14 build 360 ainda necessário.

## 1.0.0.125 — bootstrap por dependências

- Migração de serviços centrais para factories do registro de serviços.
- Dependências explícitas entre Design, Document Bridge, Library Registry, Media Pipeline e Logic Runtime.
- Integração Foundry da Lógica resolvida pelo mesmo registro durante `ready`.
- API pública `game.nexus.*` preservada.
- Próximo: extrair resolução de propriedades da ficha e dividir listeners por domínio com lifecycle controlado.
- Validação automatizada e pacote serão confirmados pelo CI; teste real no Foundry VTT 14 permanece pendente.

## Revisão arquitetural 1.0.0.124 — 2026-11-26

- Auditoria de arquitetura estática e inventário da base 1.0.0.123 concluídos.
- Registro de serviços compartilhados e contratos de eventos da Lógica implementados na branch de revisão.
- Guardrails de imports locais e ciclos adicionados; CI desta etapa já validou a sintaxe e a suíte.
- Próximos passos: modularizar bootstrap, extrair resolução de propriedades e listeners por domínio, reduzir concentração do Explorer, consolidar CSS/template por domínio e dividir o validador.
- A refatoração integral ainda não está concluída; manter compatibilidade de dados e aguardar validação do Foundry VTT 14 para os fluxos de interface.

## 1.0.0.123 — estrutura e organização da Biblioteca

- Estrutura inicial por domínios, aplicada uma única vez e sem sobrescrever pastas pessoais.
- Tags de atores em vez de pastas fixas para Player/NPC/criatura.
- Árvore expandível/recolhível, menus contextuais, operações de pasta e clipboard de referências.
- Ação universal Novo para pasta, asset, atalho, layout e componente.
- Previews quadrados e seleção somente por borda.
- Próxima etapa: validar os fluxos no Foundry VTT 14 build 360, especialmente upload de mídia, importação de UUID e drag-and-drop para diretórios/Canvas; depois refinar categorias e mapeamentos sem alterar documentos nativos automaticamente.

## 1.0.0.122 — pesquisa e transferência da Biblioteca

- Implementar consulta estruturada e indexação ampliada de metadados de compêndios.
- Preservar paginação, permissões e resolução sob demanda.
- Usar arraste nativo por UUID para documentos Foundry.
- Permitir arrastar componentes pessoais salvos diretamente para o Canvas, respeitando a grade.
- Fixar a janela da ficha em 800 × 836 px, mantendo dimensões internas independentes.
- Próximas etapas: adaptadores de fontes externas com prévia/validação, importação em lote, destinos especializados e mapeamento de conteúdo para propriedades somente quando os schemas mecânicos oficiais estiverem definidos.
- Validação visual/funcional no Foundry VTT 14 build 360 permanece pendente.
## 1.0.0.122 — Biblioteca e espaço inicial da ficha

- Corrigir o contexto dos métodos estáticos DialogV2 nos fluxos de pastas, coleções, importação e confirmação de ações.
- Tornar o filtro um popover compacto que não altera a altura útil do catálogo.
- Manter uma única superfície para a pesquisa.
- Padronizar miniaturas e apresentar prévias de paletas nos cards de temas.
- Permitir miniaturas personalizadas seguras nos metadados de recursos pessoais.
- Ajustar a altura inicial da ficha para 836 px.
- Adaptadores concretos para fontes externas e destinos de ficha/compêndio continuam como etapa posterior; a base de transferência valida dados inertes, gera prévia e exige confirmação explícita.
- CI automatizado não substitui a validação visual e funcional no Foundry VTT 14 build 360.

## Correção 1.0.0.119 — preservação da sidebar nativa
- A versão .118 ainda forçava `#sidebar` para flex-row e aplicava dimensões ao seletor `#sidebar-tabs > .sidebar-tab`; isso não corresponde à árvore documentada do Foundry V14, cujo controle de navegação está aninhado em menu/li/button.
- A .119 remove a geometria customizada e estiliza apenas os controles nativos reais. Também remove a coluna fantasma do workspace e limpa o alvo do Inspector ao limpar seleção.
- Release depende de CI; validação visual no Foundry continua pendente.

## 1.0.0.118 — correções estruturais

- Restaurar o rail de abas nativo do Foundry com controles individuais, sem alterar a geometria do painel.
- Centralizar foco e alvo do Inspector com validação de IDs e atualização de Propriedades/Comportamento.
- Unificar a classe e a instância do Estúdio de Aparência entre Settings e abertura direta.
- Corrigir grid e dimensões do Canvas no modo play e evitar cortes de conteúdo.
- CI, pacote, release e manifesto: aguardando execução após commit.
- Validação visual/funcional no Foundry VTT 14 build 360: necessária após instalação.

# Roadmap NEXUS

Este documento registra prioridades e decisões. Um item só deve ser marcado como concluído quando existir implementação verificável e testes adequados. Testes estáticos não substituem validação funcional no Foundry.

## Estado de referência

- Repositório: `yottastrofficial-boop/Nexus`
- Branch: `main`
- Commit de referência: `HEAD da main`
- Distribuição: o manifesto original é a fonte única de instalação/atualização e só avança após CI, publicação e confirmação do asset.
- Versão estável publicada na `main` e no manifesto: `1.0.0.118` (correções dos rails flutuantes e do alvo do inspetor).
- Última versão estável anterior: `1.0.0.115`.
- Teste manual: a versão `1.0.0.118` precisa confirmar rail direito sem painel, botões individuais, troca/edição de layouts, Biblioteca, seleção e alvo do inspetor, foco, edição de grupos, re-renderização, ícones, fontes, Hotbar/Players e painéis no Foundry VTT 14 build 360.
- Commits posteriores à release: `08f521ca03a998f6fcc623e9e0193cc1ba7da247` (diagnóstico Playwright) e `34c114539e04e67151dbcf806283503e91c3cdf0` (isolamento tipográfico e consolidação dos estilos).
- A versão .116 mantém a sidebar nativa, destaca os botões de layout em controles flutuantes e remove molduras externas redundantes; não declarar a restauração visual concluída até confirmar navegação, ícones e conteúdo no Foundry VTT 14 build 360.
- Último checkpoint funcional confirmado dentro do Foundry: `1.0.0.70`.
- A publicação da 1.0.0.118 concluiu CI (64/64 scripts e 43/43 arquivos de teste), geração/validação do ZIP, release e sincronização do manifesto. A validação funcional no Foundry real permanece pendente.
- Alvo: Foundry VTT 14, build 360.
- Estado: projeto em desenvolvimento pós-release; CI automatizado por commit; a validação funcional/visual no Foundry real permanece pendente.

## Versão 1.0.0.118 — correção dos rails e do inspetor

- Corrigir a especificidade de estilos legados que reaplicavam superfície ao rail direito; manter o contêiner transparente e cada botão com superfície individual.
- Unificar o alvo do inspetor com a seleção atual e limpar referências de componentes obsoletas.
- Direcionar a edição por duplo clique do Canvas para a janela flutuante ApplicationV2 e preservar edição de grupos.
- Adicionar contratos de regressão para rail, seleção e abertura do inspetor.
- CI, pacote, release e manifesto publicados; falta validação manual no Foundry VTT 14 build 360.

## Versão 1.0.0.116 — navegação flutuante e superfícies nativas

- Retirar os botões de layout da ficha do contêiner lateral e apresentá-los como controles flutuantes independentes, mantendo a troca de layout e o acesso à Biblioteca.
- Remover o painel de fundo externo atrás da action bar/10 slots da Hotbar e atrás da lista de jogadores; preservar os 10 slots, seus estados e os jogadores conectados.
- Corrigir o seletor de tipografia global para aplicar exclusões de ícones como condições compostas no mesmo elemento.
- Manter as fontes nativas do Foundry/Font Awesome e permitir que a fonte de perfil seja aplicada ao texto normal sem quebrar glifos.
- Adicionar testes de regressão para navegação flutuante, fundos transparentes e preservação de slots/entradas.
- CI aprovado: 64/64 scripts e 43/43 arquivos de teste. Validação manual no Foundry VTT 14 build 360 permanece pendente.

## Histórico da versão 1.0.0.115 — auditoria ampliada de fontes de ícones

- Corrigir seletores legados que aplicavam `font-family: inherit` genericamente a botões e spans de componentes.
- Preservar classes Font Awesome em controles de ApplicationV2, trilhos flutuantes, recursos de ficha, Hotbar e navegação.
- Corrigir o seletor global de tipografia que tinha um espaço indevido antes de `:not()`, transformando a exclusão de ícones em seletor descendente.
- Adicionar teste de regressão dedicado para garantir que as regras tipográficas não alcancem elementos com classes de ícones.
- Revalidar a suíte automatizada e, depois da instalação, conferir os glifos no Foundry VTT 14 build 360.

## Histórico da versão 1.0.0.114 — sidebar nativa e primeira correção de ícones

- Remover o CSS estrutural que transformava a navegação nativa em uma faixa horizontal.
- Manter o tema das superfícies e diretórios sem controlar geometria, orientação, ordem ou visibilidade das abas.
- Preservar os ajustes independentes do Chat.
- Tornar o Estúdio de Aparência mais responsivo e unificar sua instância no menu de Configurações e no atalho direto.
- Evitar que a tipografia genérica dos botões substitua a fonte/peso de controles Font Awesome.
- Executar os contratos automatizados e, depois da instalação, validar no Foundry VTT 14 build 360. CI não substitui a verificação real.

## Histórico da candidata 1.0.0.113 — dock compacto de navegação

A main distribui as abas nativas em uma única faixa flexível, sem wrap ou rolagem horizontal. A mudança preserva a ordem DOM, os handlers, os ícones e o controlador nativo; a largura da sidebar não é alterada. O CI deve confirmar os contratos e o empacotamento, mas a precisão dos cliques e a compatibilidade com abas adicionadas por módulos dependem de inspeção no Foundry real.

## Histórico — diagnóstico do sidebar V14 (superado pela candidata .114)

As PRs #89 e #91 foram integradas à main. O teste `tools/foundry-testing/tests/sidebar-diagnostic.spec.js` coleta a árvore DOM de `game.sidebar.element`, ancestrais, geometrias, estilos calculados, fontes de ícones e screenshot no Foundry 14. A PR #91 isolou o sidebar das regras globais de tipografia, removeu a atribuição de `font-family: inherit` aos controles nativos e centralizou os estilos das abas em `nexus-design-system.css`. CI e empacotamento passaram. A etapa seguinte é executar o diagnóstico no mundo descartável e validar o layout horizontal, os ícones e a troca de abas no cliente real. Não considerar o sidebar concluído nem publicar nova release antes dessa validação.

## Atualização 1.0.0.105 — correção estrutural do sidebar

Corrige a aplicação das regras do Minimal UI à estrutura ApplicationV2 do Foundry V14. A navegação alcança `.sidebar-tabs` e `.tab.sidebar-tab` dentro do contêiner real, organiza os botões em faixa horizontal e mantém os elementos, handlers, ordem DOM e fontes de ícones nativas. A validação visual no Foundry VTT 14 build 360 permanece pendente.

## Atualização 1.0.0.104

Corrige o erro de construção do Estúdio de Aparência causado por opções de janela congeladas recebidas pelo menu do Foundry. O código agora clona as opções herdadas e as estruturas mutáveis antes da construção da ApplicationV2. A navegação nativa do sidebar passa para uma faixa superior horizontal, mantendo a ordem DOM original do Foundry (de cima para baixo convertida em esquerda para direita). As classes Font Awesome legadas são excluídas da tipografia global. A validação no cliente Foundry VTT 14 build 360 permanece pendente.


## Correção direta do sidebar — commit 417acb4f663ba328e30f28db70ab976af0f18669

A pedido do usuário, esta rodada não utiliza Playwright nem exige diagnóstico automatizado no navegador. O CSS do sidebar foi refeito diretamente na `main` para separar explicitamente a navegação dos painéis ApplicationV2: os controles de navegação são os elementos `.item` dentro de `#sidebar-tabs`/ `.sidebar-tabs`; os elementos `.tab.sidebar-tab` são tratados como painéis de conteúdo e não recebem dimensões de botão. A navegação passa a ser selecionada diretamente por ID e por classes de compatibilidade, com layout horizontal flexível, quebra de linha, estados de foco/seleção e preservação dos glifos nativos. O usuário fará a validação visual e funcional no Foundry VTT 14. Esta alteração ainda não é uma release nem altera a versão distribuída `1.0.0.106`.


## Atualização 1.0.0.107 — pacote para teste manual

A versão `1.0.0.107` está publicada na release `v1.0.0.107`, com ZIP confirmado e manifesto sincronizado. Ela contém a revisão do sidebar integrada no commit `417acb4f663ba328e30f28db70ab976af0f18669`, além dos ajustes de estilo e dos contratos de regressão desta etapa. O objetivo do teste manual é confirmar a navegação horizontal, os glifos nativos, a troca de abas e a exibição dos painéis. Não foi executado Playwright nem teste de navegador. A publicação do pacote não altera o estado de validação: o sidebar só será considerado concluído após confirmação manual no cliente real.


## Checkpoint 25/11/2026 — tokens de seleção/foco

- PR #93 integrada à `main` (commit `96fd0c7b73ec369d97b6884f5dea1586bd4e1787`).
- Os estados de foco da Biblioteca e seleção/inspeção do Canvas passaram a usar `--nexus-accent-color`, com fallback seguro.
- O teste de contrato `tests/sheet-theme-scope.test.mjs` cobre os três usos e a validação CI da integração passou.
- A release distribuída continua sendo `1.0.0.107`; a execução de release após a PR foi ignorada, portanto não houve nova versão publicada.
- Próximo passo funcional: corrigir o sidebar com evidência do DOM do Foundry VTT 14 build 360. Sem a captura real, não alterar seletores por suposição. Não usar Playwright.
- Fichas, Canvas, Biblioteca e auditoria ampla de ícones continuam como etapas de trabalho, não como concluídas; a validação visual/funcional no Foundry permanece pendente.


## Correção completa do layout da sidebar V14 — PR #95

- Reescrito o bloco de sidebar em `styles/nexus-design-system.css`: contêiner em coluna, navegação horizontal com quebra de linha, botões de tamanho consistente, estados hover/selecionado/foco e área de painel flexível.
- A geometria dos painéis foi limitada aos contêineres e filhos de abas nativos; abas internas de aplicações não recebem indiscriminadamente dimensões de painel.
- A visibilidade e a troca de abas continuam sob controle do controlador nativo do Foundry. Não foram recriados handlers nem glifos; Font Awesome e SVG permanecem nativos.
- Atualizados os contratos de regressão que ainda apontavam para os seletores antigos e adicionado `tests/sidebar-layout-contract.test.mjs`, incluindo equilíbrio estrutural das chaves CSS.
- CI da validação de pacote passou: sintaxe 64/64, suite de testes 41/41 e pacote gerado com sucesso. Não houve release.
- **Validação manual pendente:** conferir no Foundry VTT 14 build 360 a posição real da barra, todos os ícones, troca de abas, altura/rolagem dos painéis e compatibilidade com abas de módulos. Não declarar concluído visualmente antes dessa conferência. A disponibilização da `1.0.0.108` foi autorizada pelo mantenedor como pacote antecipado para teste.


## Atualização 1.0.0.108 — pacote publicado para teste

- A versão `1.0.0.108` foi autorizada pelo mantenedor para disponibilização no GitHub antes da validação manual, com possibilidade de remoção/substituição posterior caso o teste identifique problemas.
- Inclui a reconstrução da sidebar da PR #95 e os contratos de regressão integrados à `main`.
- A publicação não muda o estado de validação: no Foundry VTT 14 build 360 ainda é necessário conferir navegação, ícones, troca de abas, rolagem/altura dos painéis e compatibilidade com módulos.
- Não marcar a sidebar como funcionalmente concluída até a confirmação manual.


## Diagnóstico da sidebar após o teste da 1.0.0.108

- A captura real do Foundry VTT 14 mostrou os botões nativos de abas com classes Font Awesome diretamente no próprio elemento BUTTON (por exemplo, fa-solid fa-comments) e font-family Inter no botão e em seu ::before.
- A causa identificada foi a regra global de tipografia para controles (body :is(button, input, select, textarea) { font-family: inherit; }), que sobrescrevia a fonte do botão e, por herança, convertia os glifos Font Awesome em quadrados.
- Correção proposta: manter a tipografia de perfil nos controles comuns, excluindo controles que carregam classes Font Awesome diretamente. O controlador de abas e o layout nativo não são alterados.
- A navegação ainda aparece vertical na captura; essa parte requer inspeção do contêiner de navegação e da cascata computada antes de qualquer novo ajuste estrutural. Não considerar o layout visual concluído.


## Atualização 1.0.0.109 — correção de fonte dos ícones

- Diagnóstico baseado na captura real do usuário: os botões de abas têm classes Font Awesome no próprio BUTTON, mas o estilo computado aplicava Inter ao botão e ao pseudo-elemento ::before.
- A regra global de tipografia dos controles aplicava font-family: inherit a todos os botões. A correção exclui as classes Font Awesome, preservando a fonte nativa dos glifos.
- PR #97 integrada; CI de validação de pacote passou.
- A correção dos ícones não resolve, por si só, a orientação vertical da navegação. Falta a geometria/estilos computados do contêiner #sidebar-tabs e seus ancestrais. Manter essa parte como pendente e não presumir seletores.


## Diagnóstico DOM e correção da navegação — Foundry VTT 14

- A inspeção do usuário confirmou `#sidebar-tabs` como `NAV.tabs.faded-ui` (298 × 563, `display:flex`, `flex-direction:row`, `flex-wrap:wrap`). Portanto, o próprio NAV já é horizontal.
- O HTML real contém `NAV#sidebar-tabs > MENU.flexcol > LI > BUTTON[role=tab]`. O menu interno `flexcol` era o elemento que mantinha os controles empilhados verticalmente.
- Os seletores de geometria anteriores também tratavam os botões como filhos diretos de `#sidebar-tabs`, mas no DOM real eles estão dentro de `menu > li`; por isso não atingiam os botões.
- Correção: transformar o `menu.flexcol` real em faixa flex horizontal com quebra de linha e dimensionar seus `li` e botões descendentes. Sem alterar handlers, ordem DOM, controlador de abas ou painéis.
- Adicionado contrato de regressão para a hierarquia real observada.
- A correção permanece sujeita a teste manual no Foundry VTT 14; não declarar validação visual concluída.


## Atualização 1.0.0.110 — correção estrutural da sidebar V14

- Diagnóstico do DOM real recebido: `#sidebar-tabs` já era horizontal, mas `menu.flexcol` interno empilhava os controles e os seletores anteriores não alcançavam os botões aninhados em `li`.
- PR #98 integrada: o menu real agora é faixa horizontal com quebra de linha; `li` e botões recebem dimensões consistentes sem alterar a estrutura ou os handlers nativos.
- A correção dos glifos Font Awesome da 1.0.0.109 permanece incluída.
- CI e testes de contrato aprovados na PR; validação visual manual no Foundry VTT 14 ainda pendente.


## Diagnóstico e correção do chat lateral — DOM V14

- O diagnóstico mediu sidebar/área de chat com 540 px, mas o `OL.chat-log` ativo e o `FORM.chat-form` tinham apenas 300 px. O seletor `#chat-log` não encontra o histórico real: o DOM expõe `OL.chat-log` sem esse ID.
- Correção: aplicar largura total e remover `max-width` dos elementos reais `.chat-log`, `.chat-controls` e `.chat-form`; ajustar cartões com espaçamento mais compacto e sem sombra excessiva.
- Não alterar o controlador de abas, mensagens, handlers nem a margem nativa do contêiner até confirmar sua origem por estilo computado.
- Testes de contrato cobrem a estrutura real; validação visual final ainda depende do usuário no Foundry VTT 14.


## Atualização 1.0.0.111 — chat lateral compacto

- Diagnóstico DOM: sidebar, #sidebar-content e #chat têm 540 px, enquanto OL.chat-log e FORM.chat-form ficam em 300 px.
- As regras antigas de cartões usavam #chat-log, elemento que não existe na estrutura observada; o histórico real usa .chat-log.
- PR #99 ajusta o CSS para os elementos reais, expande histórico/controles/compositor e reduz espaçamentos dos cartões.
- CI e contratos de regressão aprovados. Teste visual manual no Foundry VTT 14 build 360 ainda pendente.

## Atualização — chat com densidade adaptativa (branch de revisão)

- Acrescenta densidade responsiva baseada na largura real do contêiner do chat, via CSS Container Queries, sem alterar a largura padrão da sidebar.
- Em áreas estreitas, reduz somente padding e margens dos cartões; não diminui a fonte do texto.
- Em áreas mais largas, devolve espaçamento moderado para leitura.
- Imagens, vídeos, iframes e tabelas passam a respeitar a largura do conteúdo; tabelas largas podem rolar dentro da mensagem.
- Não altera a estrutura DOM do Foundry, handlers, controlador de abas, mensagens ou dados.
- Contratos de regressão ampliados para verificar os breakpoints de contêiner e o limite de mídia.
- Esta mudança é uma proposta em branch/PR. A validação visual no Foundry VTT 14 build 360 permanece necessária; não declarar concluída nem publicar release antes do teste manual.


## Atualização 1.0.0.112 — chat com densidade adaptativa

- PR #100 prepara o chat para ajustar espaçamentos conforme a largura real do contêiner, sem alterar a largura padrão da sidebar.
- Em áreas estreitas, reduz apenas padding e margens; em áreas mais largas, devolve espaçamento moderado.
- Mídia respeita a largura disponível e tabelas extensas rolam dentro da mensagem.
- CI e empacotamento automatizados devem ser confirmados na publicação desta versão.
- **Validação manual pendente:** chat estreito/largo, mídia, tabelas, compositor e rolagem no Foundry VTT 14 build 360. Não declarar estabilidade funcional antes do teste no cliente real.


## 1.0.0.120 — interação e isolamento do tema

- Estado canônico de seleção, grupo, Inspector e painel ativo com testes unitários.
- Configurações nativas isoladas dos estilos genéricos de aplicação.
- Ficha 800 × 800 e Canvas padrão em coluna única preservados.
- Validação manual no Foundry VTT 14 pendente.
- Corrige o preset aplicado ao preview de temas internos e mantém paleta, tipografia e estilos do próprio perfil.
- Unifica modelo no grid/Inspector, amplia para 18 tokens e inclui estilos de componentes seguros.
- Isola CSS da amostra do tema global e aplica a família da fonte diretamente aos espécimes.
- CI, pacote, release, asset ZIP e manifesto estável foram confirmados. Teste visual no Foundry VTT 14 build 360 permanece manual.




## Atualização da implementação — 1.0.0.231

O Canvas passou a representar grupos como containers DOM hierárquicos que abrigam componentes diretos e subgrupos. Para compatibilidade, os elementos continuam usando coordenadas do plano global do Canvas; coordenadas locais, clipping e quadros independentes permanecem etapas futuras. A validação no Foundry VTT real continua obrigatória.
