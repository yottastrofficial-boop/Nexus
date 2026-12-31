## Atualização — build 1.0.0.271

A build 1.0.0.271 integra a PR #337: Estúdio compacto, seletor segmentado de família/componente/variante, indicadores compactos de herança e aplicação da cascata de personalização aos controles globais. A publicação estável depende da CI pós-merge, da construção do ZIP, da confirmação do asset e da sincronização automática do manifesto pelo workflow oficial. A homologação visual e funcional manual no Foundry VTT 14.360 continua pendente e não é substituída pelos testes automatizados.

## Atualização — build 1.0.0.270

A build 1.0.0.270 integra a PR #336 e consolida a bancada central do Estúdio, a restauração de herança, a identificação da origem das propriedades, variantes temporárias e exportação HTML/CSS baseada na prévia real. A publicação depende da CI pós-merge, da construção do ZIP, da confirmação do asset e da sincronização automática do manifesto pelo workflow oficial. A homologação visual e funcional manual no Foundry VTT 14.360 continua pendente e não é substituída pelos testes automatizados.

## Atualização — build 1.0.0.269

A build 1.0.0.269 integra as PRs #330–#335 (E1–E7), amplia o catálogo System UI para 26 componentes com Accordion, Chip, Avatar e Slider e consolida a separação entre aparência (`systemUI`) e comportamento (`systemComponentOptions`), com migração para schema 8. A primeira execução pós-merge encontrou divergências de metadados/documentação; a publicação estável depende da nova CI, construção do ZIP, confirmação do asset e sincronização do manifesto pelo workflow oficial. A homologação visual e funcional manual no Foundry VTT 14.360 continua pendente.

## Atualização — build 1.0.0.268

A build 1.0.0.268 integra as PRs #322–#329: consolidação e limpeza do CSS do Estúdio, prévias modulares para o catálogo, edição contextual no painel direito, preservação da busca/rolagem, acessibilidade das categorias e restauração da seleção durante a sessão. A CI das PRs passou; a validação final da publicação está em andamento. A homologação visual e funcional manual no Foundry VTT 14.360 continua pendente.

## Atualização de 2026-12-25 — build 1.0.0.267

A build 1.0.0.267 integra as PRs #320 e #321: personalização global da interface separada dos componentes de ficha, adaptadores visuais delimitados, menus centralizados, Inspector contextual e editor seguro de HTML/CSS com eventos declarativos. A validação das PRs passou com 190/190 e 195/195 arquivos de teste, respectivamente. A publicação estável desta build depende da CI pós-merge, construção do ZIP, confirmação do asset e sincronização do manifesto pelo workflow oficial. A homologação visual e funcional manual no Foundry VTT 14.360 continua pendente e não é substituída pelos testes automatizados.

## Atualização de 2026-12-25 — build 1.0.0.266

A build 1.0.0.266 integra a biblioteca de componentes funcionais e o Estúdio de Aparência em três painéis. A publicação estável depende da validação final, construção do ZIP, confirmação do asset e sincronização do manifesto pelo workflow oficial. A CI da branch passou com 189/189 arquivos de teste; a homologação visual e funcional no Foundry VTT 14.360 continua pendente e não é substituída pelos testes automatizados.

## Histórico — versão 1.0.0.264 substituída pela 1.0.0.265

A 1.0.0.264 introduziu o ambiente desktop inspirado em Linux pela PR #317. Após regressões visuais e funcionais relatadas durante o uso, a linha foi revertida na 1.0.0.265. O release v1.0.0.264 permanece no histórico de releases, mas deixa de ser a versão recomendada.

## Atualização de 2026-12-24 — build 1.0.0.264

A `main` integra o ambiente desktop inspirado em Linux pela PR #317. `system.json` declara 1.0.0.264 e aponta para o asset correspondente; `manifest.json` permanece na última versão estável até o workflow validar os testes, construir o ZIP, publicar a release e confirmar o asset. A validação da PR passou com 181/181 arquivos de teste; a CI pós-merge identificou referências documentais de versão que estão sendo corrigidas antes da nova publicação. A homologação visual e funcional no Foundry VTT 14.360 continua pendente e não é substituída pela CI.

## Atualização de 2026-12-24 — build 1.0.0.263

A `main` recebeu a padronização e reconstrução dos menus do Editor e do Estúdio de Aparência. `system.json` declara a build 1.0.0.263 e reserva o pacote `v1.0.0.263/nexus.zip`; `manifest.json` permanece na última versão estável publicada até que o workflow valide os testes, construa o ZIP, publique a release e confirme o asset. A primeira execução pós-merge encontrou referências documentais antigas no README, que foram atualizadas antes de repetir a validação. A homologação visual e funcional no Foundry VTT 14.360 continua pendente e não é substituída pela CI.
## Atualização de 2026-12-19

A 1.0.0.260 foi publicada em 2026-12-17 por autorização explícita e `manifest.json` aponta para ela; as seções abaixo descrevem a preparação e mantêm o histórico. A build seguinte é a 1.0.0.261 em `system.json`: o manifesto público só avança após homologação no Foundry VTT 14.360, publicação oficial e confirmação do asset `nexus.zip`. Uma publicação estável continua exigindo o marcador `[release]` no commit da `main`.

## Checkpoint de distribuição — atualização após integração das PRs #311, #312 e #313

A versão de desenvolvimento em preparação passa a ser 1.0.0.260 em `system.json`. O manifesto público permanece em 1.0.0.258, apontando para a última release estável publicada. Não igualar os dois arquivos durante a preparação: o manifesto só avança após homologação no Foundry VTT 14.360, publicação oficial e confirmação do asset `nexus.zip`. A auditoria de PRs e os gates atualizados estão em [INTEGRATION_AUDIT_2026-12-17.md](./INTEGRATION_AUDIT_2026-12-17.md).

## Versão em preparação 1.0.0.260 — Biblioteca, menus e migração de perícias

A `main` contém as correções de Biblioteca e menus da PR #307 e a correção de migração de perícias legadas integrada pela PR #311. A versão de desenvolvimento em preparação declarada em `system.json` é 1.0.0.260, com URL de pacote reservada para `v1.0.0.260/nexus.zip`.

Os workflows automatizados da PR #313 e da integração na main foram aprovados; o pacote `nexus-1.0.0.260` foi construído como artefato de CI. A numeração 1.0.0.260 evita reutilizar a referência versionada v1.0.0.259. Isso não equivale à homologação visual e funcional no Foundry VTT 14.360. Até que a homologação seja concluída e o pacote 1.0.0.260 seja publicado e confirmado, `manifest.json` permanece na última release estável publicada, 1.0.0.258, descrevendo somente os arquivos presentes naquele pacote. Não declarar a 1.0.0.260 como release estável nem como checkpoint funcional confirmado antes desses gates.

## Versão 1.0.0.258 — restauração das colunas da Biblioteca e correção dos painéis

A versão 1.0.0.258 restaura a navegação e o Inspector em colunas de aproximadamente 200px, mantém a área de recursos no espaço restante e sincroniza os tokens de largura. Corrige também a construção de NexusPanelWindow, reconstruindo padrões congelados de ApplicationV2 e mantendo janelas fixas de 400 × 600. CI, regressões, verificação documental e construção do ZIP são gates obrigatórios. A publicação estável só será considerada concluída após o workflow confirmar o asset nexus.zip e sincronizar manifest.json e system.json. A homologação visual e funcional manual no Foundry VTT 14.360 continua obrigatória e não é substituída pela CI.

## Versão 1.0.0.257 — correção de inicialização e interação da Biblioteca

A versão 1.0.0.257 corrige a clonagem das opções da aplicação principal da Biblioteca e o recorte dos menus suspensos causado pelo overflow da barra de comandos. CI, suíte de regressão, verificação documental e construção/verificação do ZIP são gates obrigatórios. A publicação estável só será considerada concluída após o workflow confirmar o asset nexus.zip e sincronizar manifest.json e system.json. A homologação visual e funcional manual no Foundry VTT 14.360 continua obrigatória e não é substituída pela CI.

## Versão 1.0.0.256 — restauração do Explorer e correção das janelas

A versão 1.0.0.256 restaura a estrutura do Explorer V2 com base no histórico estável e corrige a clonagem das opções de ApplicationV2 antes da construção das janelas. A CI e os testes automatizados são gates obrigatórios, assim como a construção e verificação do pacote. A homologação visual e funcional manual no Foundry VTT 14.360 continua obrigatória e não é substituída pela CI.

## Versão 1.0.0.255 — correção estrutural da Biblioteca e padronização dos menus

A versão 1.0.0.255 corrige o contrato de layout do Explorer da Biblioteca, preservando navegação, lista de recursos e Inspector em colunas adjacentes em desktop e usando composição empilhada somente em viewports estreitas. Também reforça a camada e a interação dos menus de criação e overflow, além de preservar grupos horizontais e grades nos menus flutuantes. Os contratos automatizados de layout e interação integram a validação obrigatória. CI, suíte de regressão, verificação documental e construção do ZIP são gates obrigatórios. A publicação estável só será considerada concluída após o workflow confirmar o asset nexus.zip e sincronizar manifest.json e system.json. A homologação manual no Foundry VTT 14.360 continua obrigatória e não é substituída pela CI.

## Versão 1.0.0.254 — modernização da ficha e consolidação arquitetural

A versão 1.0.0.254 integra as PRs #301 e #302, moderniza os editores e o Inspector e consolida serviços de propriedades, Biblioteca, persistência serializada e lifecycle. A correção de recursos separa prévia visual imediata da persistência e descarrega edições pendentes ao perder foco ou encerrar a ficha. CI, regressões, verificação documental e construção do ZIP são gates automatizados obrigatórios. A publicação estável só será considerada concluída após o workflow confirmar o asset nexus.zip e sincronizar manifest.json e system.json. A homologação manual no Foundry VTT 14.360 continua obrigatória e não é substituída pela CI.

## Versão 1.0.0.253 — continuidade das bordas do Canvas

A versão 1.0.0.253 refina a continuidade das bordas do Canvas, calculando intervalos de contato reais e mascarando somente os trechos compartilhados. Inclui junções em T e contatos entre membros e molduras de grupos, preservando os quadros externos e os segmentos não conectados. A camada visual integra o CSS base e não depende da ativação do Design System. CI, suíte de regressão, verificação documental e construção do ZIP são gates automatizados obrigatórios. A publicação estável só é considerada concluída após o workflow confirmar o asset nexus.zip e sincronizar manifest.json e system.json. A homologação manual no Foundry VTT 14.360 continua obrigatória e não é substituída pela CI.

## Versão 1.0.0.252 — padronização visual e comportamentos

A versão 1.0.0.252 introduz uma fundação visual compartilhada para os menus de ficha, Biblioteca e Estúdio de Aparência, preservando os layouts próprios de cada ferramenta e os controles compactos. Também aprimora a criação de comportamentos e a inserção de itens salvos, sem alterar o motor de execução ou os dados persistidos. O pacote candidato deve passar pela CI, suíte de regressão, verificação documental e construção do ZIP. A publicação estável só é considerada concluída após o workflow confirmar o asset nexus.zip e sincronizar manifest.json e system.json. A homologação manual no Foundry VTT 14.360 continua obrigatória e não é substituída pela CI.

## Versão 1.0.0.251 — menus, comportamentos e acessibilidade

A versão 1.0.0.251 reúne a reformulação do editor de comportamentos, correções de contexto para menus e janelas flutuantes e navegação acessível por teclado no Estúdio de Aparência. O pacote candidato é validado por CI, suíte de regressão, verificação documental e construção do ZIP. A release estável v1.0.0.251 foi publicada; o workflow confirmou o asset nexus.zip e sincronizou manifest.json e os metadados estáveis. A homologação manual no Foundry VTT 14.360 continua obrigatória e não é substituída pela CI. A homologação manual no Foundry VTT 14.360 continua obrigatória e não é substituída pela CI.

## Versão 1.0.0.250 — Canvas, menus minimalistas e abas da Biblioteca

A versão 1.0.0.250 refina os contatos geométricos do Canvas, incluindo superfícies de grupos e reduzindo falsos positivos por tolerância excessiva. O highlight altera somente a cor da borda existente. As sete janelas de ferramentas adotam dimensão-base de 400 × 600 px, limitada pela viewport, e a Biblioteca compacta recebe abas horizontais minimalistas com indicação ativa por sublinhado e foco visível. A versão não altera regras de RPG nem dados persistidos. A suíte automatizada, a validação do pacote, a construção do ZIP, a publicação da release, a confirmação do asset nexus.zip e a sincronização do manifesto são gates obrigatórios do workflow oficial. A homologação manual no Foundry VTT 14.360 continua obrigatória e não é substituída pela CI.

## Versão 1.0.0.249 — cantos conectados e seleção sem contorno externo

A versão 1.0.0.249 corrige a apresentação dos contatos entre componentes do Canvas, assegurando cantos retos nos vértices efetivamente conectados, inclusive em junções em T e encontros canto-a-canto. As regras finais de CSS prevalecem sobre declarações legadas de raio. A seleção altera somente a cor da borda existente, sem outline externo ou halo, mantendo a espessura. Testes de geometria e de contrato CSS são gates obrigatórios antes da publicação. A homologação manual no Foundry VTT 14.360 continua obrigatória.

## Versão 1.0.0.248 — grupos sem redimensionamento e menus padronizados

A versão 1.0.0.248 remove por completo os controles e as interações de redimensionamento de grupos no Canvas, tanto por ponteiro quanto por teclado. Grupos continuam selecionáveis e movimentáveis; a geometria continua sendo calculada a partir dos componentes ou dos quadros fixos já persistidos. O redimensionamento individual dos componentes não é afetado. A barra lateral passa a apresentar os sete destinos sem agrupadores ou divisórias decorativas, e os menus contextuais compartilham uma linguagem visual consistente, sem separadores. A CI e a construção do pacote devem passar antes da publicação. A homologação manual no Foundry VTT 14.360 continua obrigatória.

## Versão 1.0.0.247 — navegação lateral do Canvas

A versão 1.0.0.247 reorganiza os sete destinos existentes da barra esquerda em três grupos semânticos, melhora estados ativos e acessibilidade dos botões e preserva a ficha como Canvas independente, sem menus gerais na superfície visual. A navegação de páginas/layouts permanece na lateral direita. Nenhum painel, chave, serviço ou dado persistido foi removido. A CI, a construção do pacote, a publicação da release `v1.0.0.247`, a confirmação do asset `nexus.zip` e a sincronização do manifesto estável foram concluídas pelo workflow oficial. A homologação manual no Foundry VTT 14.360 continua obrigatória.

## Versão estável publicada 1.0.0.246 — integridade estrutural e gestos do Canvas

A versão 1.0.0.246 consolida a cópia/colagem/duplicação de hierarquias completas de grupos, a restauração da seleção estrutural no histórico e a propriedade/cancelamento seguro de gestos por ponteiro. O cancelamento restaura também os registros de grupos e quadros fixos modificados durante o gesto, sem persistir geometria parcial. A CI, a construção do pacote, a publicação da release `v1.0.0.246`, a confirmação do asset `nexus.zip` e a sincronização de `manifest.json` e `system.json` foram concluídas pelo workflow oficial. A homologação manual no Foundry VTT 14.360 continua obrigatória; a ficha não deve ser descrita como funcionalmente homologada antes desses testes.

## Versão estável publicada 1.0.0.245 — hierarquia visual e painel de camadas do Canvas

A versão 1.0.0.245 altera a fonte da ordem visual para a hierarquia mista `rootOrder`/`childOrder`, mantém compatibilidade de leitura com layouts legados e acrescenta transações de reordenação/movimentação de nós. A CI, a construção do pacote, a publicação da release `v1.0.0.245`, a confirmação do asset `nexus.zip` e a sincronização de `manifest.json` e `system.json` foram concluídas pelo workflow oficial. O manifesto estável aponta para 1.0.0.245. A homologação funcional e visual manual no Foundry VTT 14.360 continua obrigatória. O último checkpoint funcional confirmado continua sendo 1.0.0.70.

## Build de teste 1.0.0.244 — agrupamento hierárquico e menu Adicionar

A build 1.0.0.244 integra a normalização canônica da seleção estrutural do Canvas: quando todos os componentes descendentes de um grupo estão selecionados, o grupo é tratado como unidade estrutural; seleções parciais permanecem no nível dos componentes. A mesma regra permite agrupar grupos irmãos completos dentro de um novo grupo-pai, sem duplicar ancestrais e descendentes. O painel Organização também oferece Adicionar card e Adicionar grupo. A CI, os testes automatizados (93/93 arquivos de teste) e a construção do pacote foram aprovados. Esta build está sendo disponibilizada para homologação manual no Foundry VTT 14.360; não declarar o comportamento visual/funcional como homologado até o teste no cliente.

## Build 1.0.0.243 — preservação da seleção em painéis flutuantes

A build 1.0.0.243 corrige uma interação que impedia o agrupamento: o listener global de `pointerdown` tratava janelas ApplicationV2 e o menu contextual do Canvas como cliques externos e limpava a seleção antes do handler de Agrupar seleção. O listener agora verifica a identidade `data-nexus-floating-for` das janelas e `data-nexus-sheet-interaction-owner` do menu contextual, preservando a seleção apenas para a ficha proprietária. A CI, os testes automatizados, a construção do pacote, a publicação da release v1.0.0.243, a confirmação do asset `nexus.zip` e a sincronização do manifesto foram concluídas pelo workflow oficial. A homologação manual no Foundry VTT 14.360 permanece obrigatória.
## Build 1.0.0.242 — movimentação e desagrupamento estruturais

A 1.0.0.242 substitui operações de movimentação e desagrupamento que atualizavam os vínculos sem sincronizar completamente a ordem hierárquica. As novas transações reescrevem os níveis afetados e preservam a ordem mista, inclusive ao desagrupar seleções aninhadas. A validação automatizada, a construção do pacote, a publicação estável 1.0.0.242, a confirmação do asset e a sincronização do manifesto foram concluídas pelo workflow oficial. A homologação manual no Foundry VTT 14.360 permanece obrigatória. O último checkpoint funcional confirmado continua sendo 1.0.0.70.

## Build 1.0.0.241 — seleção de grupos vazios e múltiplos

A 1.0.0.241 corrige a seleção estrutural na ficha: grupos vazios continuam selecionáveis sem descendentes, e o estado canônico preserva vários grupos selecionados por Ctrl/Cmd na árvore e no Canvas. A transação de criação estrutural introduzida na 1.0.0.240 é mantida. A CI, a construção do pacote, a publicação da release v1.0.0.241, a confirmação do asset `nexus.zip` e a sincronização do manifesto foram concluídas pelo workflow oficial. A homologação manual no Foundry VTT 14.360 permanece obrigatória. O último checkpoint funcional confirmado continua sendo 1.0.0.70.

## Correção 1.0.0.239 — identificação do painel flutuante

A versão 1.0.0.239 corrige a ausência da identidade da ficha proprietária na janela ApplicationV2 que recebe o painel Organização. Essa ausência fazia o listener delegado rejeitar o clique em Novo grupo antes de chamar a operação de criação. Foi acrescentada regressão automatizada para o vínculo entre janela e ficha. A CI, a suíte de regressão e a construção do pacote foram aprovadas; a release e a sincronização do manifesto dependem do workflow oficial. A homologação manual no Foundry VTT 14.360 permanece obrigatória.

## Versão 1.0.0.238 — correção do comando Novo grupo

A 1.0.0.238 corrige a ligação do botão de criação de grupos por meio de listener delegado, cobre controles fora da raiz DOM da ficha e comunica falhas de criação. CI, regressões automatizadas e construção do pacote foram aprovadas antes da publicação. A release e o asset `nexus.zip` dependem do workflow oficial; a sincronização do manifesto ocorre somente após a confirmação do asset. A homologação manual no Foundry VTT 14.360 permanece obrigatória.

## Versão estável publicada 1.0.0.237 — hierarquia organizacional do Canvas

A 1.0.0.237 é uma etapa incremental da nova árvore organizacional, com grupos aninhados, ordem mista de componentes e grupos, criação e movimentação pela árvore, importação com remapeamento de referências e integração com layouts automáticos. A CI, a construção do pacote, a release v1.0.0.237, a confirmação do asset `nexus.zip` e a sincronização do manifesto foram concluídas pelo workflow oficial. A homologação manual no Foundry VTT 14.360 continua obrigatória. A homologação manual no Foundry VTT 14.360 continua obrigatória. Esta etapa não deve ser descrita como substituição integral do subsistema antigo.

## Versão estável publicada 1.0.0.236 — agrupamento e destaque de seleção do Canvas

A versão 1.0.0.236 integra a correção de criação de grupos a partir de componentes selecionados, inclusive quando todos pertencem a um grupo existente, e destaca a borda dos componentes selecionados. A CI, a construção do pacote, a release v1.0.0.236, a confirmação do asset `nexus.zip` e a sincronização do manifesto foram concluídas pelo workflow oficial. A homologação manual no Foundry VTT 14.360 continua obrigatória; builds posteriores não são declaradas verificadas.

## Versão estável publicada 1.0.0.235 — estado herdado e interações de grupos

A 1.0.0.235 prepara a publicação das correções de estado efetivo de bloqueio/ocultação em grupos aninhados, apresentação da árvore de camadas e limpeza de interações sem gesto. O renderer de produção permanece plano e os dados persistidos não recebem migração. A CI, a construção do pacote, a release v1.0.0.235, a confirmação do asset `nexus.zip` e a sincronização do manifesto foram concluídas pelo workflow oficial. A homologação manual no Foundry VTT 14.360 continua obrigatória; builds posteriores não são declaradas verificadas.

## Build de teste 1.0.0.234 — modernização hierárquica do Canvas

A 1.0.0.234 integra a cadeia de correções de hierarquia, interações, reparentamento, ordenação e histórico do Canvas. O renderer de produção permanece plano; nenhum novo campo de ordenação persistido foi introduzido. A publicação estável depende da aprovação dos workflows, da construção do pacote e da confirmação do asset `nexus.zip`; o workflow sincroniza o manifesto somente após esses gates. A release v1.0.0.234 e o asset `nexus.zip` foram confirmados, e o manifesto estável foi sincronizado para 1.0.0.234. A homologação manual no Foundry VTT 14.360 continua obrigatória, especialmente para grupos aninhados, persistência após reabertura, ordenação e Undo/Redo.


## Hotfix 1.0.0.232 — restauração do renderer do Canvas

A 1.0.0.232 reverte a regressão grave introduzida na 1.0.0.231: os componentes voltam a permanecer como filhos diretos do Canvas, e as superfícies dos grupos são renderizadas separadamente. A versão 1.0.0.231 não deve ser usada para validar a ficha. A publicação depende dos workflows oficiais, da suíte de regressão, da construção do pacote, da confirmação do asset nexus.zip e da sincronização do manifesto. Nenhuma migração dos layouts persistidos é executada. A homologação manual no Foundry VTT 14.360 permanece obrigatória.

## Versão 1.0.0.230 — Preparação para homologação dos grupos do Canvas

A 1.0.0.230 reúne correções de integração de gestos, renderização, geometria e bordas dos grupos do Canvas. A publicação estável depende da validação automatizada, construção do pacote e confirmação do asset `nexus.zip`; o workflow sincronizará o manifesto somente após essa confirmação. A homologação manual no Foundry VTT 14.360 permanece pendente; o checkpoint funcional confirmado continua sendo 1.0.0.70.

## Versão 1.0.0.229 — Estabilidade dos grupos aninhados

A 1.0.0.229 consolida correções de integridade da hierarquia, inicialização com layout normalizado, empilhamento de superfícies e seleção das raízes em composições copiadas. A publicação estável deve ocorrer exclusivamente pelo workflow oficial, após a validação automatizada, a construção do pacote e a confirmação do asset `nexus.zip`; o manifesto é sincronizado somente depois dessa confirmação. A homologação manual no Foundry VTT 14.360 permanece pendente; o checkpoint funcional confirmado continua sendo 1.0.0.70.

## Publicação estável anterior — 1.0.0.227

## Build em preparação — 1.0.0.227

A 1.0.0.227 corrige a perda da seleção múltipla ao abrir o menu contextual sobre um grupo já selecionado. A validação automatizada e a construção do pacote são gates obrigatórios antes da publicação. O manifesto permanece na versão estável 1.0.0.226 até que o workflow oficial confirme a release e o asset `nexus.zip`. A homologação manual no Foundry VTT 14.360 continua pendente.

A versão 1.0.0.226 passou pela validação automatizada e pela construção do pacote. A publicação estável deve ocorrer pelo workflow oficial, com verificação do asset `nexus.zip` e sincronização do manifesto somente após a confirmação do pacote. A homologação manual no Foundry VTT 14.360 permanece pendente.

## Build em preparação — 1.0.0.226

A correção preserva a identidade dos grupos explicitamente selecionados durante seleção múltipla e mantém os contêineres originais ao criar um grupo pai. A publicação depende de CI, construção do pacote e verificação do asset. A homologação manual no Foundry VTT 14.360 permanece pendente; checkpoint funcional confirmado: 1.0.0.70.

## Build em preparação — 1.0.0.225

A versão 1.0.0.225 prepara a hierarquia visual contextual dos grupos aninhados: bordas internas de componentes ficam ocultas por padrão, a inspeção de um componente revela apenas os membros diretos de seu grupo, e superfícies de subgrupos preservam suas próprias bordas e fundos. A CI e a construção do pacote são gates obrigatórios antes da publicação. A homologação visual e funcional no Foundry VTT 14.360 permanece pendente, especialmente para três níveis de grupos aninhados, seleção contextual, agrupamento/desagrupamento e persistência. O checkpoint funcional confirmado permanece em 1.0.0.70.

## Build em preparação — 1.0.0.224

A versão 1.0.0.224 reúne a correção da continuidade das bordas do Canvas sem suprimir os lados dos componentes em contato, a preservação das cores configuradas durante a seleção, os ajustes de disponibilidade e captura de alvo do comando Desagrupar para grupos aninhados e a restauração do destaque de foco da busca da Biblioteca. A publicação depende dos workflows oficiais, da construção/verificação do ZIP, da release e da sincronização do manifesto; o acionamento estável exige o marcador `[release]` no commit integrado à `main`. A homologação visual e funcional no Foundry VTT 14.360 permanece pendente. O checkpoint funcional confirmado permanece em 1.0.0.70.

## Build em preparação — 1.0.0.223

A versão 1.0.0.223 reúne ajustes de divisórias internas, prevenção de feedback do observador de bordas, resolução hierárquica das superfícies e aplicação do tema de containers a grupos e membros. Os modos de layout já eram aplicados durante a normalização do layout; esta build preserva esse fluxo e não declara uma nova implementação do motor. A publicação depende dos workflows oficiais, da construção/verificação do ZIP e da sincronização do manifesto. A homologação visual e funcional no Foundry VTT 14.360 permanece pendente. O checkpoint funcional confirmado permanece em 1.0.0.70.

## Estado de distribuição — 1.0.0.222 (publicada)

A versão 1.0.0.222 reúne correções de agrupamento, captura da seleção contextual, preservação de subgrupos, validação da hierarquia e contatos simétricos dos cantos do Canvas. A CI, a construção do pacote, a release oficial `v1.0.0.222`, o asset `nexus.zip` e a sincronização do manifesto estável foram confirmados pelo workflow 48393848191. A homologação manual no Foundry VTT 14.360 permanece pendente. O último checkpoint funcional confirmado permanece em 1.0.0.70; a publicação automatizada não o promove.

## Estado de distribuição — 1.0.0.220 (publicada)

A versão 1.0.0.220 reúne a revisão estrutural dos contatos do Canvas, o destaque de seleção de componentes independentes, a consistência de bordas entre Padrão e Edição e a separação entre seleção de componentes e seleção explícita de grupos no menu contextual. A CI, a construção do pacote, a release oficial `v1.0.0.220`, o asset `nexus.zip` e a sincronização do manifesto estável foram confirmados pelo workflow 48317384791. A homologação manual no Foundry VTT 14.360 permanece pendente e deve cobrir agrupamento de componentes independentes, composições mistas, desagrupamento, grupos aninhados, continuidade das bordas e amostragem nos dois modos. O último checkpoint funcional confirmado permanece em 1.0.0.70.

## Estado de distribuição — 1.0.0.219 (publicada)

A versão 1.0.0.219 reúne Configuração e Aparência no modo Edição, corrige seleção/manipulação de componentes independentes e aplica contatos de borda completos e parciais em todo o Canvas. A PR #231 amplia os testes de modos, seleção, geometria e precedência CSS. A CI, a construção do pacote, a release oficial, o asset `nexus.zip` e a sincronização do `manifest.json` para 1.0.0.219 foram confirmados pelo workflow 48304999173. A homologação visual e funcional manual no Foundry VTT 14.360 permanece obrigatória, especialmente para seleção independente, agrupamentos mistos e continuidade das bordas. O último checkpoint funcional confirmado permanece em 1.0.0.70.

## Build em preparação — 1.0.0.218

A versão 1.0.0.218 prepara a correção da seleção, dos agrupamentos e dos cantos conectados do Canvas, sem reconstruir o Canvas nem alterar o modelo de grupos. A PR #230 centraliza a seleção explícita de grupos, preserva seleção múltipla, sincroniza os estados visuais durante cliques e seleção por área e reforça os seletores CSS dos cantos conectados. Os testes automatizados e a construção/verificação do pacote foram aprovados após a integração na `main`, no workflow 48219337194. A homologação funcional no Foundry VTT 14.360 permanece pendente e deve ser realizada manualmente antes de qualquer publicação estável. O `manifest.json` permanece em 1.0.0.217 até que a release e o asset `nexus.zip` da 1.0.0.218 sejam confirmados pelo workflow oficial.

## Controle da versão 1.0.0.216 — revisão integral do Canvas

A versão 1.0.0.216 corrige a participação das superfícies de grupo no cálculo de cantos, a seleção visual de grupos e membros e conflitos na cascata CSS. A CI, a suíte automatizada e a construção do pacote são gates obrigatórios antes da publicação. A validação funcional e visual no Foundry VTT 14.360 permanece manual; a publicação não promove automaticamente o checkpoint funcional, que continua em 1.0.0.70 até homologação documentada.

## Controle da versão 1.0.0.215 — estabilidade do Canvas

A versão 1.0.0.215 reúne correções de flicker, seleção por ponteiro, bordas dos membros de grupos e cantos conectados. A validação automatizada e a construção do pacote foram aprovadas pelo CI. A publicação oficial depende da integração na `main`, confirmação do ZIP `nexus.zip` e execução do workflow de release. A validação funcional e visual no Foundry VTT 14.360 permanece manual; não deve ser declarada concluída apenas com CI.

## Controle da versão 1.0.0.213 (publicada)

A versão 1.0.0.213 integra a revisão estrutural do Canvas, grupos, seleção, redimensionamento e temas da PR #217. A CI aprovou os contratos automatizados, o pacote foi construído e o asset `nexus.zip` foi confirmado na release oficial. O manifesto estável foi sincronizado após a publicação. O teste funcional/visual no cliente real deve ser registrado separadamente; o checkpoint funcional confirmado permanece em 1.0.0.70 até a conclusão da validação manual. Release: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.213.

## Controle da publicação 1.0.0.185

A versão 1.0.0.185 só pode ser publicada depois que os testes automatizados, o pacote e a validação manual no Foundry VTT 14.360 estiverem aprovados. O manifesto estável não deve ser atualizado durante a revisão. A publicação exige integração na `main` com a marca `[release]` e confirmação do asset `nexus.zip` pelo workflow oficial.

## Preparação de atualização — 1.0.0.184

A revisão estrutural está em desenvolvimento na branch `feature/ui-library-sheet-stability-184`. O `system.json` identifica o build em preparação; o `manifest.json` permanece intencionalmente na versão estável 1.0.0.183. O manifesto só será atualizado pelo workflow oficial depois da integração na `main`, validação automatizada, construção do pacote, confirmação do asset `nexus.zip` e publicação da release. A validação visual/funcional no Foundry VTT 14.360 continua sendo manual e não será declarada concluída apenas com CI.

## Estado de distribuição — 1.0.0.183 (publicada)

A versão 1.0.0.183 integra as correções da Biblioteca, fluxos e Canvas. Release: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.183. CI, pacote `nexus.zip`, release oficial e manifesto estável foram confirmados pelo workflow. A validação visual/funcional no Foundry VTT 14.360 permanece manual; o último checkpoint funcional confirmado continua em 1.0.0.70.

## Revisão de interface — 1.0.0.182

A revisão de interface dos painéis flutuantes está em validação. O manifesto estável só será atualizado após CI, construção do pacote, confirmação do asset nexus.zip e publicação pelo workflow oficial. A validação visual/funcional no Foundry VTT 14.360 permanece manual; o último checkpoint funcional confirmado permanece em 1.0.0.70.

## Estado de distribuição — 1.0.0.181 (publicada)

A versão 1.0.0.181 foi integrada à main, validada pelo CI, empacotada em `nexus.zip`, confirmada como asset da release e sincronizada no manifesto estável. Ela reúne correções estruturais da ficha, Biblioteca e Workspace. A publicação foi concluída pelo workflow oficial após todos esses gates. A validação funcional no Foundry VTT 14.360 permanece manual e não é inferida pelo CI. Release: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.181. O último checkpoint funcional confirmado permanece em 1.0.0.70.

## Preparação de distribuição — 1.0.0.180

A revisão 1.0.0.180 corrige persistência do Inspector, foco/camadas, ciclo de vida da última guia, interação das abas e posição da pesquisa. CI, pacote e sincronização do manifesto são gates obrigatórios; a validação funcional no Foundry VTT 14.360 permanece manual. A versão estável continua 1.0.0.179 até a confirmação do pacote e da release pelo workflow oficial.

## Estado de distribuição — 1.0.0.178 (publicada)

A versão 1.0.0.178 foi integrada à main, validada pelo workflow oficial, empacotada em `nexus.zip`, confirmada como asset enviado e sincronizada no manifesto estável.

- `system.json` e `manifest.json` declaram 1.0.0.178 e apontam para https://github.com/yottastrofficial-boop/Nexus/releases/download/v1.0.0.178/nexus.zip.
- Release: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.178.
- CI: 84/84 arquivos de teste aprovados; workflow de validação e publicação concluído com sucesso.
- A validação visual/funcional no Foundry VTT 14 build 360 permanece manual. Importação de Actors, permissões dos compêndios gerenciados, atualização seletiva e janelas precisam ser conferidas no cliente real.
- O último checkpoint funcional confirmado permanece em 1.0.0.70; esta publicação não promove esse checkpoint.

## Estado de distribuição — 1.0.0.177 (publicada)

A versão 1.0.0.177 foi validada pelo workflow oficial, o pacote nexus.zip foi construído e confirmado como asset enviado, e o manifesto estável foi sincronizado.

- system.json e manifest.json declaram 1.0.0.177 e apontam para https://github.com/yottastrofficial-boop/Nexus/releases/download/v1.0.0.177/nexus.zip.
- Release: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.177.
- CI e pacote concluídos com sucesso pelo workflow https://github.com/yottastrofficial-boop/Nexus/actions/runs/46617944489.
- A validação visual/funcional no Foundry VTT 14 build 360 permanece manual. Pop-Out, drag-out, redimensionamento do Grid, árvore profunda e restauração entre janelas precisam ser conferidos no cliente real.
- O último checkpoint funcional confirmado permanece em 1.0.0.70; esta publicação não promove esse checkpoint.

## Estado de distribuição — 1.0.0.176 (publicada)

A versão 1.0.0.176 integra a Biblioteca Explorer V2 e o Workspace multi-janela. A release foi publicada pelo workflow oficial após validação automatizada, construção do pacote e confirmação do asset `nexus.zip`; o manifesto estável foi sincronizado.

- `system.json` e `manifest.json` declaram 1.0.0.176 e apontam para `https://github.com/yottastrofficial-boop/Nexus/releases/download/v1.0.0.176/nexus.zip`.
- Release: `https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.176`.
- CI do HEAD integrado: 297 testes aprovados, 0 falhas, 77/77 arquivos de teste e 90/90 arquivos JavaScript verificados; pacote construído e validado.
- A validação funcional no Foundry VTT 14 build 360 permanece manual. Drag-out, detach/attach, fechamento/recuperação de janelas e restauração após reload ainda precisam de teste no cliente real.
- A consolidação ampla da cascata CSS e a extração de Inspector, renderers e comandos permanecem planejadas; esta release não declara a Explorer V2 integralmente concluída.
## Estado histórico — 1.0.0.171 (base restaurada)

A 1.0.0.171 possui release/tag histórica, mas foi restaurada como base da `main` depois das regressões observadas nas linhas 1.0.0.172 e 1.0.0.173. A versão publicada mais recente é 1.0.0.176; as versões anteriores permanecem preservadas no histórico. A restauração da base não apaga nem reutiliza tags ou releases anteriores.

## Estado de distribuição — 1.0.0.170 (publicada)

A versão 1.0.0.170 corrige o caminho do Inspector no navegador de destino da Biblioteca e a classe de estilo do formulário de nova pasta. A versão 1.0.0.169 já publicou Canvas fixo, janela de ficha fixa, Biblioteca inicial de 900 × 600 px, painéis laterais de 200 px e navegador visual integrado para salvar e escolher destinos. A versão 1.0.0.170 foi publicada após a CI passar (68/68 arquivos de teste), construção do ZIP e confirmação do asset pelo workflow oficial. A release oficial é https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.170. Asset `nexus.zip`: 569.023 bytes; SHA-256 `54102d7b3bdf930f7e466cdae3a3c7be0c15cc455a44f111f8511352ce7a7b61`. Workflow: https://github.com/yottastrofficial-boop/Nexus/actions/runs/46509888791. A validação funcional no Foundry VTT 14.360 continua manual; o checkpoint funcional permanece em 1.0.0.70.

## Versão publicada 1.0.0.166 — Biblioteca e composições

A 1.0.0.166 disponibiliza a nova importação da Biblioteca, cópia independente e referência UUID, organização híbrida, Composições de Conteúdo e o novo fluxo explícito de salvamento da ficha para a Biblioteca.

- `system.json` e `manifest.json` declaram 1.0.0.166.
- Release oficial: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.166.
- Asset `nexus.zip` publicado e verificado: 558.772 bytes.
- CI, regressões e publicação do pacote aprovados no workflow https://github.com/yottastrofficial-boop/Nexus/actions/runs/46355234542.
- A validação funcional no Foundry VTT 14.360 permanece manual: importação de pastas/compêndios, cópia, referência, permissões, organização híbrida, composições, salvar da ficha para a Biblioteca e inserção no Canvas.
- O checkpoint funcional permanece em 1.0.0.70. A publicação não será tratada como confirmação de comportamento visual/funcional no cliente Foundry.

## Estado de distribuição — 1.0.0.165 (publicada)

`system.json` e `manifest.json` declaram 1.0.0.165 e apontam para `https://github.com/yottastrofficial-boop/Nexus/releases/download/v1.0.0.165/nexus.zip`. Workflow oficial `46337017585` concluiu com sucesso: validação, construção do pacote, publicação da release e confirmação do asset `nexus.zip` (542.026 bytes).

- Release: `https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.165`.
- O checkpoint funcional não é promovido: permanece em 1.0.0.70 até validação real no Foundry VTT 14.360.
- A publicação automatizada não substitui o roteiro manual em mundo descartável para drag-and-drop, permissões, persistência e abertura de fichas.

- Cartões guardam referências estáveis e metadados seguros, não snapshots completos nem código executável.
- UUIDs e permissões são revalidados no momento da ação; Actor e Item não são convertidos entre si.
- O filtro de segurança existente para subtipos de Item bloqueados permanece intacto.
- Foundry VTT 14.360 exige validação funcional manual em mundo descartável; CI não substitui drag-and-drop, permissões, persistência e abertura de fichas no cliente real.
- O checkpoint funcional não é promovido automaticamente por esta revisão.

## Preparação da 1.0.0.164 — publicação pendente

A versão 1.0.0.164 está em validação como atualização de metadados do pacote Foundry. Não declara novas funcionalidades.

- `system.json` declara 1.0.0.164 e deve apontar para o ZIP dessa versão.
- `manifest.json` permanece na release estável 1.0.0.163 até CI, empacotamento, publicação e confirmação do asset `nexus.zip`.
- A primeira execução do workflow falhou em contratos de consistência documental; não publicou a release e não sincronizou o manifesto.
- A validação funcional no Foundry não é inferida a partir do bump de versão.

## Estado de distribuição — 1.0.0.163 (publicada)

A versão 1.0.0.163 atualiza os metadados do pacote Foundry e preserva o código funcional já distribuído na 1.0.0.162; não declara funcionalidades novas.

- `system.json` e `manifest.json` declaram 1.0.0.163 e apontam para `https://github.com/yottastrofficial-boop/Nexus/releases/download/v1.0.0.163/nexus.zip`.
- Workflow `46324533974` concluído com sucesso: validação automatizada, construção do pacote, publicação da release, confirmação do asset `nexus.zip` e sincronização do manifesto.
- Asset `nexus.zip` confirmado (533.273 bytes).
- Compatibilidade declarada: Foundry VTT 14, build 360. A validação funcional foi confirmada pelo responsável do projeto; o último checkpoint funcional registrado permanece em 1.0.0.70.

## Estado estável publicado — 1.0.0.162

A 1.0.0.162 distribui a Biblioteca modular, com tipos de cards namespaced/versionados, providers, adaptadores, pastas de módulo e transferência bidirecional de componentes/grupos entre Biblioteca e ficha. A release e o asset `nexus.zip` estão confirmados; o manifesto estável aponta para essa versão. O último checkpoint funcional confirmado permanece em 1.0.0.70.

- Não promover o checkpoint funcional confirmado: permanece em 1.0.0.70 até validação real no cliente Foundry.
- Compatibilidade declarada: mínimo Foundry 14, verified 14.360; inspeção funcional no cliente continua manual.

## Versão em revisão — 1.0.0.160

A versão 1.0.0.160 corrige o Estúdio, o roteamento de temas/fontes/estilos, a consulta de recursos por pasta, as operações de mover e a distinção/removibilidade de atalhos; também evita apagar dados pessoais de temas/fontes durante a inicialização.

- `system.json` e `manifest.json` da versão em desenvolvimento declaram 1.0.0.160 e apontam para o pacote correspondente.
- A versão estável continua 1.0.0.159 até a confirmação do asset `nexus.zip` da 1.0.0.160 pelo workflow oficial.
- Não promover o checkpoint funcional confirmado: permanece em 1.0.0.70 até validação real no cliente Foundry.
- Compatibilidade declarada: mínimo Foundry 14, verified 14.360; inspeção funcional no cliente Foundry continua manual.

## Versão em revisão — 1.0.0.155

A branch `feature/rebuild-design-themes-fonts-20261129` contém a reconstrução do catálogo de temas e fontes. `system.json` declara a versão em revisão 1.0.0.155 e aponta para o pacote da mesma versão; `manifest.json` permanece no canal estável 1.0.0.154 até a validação automatizada, a inspeção visual no Foundry VTT e a publicação oficial. Nenhuma release 1.0.0.155 deve ser anunciada antes desses gates.

## Estado de distribuição — 1.0.0.154 (publicada)

A PR #128 foi integrada à `main` no commit `1c640c459da8fd800beb1733885f7d0cd71bf005`. O workflow `46229263602` concluiu com sucesso: validação automatizada, construção do pacote, publicação da release `v1.0.0.154`, confirmação do asset `nexus.zip` e sincronização do manifesto.

- `system.json` e `manifest.json` declaram 1.0.0.154 e apontam para `https://github.com/yottastrofficial-boop/Nexus/releases/download/v1.0.0.154/nexus.zip`.
- Asset `nexus.zip`: 512.246 bytes; SHA-256 `12cc4b42772e15edee2807f12095d14f012b0d0ed4e6ee63c6a8fa0e9927d218`.
- Compatibilidade declarada: mínimo Foundry 14; `verified: 14.360`. A build 14.371 é a versão estável mais recente consultada, mas não foi testada neste projeto e, portanto, não foi declarada como verificada.
- A validação visual/funcional da Biblioteca no Foundry VTT 14 permanece manual. A publicação não promove o checkpoint funcional: o último checkpoint confirmado continua em 1.0.0.70.

## Estado publicado — 1.0.0.153

O histórico da `main` registra a publicação da 1.0.0.153 após a confirmação do pacote; `system.json` e `manifest.json` declaram a mesma versão e o download correspondente. A validação visual/funcional no Foundry VTT 14 build 360 continua manual.

## Estado publicado — 1.0.0.152

A versão 1.0.0.152 foi publicada e sincronizada pelo workflow oficial após a confirmação do pacote. A validação visual/funcional no Foundry VTT 14 build 360 continua manual.

## Atualização em revisão — 1.0.0.151 (PR #126)

Esta revisão implementa a pré-visualização universal e corrige o Inspector. O manifesto estável permanece na 1.0.0.150 até que CI, pacote ZIP, release e asset sejam confirmados pelo workflow oficial. A inspeção visual no Foundry VTT 14 build 360 continua manual.

## Estado da main — 1.0.0.150 (publicada)

A main contém o cache de mídia lazy e o snapshot público de diagnóstico. A release v1.0.0.143, o asset nexus.zip e a sincronização do manifesto foram confirmados pelo workflow oficial.

- system.json e manifest.json declaram 1.0.0.143 e apontam para o pacote publicado.
- O último checkpoint funcional confirmado no Foundry continua sendo 1.0.0.70; a validação visual/funcional de versões posteriores permanece manual.

## Versão integrada — 1.0.0.150 (PR #125)

A PR #125 foi integrada à main no commit `c8b2ddd434043c0f6426d51ecd29a13575e74639`. O manifesto estável permanece na 1.0.0.143 até a publicação e confirmação do asset da 1.0.0.150.

- system.json declara 1.0.0.150 e aponta para o pacote da mesma versão.
- manifest.json permanece em 1.0.0.143 até o workflow oficial confirmar a release e o asset nexus.zip.
- As tags v1.0.0.144, v1.0.0.145, v1.0.0.146, v1.0.0.147 e v1.0.0.149 foram preservadas porque já apontavam para outros commits; a publicação desta revisão foi renumerada para 1.0.0.150.
- A validação funcional manual no Foundry VTT 14 build 360 continua pendente.

## Estado de distribuição — 1.0.0.142 (publicada)

A otimização de inicialização eager/lazy do Service Registry foi publicada após CI, pacote e asset confirmados. `system.json` e `manifest.json` declaram 1.0.0.142 e apontam para o mesmo ZIP.

- Workflow de release `46099909950` concluído com sucesso.
- Asset `nexus.zip` confirmado (501.325 bytes).
- Teste funcional no Foundry VTT 14 build 360 permanece manual; último checkpoint funcional confirmado: 1.0.0.70.

## Estado de distribuição — 1.0.0.141 (publicada)

A correção de lifecycle do Service Registry foi publicada após CI, pacote e asset confirmados. `system.json` e `manifest.json` declaram 1.0.0.141 e apontam para o mesmo ZIP.

- Workflow de release `46099498524` concluído com sucesso.
- Asset `nexus.zip` confirmado (500.688 bytes).
- Teste funcional no Foundry VTT 14 build 360 permanece manual; último checkpoint funcional confirmado: 1.0.0.70.

## Estado de distribuição — 1.0.0.140 (publicada)

A release estável 1.0.0.140 foi publicada pelo workflow oficial após CI, construção do pacote e confirmação do asset. O manifesto estável e o pacote da main estão sincronizados. A validação visual/funcional no Foundry VTT 14 build 360 permanece manual.

- `system.json` e `manifest.json` declaram 1.0.0.140 e apontam para o ZIP correspondente.
- Asset `nexus.zip` confirmado na release v1.0.0.140 (500.214 bytes).
- O último checkpoint funcional confirmado dentro do Foundry permanece 1.0.0.70 até a validação manual.



## Histórico de distribuição — 1.0.0.137 (publicada)

A versão 1.0.0.137 foi publicada e permanece disponível como release anterior.


## Histórico de distribuição — 1.0.0.136 (publicada)

A versão 1.0.0.136 foi publicada e permanece disponível como release anterior.

## Estado de distribuição — 1.0.0.134 (publicada)

A revisão 1.0.0.134 corrige o dimensionamento efetivo do Grid, reduz os cartões ao conteúdo, restaura prévias de temas com paletas reais, separa Prévia/Detalhes no Inspector, altera a interação das pastas para clique/duplo clique e corrige a mutabilidade das opções ApplicationV2 no Estúdio de Aparência.

- `system.json` declara 1.0.0.134 e aponta para o pacote correspondente.
- `manifest.json` e `system.json` estão sincronizados para 1.0.0.134 após a confirmação do asset `nexus.zip` (489.825 bytes).
- CI e regressões aprovados: 71/71 arquivos JavaScript verificados e 52/52 arquivos de teste aprovados; pacote ZIP gerado, release publicada e manifesto sincronizado.
- Validação manual pendente no Foundry VTT 14 build 360: dimensões 32/64/128, títulos longos, miniaturas e fallback, paletas de temas, abas Prévia/Detalhes, clique/duplo clique/teclado em pastas e abertura do Estúdio de Aparência.
- A publicação do pacote não promove automaticamente a versão a checkpoint funcional; o último checkpoint funcional confirmado permanece 1.0.0.70 até validação no cliente real.

## Estado de distribuição — 1.0.0.133

A versão 1.0.0.133 foi publicada e atualiza a Biblioteca Universal com Grid adaptativo, prévias proporcionais em 32/64/128 CSS px, ícone alternativo quando miniaturas não estão disponíveis, estrutura separada para Grid/Lista, pastas fora das facetas, prévias tipográficas compactas e favoritos reposicionados. Os workflows de validação, regressão e empacotamento foram aprovados no Pull Request #117 e na publicação da release; o roadmap e a visão do projeto também refletem a versão publicada 1.0.0.133.

- `system.json`: 1.0.0.133; download aponta para `v1.0.0.133/nexus.zip`.
- `manifest.json` foi sincronizado para 1.0.0.133 após a confirmação do asset `nexus.zip`.
- Validação visual/funcional pendente no Foundry VTT 14 build 360: tamanhos 32/64/128, miniaturas de imagens, fallback, fontes, temas, cenas, favoritos, pastas e larguras variadas da janela.
- A publicação do pacote não promove automaticamente a versão a checkpoint funcional; a confirmação manual no cliente real continua necessária.

## Estado de distribuição — 1.0.0.132

A 1.0.0.132 atualiza a Biblioteca com tabela alinhada de três colunas, ordenação pelo cabeçalho Nome, cards compactos de fontes/temas e Inspector com descrição abaixo da prévia. Também documenta a diferença entre mover referências em pastas lógicas e mover fisicamente arquivos no servidor, além do uso do libraryStore para configurações pequenas.

- `system.json` em preparação: 1.0.0.132; download aponta para `v1.0.0.132/nexus.zip`.
- `manifest.json` permanece em 1.0.0.131 durante a validação; o workflow sincroniza após release e asset verificado.
- CI e pacote devem validar sintaxe, contratos, suíte completa e integridade do ZIP.
- Validação visual/funcional pendente no Foundry VTT 14 build 360: colunas Nome/Categoria/Tipo, alternância A–Z/Z–A, cards compactos, preview do Inspector e movimentação lógica de mídia.
- A publicação do pacote não promove automaticamente o checkpoint funcional; a confirmação manual no cliente real continua necessária.

## Estado de distribuição — 1.0.0.129

A 1.0.0.129 corrige a pesquisa com borda única, breadcrumb com ícone e alinhamento, lista com célula Nome composta e colunas alinhadas, resize de colunas, modos de ordenação completos, sugestões pesquisáveis de categoria/etiqueta e prévias de fonte/tema. A migração de "Temas" para "Coleções visuais" altera apenas o nome da pasta padrão. O manifesto estável permanece na 1.0.0.128 até o workflow publicar e confirmar o ZIP 1.0.0.129.

- `system.json` candidato: 1.0.0.129; download aponta para `v1.0.0.129/nexus.zip`.
- `manifest.json` permanece em 1.0.0.128 durante a validação; o workflow deve sincronizá-lo somente após a release e o asset.
- CI, pacote e publicação desta revisão ainda precisam ser confirmados pelo workflow.
- Validação visual/funcional pendente no Foundry VTT 14 build 360: borda única de pesquisa, breadcrumb, alinhamento da lista, arraste das colunas, ordenação, filtros e previews.
- O último checkpoint funcional confirmado permanece 1.0.0.70 até validação documentada no cliente real.

## Estado de distribuição — 1.0.0.126 (2026-11-26)

A preparação da 1.0.0.126 atualizou também README, roadmap e visão do projeto para distinguir a versão em preparação da versão estável do manifesto.

A PR #110 foi integrada à branch `main` no commit `01199132eb06a14a5e6b6dc663d3e5f99a62e4de`. A release `v1.0.0.125` foi criada antes dessa integração e, portanto, não contém a janela da Biblioteca com abas. A versão em preparação para distribuir essas alterações é `1.0.0.126`.

- `system.json` declara a versão em preparação 1.0.0.126 e o endereço de download correspondente.
- O workflow `.github/workflows/release.yml` valida testes, gera `nexus.zip`, publica a tag/release e só então sincroniza `manifest.json` e os metadados de download.
- O manifesto estável deve permanecer na última release publicada até o workflow confirmar o asset `nexus.zip` da 1.0.0.126.
- A nova janela da Biblioteca requer validação visual/funcional no Foundry VTT 14 build 360: abas, histórico, breadcrumb, comandos, exclusão/renomeação, redimensionamento e persistência.
- A publicação e a CI não promovem automaticamente o checkpoint funcional. O último checkpoint confirmado no cliente Foundry permanece 1.0.0.70 até validação documentada.

## Revisão arquitetural 1.0.0.125 — bootstrap por dependências (2026-11-26)

A versão 1.0.0.124 foi publicada com o registro de serviços e contratos de eventos. A 1.0.0.125 migra os serviços centrais para factories e dependências explícitas, mantendo a API pública `game.nexus.*`. CI, pacote, release e manifesto serão confirmados pelo workflow. A validação funcional/visual no Foundry VTT 14 build 360 permanece pendente. A modernização da ficha, listeners, Biblioteca, CSS e templates continuará por etapas; esta atualização não representa a refatoração integral concluída.

## Revisão atual 1.0.0.123 — Biblioteca hierárquica

A PR #107 prepara a 1.0.0.123 com a nova taxonomia da Biblioteca, pastas hierárquicas, menus contextuais, criação de assets/atalhos/layouts/componentes e previews sem painel interno. A publicação estável depende da validação automatizada e da integração com o marcador [release]. A validação visual/funcional no Foundry VTT 14 build 360 continua pendente; não declarar novo checkpoint funcional antes do retorno do usuário.

## Estado da revisão 1.0.0.122 — Biblioteca e transferência

A versão 1.0.0.122 está em revisão na PR #106. Ela acrescenta pesquisa estruturada, indexação ampliada de compêndios, arraste nativo por UUID e inserção de componentes pessoais no Canvas; também fixa a janela da ficha em 800 × 836 px. CI e testes automatizados ainda precisam concluir nesta revisão. A validação visual no Foundry VTT 14 build 360 permanece pendente, portanto esta em revisão não é um novo checkpoint funcional.

## Estado publicado mais recente na main — 1.0.0.121

A 1.0.0.121 é a versão publicada mais recente na main antes da integração da PR #106. A publicação e o manifesto confirmam a disponibilidade do pacote, mas não substituem a avaliação manual no Foundry. O último checkpoint funcional confirmado permanece 1.0.0.70.

## Registro de código 1.0.0.121

A revisão corrige os fluxos de diálogo da Biblioteca, a apresentação dos filtros/pesquisa, miniaturas e altura inicial da ficha. A aprovação de CI e publicação do pacote não equivale a validação funcional no Foundry. O último checkpoint funcional confirmado permanece 1.0.0.70 até avaliação manual.

## Atualização 1.0.0.119
A versão 1.0.0.119 em validação preserva a geometria nativa da sidebar V14, corrige a estrutura de seletores dos controles, remove a coluna fantasma do Canvas e limpa o alvo do Inspector ao limpar seleção. A release depende do CI; o último checkpoint funcional confirmado permanece 1.0.0.70 até validação no Foundry real.

## Estado atual da main

A versão publicada em preparação para validação é **1.0.0.119**. CI e pacote ainda precisam concluir a execução desta revisão; a confirmação visual/funcional no Foundry VTT 14 build 360 permanece pendente. O último checkpoint funcional confirmado continua sendo **1.0.0.70**.

# Política de versões e checkpoints estáveis

## Objetivo

Manter a branch `main` utilizável e auditável, sem confundir publicação de pacote, CI verde e estabilidade funcional. O histórico Git e as releases preservam versões anteriores; a limpeza deve atuar na árvore e nas branches ativas, não apagar o histórico.

## Ciclo recomendado

1. Desenvolver correções em incrementos pequenos e isolados.
2. Adicionar testes de regressão antes ou junto da alteração.
3. A cada 3 a 5 atualizações relevantes, ou antes de uma mudança estrutural, revisar estabilidade.
4. Escolher como checkpoint somente uma versão que cumpra todos os critérios abaixo.
5. Registrar o checkpoint e as limitações antes de iniciar a etapa seguinte.
6. Remover protótipos da árvore ativa apenas depois de identificar consumidores e registrar sua função/resultado em `docs/archive/`.

## Critérios mínimos para declarar uma versão funcionalmente estável

- Workflows de validação e empacotamento aprovados.
- Nenhum defeito conhecido bloqueia fluxos essenciais.
- Os fluxos afetados foram testados dentro do Foundry VTT 14, não apenas por testes estáticos.
- Persistência, migração e compatibilidade de dados existentes foram verificadas quando aplicáveis.
- Changelog registra mudanças, limitações e testes pendentes.
- A versão é adequada como base para uma etapa futura sem depender de correções urgentes conhecidas.

## Estado de referência — 2026-11-25 (release 1.0.0.117 publicada; validação funcional pendente)

- **Versão estável publicada na main e no manifesto:** `1.0.0.117`; CI (64/64 scripts, 43/43 arquivos de teste), ZIP (443.848 bytes), release, asset e manifesto confirmados. A validação manual no Foundry ainda está pendente.
- **Última versão estável anterior:** `1.0.0.115`; release, ZIP e manifesto confirmados.
- **Última versão estável anterior:** `1.0.0.107`; release, ZIP e manifesto confirmados antes da sincronização da .108.
- **Teste manual pendente:** a versão `1.0.0.117` corrige o rail direito, a seleção/alvo do inspetor e a abertura de Propriedades pelo Canvas. Confirmar rails e botões individuais, troca/edição de layouts, Biblioteca, seleção simples/múltipla, edição de grupos, foco, re-renderização e console no Foundry VTT 14 build 360. Revalidar também os 10 slots da Hotbar, Players, ícones e fontes. A publicação não promove automaticamente a versão a checkpoint funcional.
- **Manutenção em main:** commit `34c114539e04e67151dbcf806283503e91c3cdf0` isola o sidebar das regras globais de tipografia, consolida estilos e amplia os testes de regressão; CI e empacotamento aprovados.
- **Limitação explícita:** o usuário instalou a versão .113 e relatou que a navegação horizontal continuava comprimida; por isso, a abordagem foi abandonada. A .114 removeu os overrides estruturais da sidebar; a .115 corrigiu regras tipográficas legadas; a .116 separou os botões de layout em controles flutuantes e simplificou as molduras externas da Hotbar e da lista de jogadores. A confirmação visual/funcional de sidebar, ícones e Estúdio no cliente real ainda está pendente. O checkpoint funcional permanece em `1.0.0.70`.
- **Distribuição:** a `1.0.0.111` foi autorizada para publicação antecipada. O manifesto estável só será sincronizado após CI, empacotamento e confirmação do asset; o checkpoint funcional permanece em `1.0.0.70` até validação no Foundry real.
- **Sincronização:** o workflow só atualiza o manifesto original depois de aprovar os testes, gerar o ZIP e confirmar o asset `nexus.zip`.
- **Último checkpoint funcional confirmado no Foundry:** `1.0.0.70`.
- **Ambiente-alvo:** Foundry VTT 14, build 360.
- A aprovação do CI e a publicação de um ZIP demonstram que o artefato foi validado automaticamente e disponibilizado; não demonstram, por si só, que ficha, Biblioteca, Lógica, Mídia e persistência funcionam corretamente no cliente.

## Regras obrigatórias de versionamento e migração

- Toda mudança no formato persistido incrementa `NEXUS_PROPERTY_SCHEMA_VERSION` quando aplicável.
- Toda nova versão de schema recebe migração explícita, idempotente e coberta por testes com Actors antigos.
- Migrações preservam propriedades desconhecidas, layouts, componentes, grupos, aliases e dados personalizados que não estejam diretamente envolvidos na mudança.
- Um sistema antigo nunca deve rebaixar um Actor com versão de schema superior.
- Mudanças distribuídas ao Foundry exigem nova versão e novo pacote; não reutilizar a mesma versão para forçar atualização do cliente.
- `system.json.download` aponta para o pacote da versão declarada em `system.json`; `manifest.json` aponta para a última versão estável confirmada.
- Uma versão só é declarada funcionalmente estável após validação no Foundry real.

## Publicação no GitHub Actions

- O workflow executa validação e empacotamento em pushes e pull requests.
- Uma release estável só é publicada por um commit na branch `main` cuja mensagem contenha o marcador exato `[release]`.
- Antes da publicação, a suíte automatizada e o ZIP são validados.
- Depois de confirmar o asset `nexus.zip`, o workflow atualiza o `manifest.json` original para a release estável publicada.
- Se validação, empacotamento, publicação ou verificação do ZIP falhar, o manifesto não avança.
- O manifesto e o pacote devem apontar para versões coerentes; a base de desenvolvimento pode avançar sem alterar o download estável.

## Estabilidade funcional

A publicação de uma release estável não equivale a checkpoint funcional. A evidência visual enviada após a instalação da 1.0.0.106 confirma que o sidebar permanece defeituoso. A promoção do checkpoint depende da execução e do registro dos testes no Foundry VTT 14 build 360, conforme os critérios desta política.

## O que é preservado

- Releases e tags publicadas são preservadas como histórico.
- O histórico Git é o registro permanente das alterações, inclusive protótipos e etapas instáveis.
- Branches antigas podem ser arquivadas ou excluídas somente após comparação com a main e confirmação de que commits exclusivos foram preservados ou deliberadamente descartados.
- A limpeza remove duplicações e código obsoleto da árvore ativa, não reescreve o histórico do projeto.

## Próximo checkpoint

A próxima versão funcionalmente estável deve passar por uma rodada de validação documentada no Foundry VTT 14 build 360. O relatório deve registrar: ambiente, versão instalada, Actors novos e antigos, fluxos testados, resultado, erros de console e evidências de persistência. Até essa validação, manter 1.0.0.70 como último checkpoint funcional confirmado.


## Atualização de código 1.0.0.120

O pacote versão em preparação adiciona estado canônico para seleção e Inspector e isola as Configurações nativas dos estilos genéricos. Essas alterações passaram por CI automatizado, mas não alteram o último checkpoint funcional confirmado: 1.0.0.70, até avaliação manual no Foundry VTT 14.


## Atualização da implementação — 1.0.0.231

O Canvas passou a representar grupos como containers DOM hierárquicos que abrigam componentes diretos e subgrupos. Para compatibilidade, os elementos continuam usando coordenadas do plano global do Canvas; coordenadas locais, clipping e quadros independentes permanecem etapas futuras. A validação no Foundry VTT real continua obrigatória.
