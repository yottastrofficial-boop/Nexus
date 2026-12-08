## NEXUS 1.0.0.210 — Validação do Canvas

- Isola as interações de edição e modo de uso e cancela gestos incompletos com rollback do estado temporário.
- Consolida a superfície compartilhada dos grupos e os realces de seleção dos membros relacionados.
- Preserva vínculos internos ao copiar, colar e duplicar composições completas.
- Amplia os contratos automatizados para histórico, undo/redo, molduras manuais, `layoutOrigin`, vínculos e camadas.
- CI e pacote candidato aprovados; a validação visual/funcional no Foundry VTT 14.360 permanece pendente.

## NEXUS 1.0.0.209 — Estabilização de grupos do Canvas

- Preserva molduras manuais durante a gravação e calcula limites automáticos de grupos superiores com base nas molduras dos subgrupos visíveis.
- Respeita bloqueios de grupos descendentes em movimentos e redimensionamentos por mouse e teclado.
- Evita estado de gesto preso após cliques que não iniciam movimento e impede que cliques secundários iniciem arraste.
- Corrige a seleção de grupos completos para manter uma superfície visual contínua, sem bordas individuais entre componentes.
- Não altera o schema persistido. CI aprovada (118/118 testes e 110/110 scripts); pacote e manifesto publicados em 1.0.0.209. A validação funcional no Foundry VTT 14.360 permanece pendente.

## NEXUS 1.0.0.208 — Recuperação do Canvas e dos painéis

- Recupera a experiência da ficha a partir do checkpoint funcional 1.0.0.192, reintegrando os painéis independentes ApplicationV2, Inspector, navegação de ferramentas e editor de Comportamento.
- Preserva melhorias posteriores de hierarquia, composição, geometria de grupos, molduras manuais, redimensionamento, bloqueios e seleção quando integradas e cobertas pelos contratos.
- O Canvas é editado pelo modo Aparência nesta implementação recuperada; os cenários Playwright foram ajustados para esse comportamento.
- CI e empacotamento da candidata: em validação para 118/118 arquivos de teste. Os sete cenários do harness Playwright ainda exigem execução em Foundry VTT 14.360 real.
- O manifesto estável permanece em 1.0.0.192 até a publicação e confirmação do asset da Release 1.0.0.208.
- Último checkpoint funcional confirmado: 1.0.0.192.

## NEXUS 1.0.0.207 — Grupos e subgrupos do Canvas

- Unifica o cálculo das molduras na composição de layouts, renderização, alinhamento, arraste, redimensionamento e teclado.
- A moldura automática de um grupo superior considera as molduras manuais visíveis dos subgrupos; subgrupos ocultos não ampliam seus limites.
- Mover um grupo superior desloca os descendentes e mantém sincronizadas as molduras manuais dos subgrupos.
- Bloqueios são respeitados por mouse, teclado e seleção múltipla; membros bloqueados não são deslocados indiretamente.
- A seleção preserva os estilos individuais dos componentes, alterando somente o contorno.
- CI da PR #205: 109/109 arquivos de teste aprovados. A validação Playwright em uma instância real do Foundry VTT 14.360 permanece pendente.
- Último checkpoint funcional confirmado: 1.0.0.192.

## NEXUS 1.0.0.205 — Trilhos laterais, seleção e superfícies de grupos

- Reposiciona os trilhos laterais dentro da janela da ficha e preserva a restauração dos elementos originais no ciclo de renderização.
- Limita o destaque de seleção ao contorno do componente ou da superfície do grupo selecionado.
- Unifica visualmente os membros dos grupos, sem bordas ou fundos individuais que criem divisórias internas.
- Inclui superfícies de grupos e componentes soltos no cálculo de contatos de bordas e cantos, respeitando a hierarquia de grupos aninhados.
- CI Validate NEXUS e Validate and Release aprovadas; pacote `nexus.zip` construído, verificado e publicado na Release v1.0.0.205; `system.json` e `manifest.json` sincronizados.
- Validação visual/funcional manual no Foundry VTT 14.360: pendente; último checkpoint funcional confirmado: 1.0.0.192.

## NEXUS 1.0.0.204 — Correção das interações do Canvas

- Preserva a seleção ao clicar nos controles flutuantes de Agrupar/Desagrupar pertencentes à própria ficha.
- Preserva a seleção durante a interação com o menu contextual universal do Canvas; cliques em outra ficha ou em controles externos continuam encerrando a seleção.
- Associa o menu contextual à ficha que o abriu, evitando que uma ficha preserve a seleção de outra.
- Corrige o listener do evento de seleção para observar o evento emitido pela raiz da ficha.
- Adiciona testes para os limites de interação, isolamento entre fichas e preservação dos IDs selecionados antes da execução das ações.
- Não altera o formato persistido de layouts, componentes, grupos ou dados do Actor.
- Validação visual/funcional manual no Foundry VTT 14.360: pendente; último checkpoint funcional confirmado: 1.0.0.192.

## NEXUS 1.0.0.203 — Publicada: controles e contatos do Canvas

- Adiciona controles flutuantes de Agrupar e Desagrupar no modo Configuração, sincronizados com a seleção.
- Preserva as cores originais de cards, ícones e textos durante a seleção.
- Restaura o contato entre cantos e bordas de componentes soltos, membros do mesmo grupo direto e superfícies de grupos.
- Retifica somente os cantos que efetivamente encontram outra borda ou canto; contato lateral é tratado separadamente.
- CI Validate NEXUS e Validate and Release: aprovadas; suíte completa com 108/108 arquivos de teste.
- Pacote nexus.zip construído, ZIP verificado, Release v1.0.0.203 publicada e asset confirmado.
- system.json e manifest.json sincronizados em 1.0.0.203.
- Validação visual/funcional manual no Foundry VTT 14.360: pendente; último checkpoint funcional confirmado: 1.0.0.192.

## Pendências de validação manual — Foundry VTT 14.360

A automação e a publicação da 1.0.0.204 não substituem a conferência no cliente real. Executar em mundo descartável, com dados temporários:

- [ ] Abrir a ficha e alternar entre Padrão, Configuração e Edição; conferir trilhos, navegação de layouts e foco.
- [ ] Selecionar um e vários componentes; confirmar habilitação dos controles Agrupar/Desagrupar e executar as duas operações.
- [ ] Testar grupos aninhados, cópia, recorte, colagem, duplicação, exclusão e preservação das relações.
- [ ] Mover e redimensionar molduras de grupos pelas alças; confirmar que os componentes internos não são escalados e que a geometria persiste após salvar/reabrir.
- [ ] Testar snap, guias, bloqueios e cancelamento/perda de captura do ponteiro; confirmar que a ficha não fica travada.
- [ ] Conferir contato de cantos/bordas em componentes soltos, membros do mesmo grupo e superfícies de grupos; confirmar isolamento entre grupos e cores originais durante a seleção.
- [ ] Abrir/fechar a Biblioteca, salvar e inserir recursos; testar os fluxos de arrastar/soltar que forem suportados pelo tipo de documento.
- [ ] Criar, editar, salvar, reabrir e simular um Fluxo; só então testar execução real e permissões.
- [ ] Registrar versão carregada, erros do console e resultados; remover os dados temporários ao terminar.

## NEXUS 1.0.0.202 — Correções do Canvas e dos grupos hierárquicos

- Restaura o menu contextual universal completo e as operações de agrupamento, criação de subgrupos, vínculo e desagrupamento.
- A criação de um grupo preserva subgrupos completos, relações de parentesco e componentes diretamente selecionados.
- Desagrupar remove somente um nível da hierarquia, sem apagar nem achatar a composição restante.
- Copiar, recortar, colar e duplicar preservam a estrutura e remapeiam IDs internos.
- A movimentação desloca os descendentes juntos; a moldura manual continua independente das dimensões dos componentes.
- Modos Padrão e Configuração permanecem no menu nativo; grade, trilhos e refinamentos dos cards mantidos.
- CI, regressões, validação do pacote e construção do ZIP aprovados. A validação visual/funcional manual no Foundry VTT 14.360 permanece pendente.

## Histórico — NEXUS 1.0.0.201 — Hierarquia de grupos e refinamento do Canvas

- Corrige o uso do modo Configuração nas interações de Canvas e unifica a renderização inicial e a renderização após gestos.
- Preserva a hierarquia ao mover vários grupos, impede ciclos em todos os tipos de reparenting e mantém a seleção após operações em lote.
- Molduras manuais e origens de layout acompanham grupos e subgrupos em layouts automáticos, cópia, duplicação e Biblioteca.
- A divisória abaixo dos títulos dos cards foi removida.
- Testes automatizados e construção do pacote: aguardando a CI desta revisão.
- Validação visual/funcional manual no Foundry VTT 14.360: pendente.

## Histórico — 1.0.0.198 — Molduras independentes de grupos no Canvas

- A moldura do grupo passa a aceitar dimensões próprias, sem escalar nem reposicionar os componentes internos.
- Grupos antigos continuam com limites automáticos até o primeiro redimensionamento explícito.
- O movimento de um grupo desloca seus componentes, sua moldura e as molduras manuais dos subgrupos aninhados.
- Alinhamento inteligente e limites do Canvas consideram as molduras independentes.
- Duplicação preserva a geometria manual e desloca a moldura junto com a composição.
- Testes unitários, contratos automatizados, CI e validação do pacote aprovados.
- Validação visual/funcional manual no Foundry VTT 14.360: pendente.

## NEXUS 1.0.0.197 — revisão estrutural do Canvas

- Criação e desagrupamento reestruturados para preservar a hierarquia e evitar ciclos ou remoções indevidas.
- Cópia, colagem e duplicação preservam subgrupos e remapeiam todos os IDs internos.
- Exclusão de componentes mantém grupos ancestrais enquanto houver descendentes.
- Redimensionamento de componentes respeita os limites do Canvas e a unidade de dimensão de 10 px.
- Guias inteligentes deixam de alinhar um elemento contra o próprio grupo.
- Prévia de arraste da Biblioteca/Foundry não disputa o arraste da paleta de componentes.
- Observers de geometria são limpos no fechamento da ficha; operações de grupos grandes usam cálculos reduzidos.
- Testes de regressão dedicados adicionados. CI: aguardando execução da PR.
- Validação visual/funcional real no Foundry VTT 14.360: pendente.

**Limitação daquela versão:** as superfícies de grupo ainda não tinham redimensionamento independente. Essa limitação foi resolvida na 1.0.0.198, que introduziu molduras manuais independentes e alças de redimensionamento sem escalar os componentes internos.

## NEXUS 1.0.0.196 — Canvas-only preparado; validação manual pendente

- Simplifica temporariamente a ficha para exibir o Canvas e o layout ativo, ocultando navegação de ferramentas e páginas.
- Mantém o Inspetor de Propriedades funcional por menu contextual e duplo clique; painéis administrativos continuam bloqueados nesta etapa.
- Preserva os dados, IDs, schemas, flags, formatos de layout, seleção e interações centrais do Canvas.
- Versão do pacote e manifestos preparados para 1.0.0.196; publicação estável depende da conclusão do workflow oficial.
- A validação automatizada deve ser aprovada no CI; a validação visual/funcional manual no Foundry VTT 14.360 ainda está pendente.

## NEXUS 1.0.0.195 — publicação preparada; validação manual pendente

- Limpeza dos estilos residuais da antiga navegação lateral, da rail de aparência e das sidebars removidas.
- Atualização dos helpers internos de foco e posicionamento e remoção de imports/dependências sem uso, preservando as dependências ainda utilizadas pelos listeners filhos.
- Preserva a toolbar horizontal, os painéis ApplicationV2, a Biblioteca Universal, os contratos públicos, os dados persistidos e as rotinas de migração.
- PR #188 preparada para integração; versão do pacote e manifestos atualizados para 1.0.0.195.
- CI automatizada: 107/107 arquivos de teste aprovados; validação do pacote e integridade do ZIP aprovadas.
- A validação visual/funcional manual no Foundry VTT 14.360 ainda está pendente; o último checkpoint funcional confirmado permanece em 1.0.0.192.

## NEXUS 1.0.0.194 — publicada; validação manual pendente

- Integração da reconstrução da navegação e dos menus da ficha, com seis painéis ApplicationV2 independentes e Biblioteca Universal separada.
- Canvas lógico padronizado em 800 × 800 px, com rolagem em telas menores.
- Inspector, árvore de Camadas, hierarquia de grupos, visibilidade, bloqueio e ordenação refinados.
- CI, validação do pacote e empacotamento aprovados no commit integrado à main; o workflow oficial publicou a release e sincronizou o manifesto.
- Release oficial publicada: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.194; pacote: https://github.com/yottastrofficial-boop/Nexus/releases/download/v1.0.0.194/nexus.zip.
- SHA-256 do asset `nexus.zip`: `84e77c09b526ca5c1a1487f4bcdfd265c47bc8d5460c43e5ecc8c3a75a0f85ca`.
- Workflow oficial Validate and Release: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47621277606; Validate NEXUS: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47621277614. Ambos concluídos com sucesso; manifesto e metadados do pacote sincronizados após a confirmação do asset.
- Publicação autorizada pelo responsável para instalação e validação prática no Foundry VTT 14.360.
- A validação visual/funcional manual da 1.0.0.194 permanece pendente; último checkpoint funcional confirmado: 1.0.0.192.

## NEXUS 1.0.0.192 — ficha e menus aprovados; publicação em preparação

- PR #182 integrada à main pelo commit `ec275897da8358fd31513dfa0eba3205d5d44af9`.
- Reconstrói a navegação da ficha com sete botões flutuantes individuais e preserva o trilho direito, as abas de layout e a criação de páginas.
- Mantém os seis painéis ApplicationV2 independentes e a Biblioteca Universal como aplicação separada, com abertura contextual para o Actor atual.
- Extrai projeções de aliases, propriedades nativas, camadas, grupos e apresentação visual para módulo dedicado.
- Corrige a sincronização do estado ativo dos botões ao fechar painéis.
- CI aprovada: sintaxe 107/107, suíte 105/105, build e integridade do ZIP.
- O responsável do projeto testou e aprovou a ficha e os menus no Foundry VTT 14.360 em 2026-12-06.
- Publicação da release 1.0.0.192 e sincronização de manifest.json/system.json em preparação pelo workflow oficial.
- Último checkpoint funcional confirmado: 1.0.0.192.

## NEXUS 1.0.0.191 — publicada; validação funcional pendente

- Redesenha a apresentação dos seis painéis de ferramentas: Aparência, Propriedades, Camadas, Estrutura de dados, Configurações e Comportamento.
- Padroniza a hierarquia visual e as descrições contextuais, preservando as janelas externas de 400 × 600 px.
- Mantém a Biblioteca Universal independente, com dimensão de 900 × 600 px e apresentação harmonizada.
- Preserva IDs, atributos data-*, eventos, seleção, serviços, dados e persistência existentes.
- PR #178 integrada à main; CI, contratos automatizados e empacotamento aprovados.
- Playwright não foi utilizado por decisão de escopo. A validação visual/funcional no Foundry VTT 14.360 não foi realizada.
- Release `v1.0.0.191` e asset `nexus.zip` publicados; `system.json` e `manifest.json` sincronizados pelo workflow oficial.
- O último checkpoint funcional confirmado permanece em 1.0.0.70.

## NEXUS 1.0.0.190 — publicada; validação funcional pendente

- Reverte a consolidação de Propriedades, Camadas e Comportamento em uma única janela; cada ferramenta volta a ter sua própria janela ApplicationV2.
- Padroniza as janelas de ferramentas em 400 × 600 px e posiciona os três editores lado a lado quando a tela permite.
- Mantém raízes DOM por chave para atualizar os editores mesmo quando suas janelas estão fechadas.
- Corrige o caminho de atualização do editor de Comportamento após o reparenting e reforça a criação de fluxos.
- Substitui a camada visual específica dos painéis por um padrão único carregado depois do Design System.
- Não altera schemas, flags, IDs persistidos, layouts, permissões, dados de Actor ou API pública.
- CI e empacotamento da PR #176 aprovados; a validação visual/funcional real no Foundry VTT 14.360 e os cenários Playwright autenticados permanecem pendentes.
- A publicação da 1.0.0.190 foi autorizada apesar dessa pendência; o manifesto estável só será atualizado após o workflow confirmar a release e o ZIP.
- O último checkpoint funcional confirmado permanece em 1.0.0.70.

## NEXUS 1.0.0.189 — publicada; validação funcional pendente

- As PRs #172, #173 e #174 estão integradas à `main`.
- `system.json` declara 1.0.0.189 e aponta para o pacote correspondente.
- Release `v1.0.0.189` e asset `nexus.zip` publicados; `system.json` e `manifest.json` sincronizados pelo workflow oficial.
- CI e pacote automatizado devem passar novamente no commit de publicação.
- A validação Playwright e visual no Foundry VTT 14.360 permanece manual; o checkpoint funcional segue em 1.0.0.70.

## Workspace da ficha — registro central e ciclo de abertura (integrado na main)

- PR #172 integrada: `1cc20e5d6d6afd2b6e817e6cba904ddeec3f5e19`.
- PR #173 integrada: `6bf774bb2100d7f510ddacc44ddc7adf1f44681b`.
- PR #174 integrada: `ab37baf9780d381751032d24f8a100b1b7199498`.
- Centraliza os sete destinos do trilho esquerdo em `scripts/sheets/sheet-tool-registry.js`, com títulos, dimensões, ícones e ordem de navegação.
- Mantém separadas a ordem canônica dos painéis e a ordem visual do trilho.
- A ficha passa a consumir o registro para construir os botões e resolver metadados das janelas.
- Preserva o trilho direito de páginas/layouts e a Biblioteca Universal como aplicação independente.
- Preserva a janela única do Inspector para Propriedades, Organização e Comportamento.
- Adiciona testes de identidade, ordem, dimensões, acessibilidade e integração do registro.
- Nenhum schema, flag, layout, dado de Actor, versão ou manifesto é alterado.
- A PR #174 serializa a abertura concorrente por ficha, faz solicitações repetidas aguardarem a mesma renderização, evita roubo de foco ao restaurar janelas e limpa promessas pendentes no teardown.
- O harness Playwright local ganhou cenários de Inspector: abertura repetida, três abas, fechamento/reabertura e isolamento entre fichas.
- Testes Node, CI e validação automatizada do pacote aprovados nos HEADs finais das PRs. Playwright exige Foundry VTT 14.360 local, mundo descartável e autenticação GM; ainda não executado.
- A consolidação visual do Workspace e a limpeza de CSS continuam etapas posteriores; nenhuma ferramenta foi removida ou fundida além do Inspector.
- Código integrado na `main`; publicação 1.0.0.189 preparada pelo workflow oficial. Validação funcional manual no Foundry ainda pendente.

## Modernização ampla da ficha — código integrado; validação manual pendente (5 de dezembro de 2026)

- Integração: PR #172; base de desenvolvimento `main` 1.0.0.188.
- Extrai a renderização DOM contextual do Inspector (aproximadamente 25,8 KB) de `NexusActorSheet._setSelection()` para `scripts/sheets/sheet-inspector-renderer.js`.
- Reúne Propriedades, Organização e Comportamento em uma única janela ApplicationV2 com três abas internas, preservando os três painéis e seus listeners originais.
- Mantém os botões das barras laterais como atalhos para a aba correspondente, sincroniza o destaque da barra e preserva a aba ativa durante re-renderizações.
- Adiciona navegação por teclado (setas, Home e End) e relações ARIA entre abas e painéis.
- Mantém seleção visual, destaque do Canvas e estado canônico na ficha; o novo módulo recebe dependências explicitamente.
- Preserva contratos de propriedades, grupos, fórmulas, mídia, apresentação e comportamento.
- Adiciona testes de contrato para o renderizador e para alternância/acessibilidade das abas do Inspector.
- Corrige os atalhos do Canvas e a proteção de exclusão de tokens para consultar o registro real de janelas flutuantes, já que o conteúdo é reparentado para ApplicationV2.
- Adiciona testes para estado de painel aberto, foco dentro de janelas flutuantes e preservação do contexto ao interagir com os trilhos.
- Restaura o arraste de grupos pelas superfícies; aplica a última posição do ponteiro antes de salvar; protege gestos com `pointerId` e `lostpointercapture`.
- Mantém cores configuradas e estilo de grupos aninhados consistentes entre renderização inicial e re-renderização após gestos.
- Auditoria estática confirma aplicação de tema ao Canvas, ficha e janelas ApplicationV2; limpeza do CSS legado fica condicionada à comparação visual no Foundry.
- Testes atuais da branch: 101/101 arquivos aprovados e 105/105 scripts com sintaxe válida.
- Mantém Aparência, Configurações do Canvas, Estrutura de dados e Biblioteca como ferramentas distintas após auditoria de responsabilidades; Comportamento entra no Inspector por compartilhar o alvo de edição do componente.
- Atualiza `ACTOR_SHEET_REFACTOR_PLAN.md` para refletir o que já está integrado e as próximas fases.
- Esta é uma refatoração estrutural em branch; ainda não está integrada, publicada nem validada funcionalmente no Foundry VTT 14.360.

## 1.0.0.188 — Correção do Editor de Comportamentos (integrada; publicação em validação)

- PR #171 integrada à `main` pelo commit `8463450aa13c9f3b88ba00b7405dc6dd2dd24799`.
- Move os handlers de ações e navegação entre abas para as raízes locais dos painéis flutuantes de Comportamento e Propriedades.
- Adiciona limpeza dos listeners no ciclo de vida da ficha e testes de regressão para ações e abas.
- Preserva o modelo de dados, os IDs e o formato persistido dos fluxos.
- A validação automatizada da PR e o pacote pós-merge foram aprovados. A validação funcional no Foundry VTT 14.360 ainda será realizada; o checkpoint funcional permanece em 1.0.0.70.
- `system.json` preparado para 1.0.0.188; a publicação estável e sincronização do manifesto dependem do workflow oficial.

## 1.0.0.187 — Remaster estrutural da ficha (integrada; validação funcional pendente)

- PR #170 integrada à `main` pelo commit `0ad8b20ae22a2b4601f484e35d4c6d8d9113bdc1`.
- Remove a ativação duplicada do Canvas e centraliza sua ativação em `NexusActorSheet._onRender`.
- Adiciona `sheet-render-lifecycle.js` para controlar gerações de renderização por instância e descartar continuações obsoletas após renderizações sobrepostas ou fechamento.
- Invalida o ciclo em `_preClose()` e `_onClose()`; não interrompe migrações ou gravações que já começaram.
- Mantém dados persistidos, schemas, IDs, flags, API pública, layouts e comportamento visual sem alterações deliberadas.
- CI do HEAD integrado e build do pacote aprovados; a publicação depende do workflow oficial.
- Teste funcional no Foundry VTT 14.360 permanece pendente, incluindo abertura/fechamento/reabertura, alternância dos modos da ficha e inspeção de listeners/Canvas. A publicação não promove o checkpoint funcional, que permanece em 1.0.0.70.

## 1.0.0.186 — Modernização arquitetural da ficha (integrada e publicada)

- Integra a fachada pública `game.nexus.properties` e o Actor Property Read Model.
- Integra leitura, descrição, gravação serializada, aliases, fórmulas e assinatura de atualizações.
- O seletor, o Inspector e a ficha consomem a API pública, com cleanup das inscrições no teardown.
- CI, testes automatizados e empacotamento passaram após o merge na `main`; release e manifesto sincronizados pelo workflow oficial.
- A validação visual/funcional no Foundry VTT 14.360 permanece pendente; o último checkpoint funcional confirmado continua em 1.0.0.70.

## 1.0.0.185 — Correções de interação e estados visuais (publicada)

- Torna clicável a superfície livre das abas da Biblioteca sem misturar as ações de seleção e fechamento.
- Limita o estilo genérico de seleção a controles interativos explícitos.
- Acrescenta testes de regressão e auditoria corretiva.
- Integração na `main`, CI, empacotamento, release e sincronização do manifesto concluídos.
- A validação visual e funcional no Foundry VTT 14.360 permanece pendente; a publicação não representa aprovação desse gate manual.

## Modernização arquitetural da ficha — integrada na main

- Fase 0: auditoria arquitetural estática e sincronização do estado documental concluídas na branch de modernização. A auditoria funcional em Foundry permanece pendente.
- Fase 1: contratos, inventário dos 96 módulos JavaScript, ownership das propriedades, contratos de eventos e integração dos adapters ao Service Registry implementados e cobertos pela CI. A validação funcional em Foundry V14.360 permanece pendente.
- O registro de módulos da Biblioteca encerra provedores e adaptadores no ciclo de vida do serviço.
- O Property Registry mantém os índices por caminho e por ID consistentes quando definições de origens diferentes se sobrepõem; regressões cobertas em teste dedicado.
- Os contratos de leitura e gravação cobrem 0, false, string vazia, ausência, serialização por Actor, isolamento entre Actors, falhas e expressões.
- A transferência da Biblioteca para as sidebars nativas é um serviço com dependência explícita do bridge de documentos e cleanup registrado no ciclo de vida.
- Chat e compositor removem Hooks, listeners DOM delegados e painéis montados no teardown automatizado.
- A persistência de expressões valida caminhos e impede sobrescrever objetos intermediários quando há conflito de estrutura.
- Fase 2 — API pública de propriedades implementada na branch: `game.nexus.properties` é registrada sob demanda no Service Registry e compõe o Read Model/resolver canônicos. Expõe leitura, listagem, catálogo, descrição, resolução, gravação serializada, invalidação e assinatura de atualizações. Gravações físicas usam `Actor.update`; aliases personalizados preservam `nexus.customData`; fórmulas usam `writePropertyExpression`; destinos virtuais/somente leitura são bloqueados, exceto propriedades virtuais editáveis com destino físico explícito. O seletor e o Inspector consomem a fachada, mantendo validações de tipo, fórmula, mídia e cor. Testes cobrem gravação física, alias, preservação de metadata, caminhos inseguros, fórmulas, fontes virtuais, bloqueio de percentuais e cleanup de inscrições. A ficha agora assina as atualizações pela API pública e remove a inscrição no teardown; as gravações centralizadas emitem um evento único, enquanto atualizações externas continuam entrando pelo ciclo `updateActor`. A integração automatizada está coberta; falta validar comportamento visual, concorrência de janelas e lifecycle em sessão real do Foundry VTT 14.360.
- Pendências de validação: sessão real do Foundry V14.360, instalação/atualização, lifecycle dos serviços e testes de interação completos.
- CI automatizada da branch é obrigatória; testes reais em Foundry V14.360 continuam sendo um gate separado.
- Relatórios: [Auditoria arquitetural](ARCHITECTURE_AUDIT_2026-12-04.md) · [Contratos de integração](INTEGRATION_CONTRACTS_2026-12-04.md).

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


- A UI da Lógica consome agora os IDs de eventos diretamente do módulo neutro `logic-events.js`, sem importar o adapter Foundry nem o motor de interações.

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



- As inserções de componentes, grupos salvos e itens da Biblioteca usam uma única gravação e aguardam um único ciclo de renderização, evitando atualizações concorrentes da ficha.
