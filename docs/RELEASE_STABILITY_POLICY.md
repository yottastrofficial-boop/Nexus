## Revisão integrada — 1.0.0.210

A revisão reúne correções de isolamento das interações do Canvas, cancelamento seguro de gestos, superfície compartilhada dos grupos e preservação de vínculos internos em cópias.

- O modo de uso não compartilha listeners de edição.
- Gestos interrompidos são revertidos sem persistir estados parciais.
- Membros agrupados mantêm a superfície compartilhada, com realces de seleção separados.
- Cópia, colagem e duplicação preservam vínculos internos e remapeiam identificadores.
- Os contratos automatizados verificam histórico, undo/redo, molduras manuais, `layoutOrigin`, vínculos e camadas.
- CI aprovada: 122/122 arquivos de teste e 110/110 scripts; o ZIP de instalação foi construído e validado.
- A publicação do manifesto ocorre somente após o workflow confirmar o asset `nexus.zip`.
- A validação visual/funcional no Foundry VTT 14.360 ainda está pendente.
- **Último checkpoint funcional confirmado: `1.0.0.192`.**

## Revisão integrada — 1.0.0.209

A revisão estabiliza a persistência e a interação de grupos do Canvas após a recuperação da ficha em 1.0.0.208.

- Molduras manuais são preservadas durante a gravação; grupos superiores automáticos consideram molduras manuais dos subgrupos visíveis.
- Bloqueios de grupos descendentes impedem movimento e redimensionamento indiretos, inclusive por teclado.
- Seleção de grupo completo mantém a superfície compartilhada sem divisórias de borda entre os membros.
- Caminhos de pointerdown sem gesto encerram o estado temporário de interação e cliques secundários não iniciam movimento.
- O schema persistido permanece inalterado.
- CI aprovada: 118/118 arquivos de teste e 110/110 scripts; Release v1.0.0.209 publicada, asset `nexus.zip` confirmado e `manifest.json`/`system.json` sincronizados. A inspeção funcional no Foundry VTT 14.360 continua obrigatória.
- **Último checkpoint funcional confirmado: `1.0.0.192`.**

## Revisão integrada — 1.0.0.208

A PR #206 recupera a ficha Canvas e os painéis a partir do checkpoint funcional 1.0.0.192. A atualização da main e a publicação da versão 1.0.0.208 foram autorizadas pelo mantenedor, mantendo explícita a pendência de validação manual.

- A CI deve aprovar os contratos automatizados e a construção do pacote antes da publicação.
- O workflow oficial publica o pacote e sincroniza o manifesto estável somente depois de confirmar o asset `nexus.zip`.
- A validação Playwright e a inspeção visual/funcional no Foundry VTT 14.360 permanecem pendentes; publicação não equivale à aprovação manual.
- Último checkpoint funcional confirmado: 1.0.0.192.

## Revisão integrada — 1.0.0.207

A PR #205 adapta o comportamento de grupos e subgrupos do Canvas à arquitetura atual da ficha, sem restaurar os menus antigos nem acrescentar painéis.

- Geometria de molduras compartilhada entre composição, renderização, alinhamento, movimento e redimensionamento.
- Grupos superiores automáticos incluem molduras manuais visíveis dos subgrupos; subgrupos ocultos não expandem os limites visíveis.
- Movimento de grupos preserva a posição relativa dos descendentes e sincroniza molduras manuais aninhadas.
- Componentes bloqueados não podem ser movidos indiretamente por seleção múltipla; mouse e teclado seguem a mesma regra.
- Seleção altera o contorno sem substituir fundo, borda ou raio personalizados.
- CI da PR #205: 109/109 arquivos de teste aprovados; pacote e contratos de arquitetura validados na revisão.
- A validação Playwright em instância real do Foundry VTT 14.360 ainda não foi executada. A publicação não equivale à aprovação manual.
- Último checkpoint funcional confirmado: 1.0.0.192.


## Revisão integrada — 1.0.0.205

A PR #202 foi integrada à `main` no commit `45f7488202b728a4d9084d893329524a89933a86`. A revisão reúne os ajustes dos trilhos laterais, seleção por contorno e superfícies unificadas de grupos.

- `system.json` declara 1.0.0.205 e aponta para o pacote correspondente.
- A Release v1.0.0.205 foi publicada; o asset `nexus.zip` foi confirmado como enviado e o workflow sincronizou `manifest.json` e `system.json`.
- A primeira execução pós-integração identificou referências de versão desatualizadas na documentação; README, roadmap, visão do projeto e esta política foram sincronizados. Os workflows Validate NEXUS (run 4702) e Validate and Release (run 6438) concluíram a validação automatizada, a construção do ZIP, a publicação da Release e a sincronização do manifesto com sucesso.
- A validação visual/funcional manual no Foundry VTT 14.360 permanece pendente.
- Último checkpoint funcional confirmado: 1.0.0.192.

## Revisão corretiva — 1.0.0.204

A revisão corrige a perda de seleção causada pela ordem de propagação de eventos quando controles da própria ficha são renderizados fora da raiz DOM.

- Os controles flutuantes de Agrupar/Desagrupar preservam a seleção da ficha proprietária.
- O menu contextual universal recebe a identidade da ficha que o abriu e preserva os IDs selecionados até a execução da ação.
- A exceção é restrita aos controles de grupo e ao menu contextual daquela ficha; cliques externos e superfícies pertencentes a outras fichas continuam limpando a seleção.
- O evento de seleção passa a ser observado na raiz correta e com o nome efetivamente emitido pela ficha.
- Foram adicionados testes específicos para os limites de interação e isolamento entre fichas.
- Nenhum dado persistido, ID, schema ou mecânica do Actor é alterado.
- A validação visual/funcional manual no Foundry VTT 14.360 permanece pendente; a revisão automatizada não substitui o teste no cliente.
- O manifesto estável deve ser sincronizado pelo workflow oficial somente após a confirmação do pacote nexus.zip.
- Último checkpoint funcional confirmado: 1.0.0.192.

## Publicação anterior — 1.0.0.203

A PR #199 foi integrada à main pelo commit 11ea25b217438505a8b496c2b69c23156033312c. O workflow oficial publicou a Release v1.0.0.203, confirmou o asset nexus.zip e sincronizou system.json e manifest.json.

- Controles flutuantes de Agrupar/Desagrupar no modo Configuração, sincronizados com a seleção.
- Seleção com destaque estrutural discreto, preservando cores de fundo, ícones e textos dos cards.
- Cálculo de contato entre cantos e bordas para componentes soltos, membros do mesmo grupo e superfícies de grupos, com escopos independentes.
- CI Validate NEXUS e Validate and Release: aprovadas; suíte completa: 108/108 arquivos de teste.
- Construção do pacote e integridade do ZIP: aprovadas; Release e asset confirmados.
- system.json e manifest.json: versão 1.0.0.203 e URL do pacote correspondente.
- Validação visual/funcional manual no Foundry VTT 14.360: pendente. A publicação não equivale à aprovação manual.
- Último checkpoint funcional confirmado: 1.0.0.192.

## Resultado da revisão geral — 07/12/2026

- PR #190 (interações e molduras de grupos): não integrar a branch antiga diretamente. A main já contém geometria independente de moldura, oito alças de redimensionamento, captura/ciclo de vida do ponteiro e testes de regressão correspondentes; a branch da PR está 46 commits atrás.
- PR #193 e PR #187 (remoção dos menus antigos): não integrar as branches antigas. A main já não contém os módulos/arquivos dos painéis legados e o contrato de pacote verifica sua ausência. A PR #193 está 41 commits atrás e sua última CI falhou em imports e contratos de testes desatualizados.
- PR #185 (consolidação do renderer de grupos): a main já utiliza o renderer compartilhado na renderização inicial e nas atualizações do Canvas; não reaplicar a branch antiga.
- PR #199: integrada e publicada como 1.0.0.203.
- PRs antigas de Biblioteca/Chat permanecem trabalho de funcionalidade separado, com dependências e bases divergentes; não fazem parte desta atualização corretiva e devem ser reavaliadas individualmente antes de qualquer integração.
- Nenhuma pendência manual foi marcada como concluída por inferência da CI.

## Publicação autorizada — 1.0.0.202

A PR #198 foi integrada à `main` após a aprovação da CI. O responsável do projeto autorizou a atualização da `main`, do pacote e do manifesto estável após a conclusão das correções do Canvas e dos grupos hierárquicos.

- Menu nativo da ficha: Padrão e Configuração como ações diretas no menu dos três pontos.
- Canvas: grade e trilhos flutuantes disponíveis no modo Configuração; cards sem faixa/divisória no cabeçalho e seleção sem contornos sobrepostos.
- Menu contextual: recortar, copiar, colar, criar card, agrupar, criar vínculo, desagrupar, duplicar, ordenar camadas, bloquear/ocultar e excluir.
- Grupos: modelo canônico `parentGroupId` + `componentIds`; criação de grupos e subgrupos preserva subárvores; desagrupamento remove um nível; movimento mantém descendentes juntos; molduras independentes não escalam componentes.
- CI, testes automatizados, validação do pacote e construção do ZIP: aprovados.
- A publicação estável é disparada pelo marcador exato `[release]` no commit de `main`; o workflow deve confirmar o asset `nexus.zip` e sincronizar manifesto e metadados após a publicação.
- Validação visual/funcional manual no Foundry VTT 14.360: pendente; a publicação não será tratada como confirmação de teste manual.
- O checkpoint funcional confirmado permanece em 1.0.0.192 até validação manual.

## Preparação de integração — 1.0.0.201

A PR #197 reúne a correção do menu nativo da ficha e a revisão dos cards, do Canvas e das operações de grupos aninhados. A integração e a publicação estável foram autorizadas pelo responsável do projeto, condicionadas à aprovação da CI e à confirmação do pacote.

- `system.json` preparado para 1.0.0.201.
- `manifest.json` e `system.json` ficam sincronizados em 1.0.0.201; a integração na `main` com o marcador `[release]` dispara a publicação do asset `nexus.zip`.
- A publicação estável ocorrerá somente por push na `main` com o marcador exato `[release]`.
- CI, testes automatizados e integridade do pacote: aguardando validação desta revisão.
- Validação visual/funcional manual no Foundry VTT 14.360: pendente; não será declarada como executada.
- Último checkpoint funcional confirmado: 1.0.0.192.

## Publicação autorizada — 1.0.0.200

A publicação estável da versão 1.0.0.200 foi autorizada para disponibilização e instalação no Foundry VTT 14.360. O workflow oficial deve executar novamente a validação, construir o pacote `nexus.zip`, publicar a Release `v1.0.0.200`, confirmar o asset e somente então sincronizar `manifest.json` e `system.json` com o endereço de download publicado.

- A autorização de publicação não representa aprovação visual/funcional manual no Foundry.
- A validação visual/interativa no Foundry VTT 14.360 permanece pendente.
- O checkpoint funcional confirmado permanece em 1.0.0.192 até validação manual.

## Preparação de integração — 1.0.0.200

A PR #196 foi autorizada para integração na `main`, com atualização coordenada de `system.json` e `manifest.json`. A versão fica preparada para validação no Foundry VTT 14.360; isso não representa aprovação funcional.

- Os metadados do pacote e do manifesto foram alinhados em **1.0.0.200**.
- O endereço de download aponta para a futura Release `v1.0.0.200`; o pacote ainda não foi publicado.
- A publicação estável permanece separada da integração e exige o marcador exato `[release]` em um push na `main`.
- A validação automatizada desta atualização deve ser confirmada antes da integração.
- A validação visual/interativa no Foundry VTT 14.360 continua pendente.

## Preparação de integração — 1.0.0.199

A PR #194 foi autorizada para integração na `main` e atualização dos manifestos antes da validação manual no Foundry VTT 14.360. A autorização não representa aprovação funcional: a checagem visual/interativa continua pendente.

- `system.json` e `manifest.json` estão preparados com a versão 1.0.0.199 e URL do pacote planejado.
- A publicação de uma Release não está autorizada nesta etapa; o workflow só publica com o marcador `[release]` no commit de `main`.
- A validação automatizada da primeira atualização documental encontrou referências de versão desatualizadas; os documentos foram sincronizados e a CI precisa ser executada novamente.
- Validação visual/funcional manual no Foundry VTT 14.360: pendente.
- Último checkpoint funcional confirmado: `1.0.0.192`.

## Publicação estável — 1.0.0.198

A versão 1.0.0.198 inclui molduras independentes para grupos do Canvas. O pacote preserva a geometria dos componentes internos, a compatibilidade dos layouts antigos e as relações de grupos aninhados.

- system.json identifica a versão 1.0.0.198 e aponta para o ZIP correspondente.
- O manifesto estável só é atualizado pelo workflow depois que o ZIP da versão é construído e confirmado como disponível.
- Testes unitários, contratos automatizados, CI e validação do pacote: aprovados.
- A validação visual/funcional manual no Foundry VTT 14.360 permanece pendente.
- Último checkpoint funcional confirmado: 1.0.0.192.

## Preparação de publicação — 1.0.0.196

A PR #189 corrige a apresentação temporária Canvas-only e mantém o Inspetor de Propriedades como painel essencial. A integração e publicação estável devem ocorrer somente após a validação automatizada e a construção do pacote pelo workflow oficial.

- O Canvas ativo e os dados persistidos são preservados; a navegação de páginas e a barra de ferramentas ficam ocultas.
- O painel component (Inspetor de Propriedades) continua acessível; painéis administrativos não são expostos nesta etapa.
- `system.json` e `manifest.json` estão preparados para 1.0.0.196 e apontam para o pacote planejado.
- Validação visual/funcional manual no Foundry VTT 14.360: pendente.
- Último checkpoint funcional confirmado: `1.0.0.192`.

## Preparação de publicação — 1.0.0.195

A PR #188 prepara a limpeza de código legado da ficha e a atualização do pacote para 1.0.0.195. A integração deve ocorrer pela PR; a publicação estável e a sincronização final do manifesto devem ocorrer exclusivamente pelo workflow oficial, após validação automatizada, construção do ZIP, publicação da Release e confirmação do asset `nexus.zip`.

- Código legado removido: seletores das sidebars antigas, navegação embutida e painéis obsoletos.
- Compatibilidade preservada: toolbar atual, painéis ApplicationV2, Biblioteca Universal, IDs, schemas, flags, APIs, dados persistidos e rotinas de migração.
- `system.json` e `manifest.json` preparados para 1.0.0.195; o endereço de download aponta para a Release planejada e só será válido após a publicação do asset.
- Validação visual/funcional manual no Foundry VTT 14.360: pendente.
- Último checkpoint funcional confirmado: `1.0.0.192`.

## Publicação concluída para validação — 1.0.0.194

A PR #186 foi autorizada para integração na main e publicação estável, com o objetivo de permitir a instalação e a validação prática no Foundry VTT 14.360. A versão 1.0.0.194 contém a reconstrução da navegação e dos menus, Canvas lógico fixo em 800 × 800 px, refinamentos do Inspector e da árvore de Camadas, além de correções de hierarquia e ordenação.

- CI automatizada, validação do pacote e empacotamento no commit integrado à main: aprovados.
- Release oficial e asset nexus.zip: publicados e confirmados pelo workflow.
- Manifesto estável e system.json: sincronizados para 1.0.0.194 após a confirmação do asset.
- Autorização de publicação: explícita pelo responsável do projeto.
- Validação visual/funcional manual no Foundry VTT 14.360: pendente.
- Último checkpoint funcional confirmado: 1.0.0.192.
- Release oficial publicada: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.194; pacote: https://github.com/yottastrofficial-boop/Nexus/releases/download/v1.0.0.194/nexus.zip.
- SHA-256 do asset `nexus.zip`: `84e77c09b526ca5c1a1487f4bcdfd265c47bc8d5460c43e5ecc8c3a75a0f85ca`.
- Workflow oficial Validate and Release: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47621277606; Validate NEXUS: https://github.com/yottastrofficial-boop/Nexus/actions/runs/47621277614. Ambos concluídos com sucesso; manifesto e metadados do pacote sincronizados após a confirmação do asset.

**Último checkpoint funcional confirmado: `1.0.0.192`.** A publicação da 1.0.0.194 não altera esse registro até que o teste manual seja concluído e aprovado.

## Checkpoint funcional aprovado — 1.0.0.192

A PR #182 foi integrada à `main` pelo commit `ec275897da8358fd31513dfa0eba3205d5d44af9`. O responsável do projeto testou e aprovou o pacote candidato da ficha e dos menus no Foundry VTT 14.360 em 2026-12-06. A versão 1.0.0.192 prepara a publicação do código aprovado; a release e a sincronização do manifesto devem ocorrer exclusivamente pelo workflow oficial, após validação automatizada, construção do ZIP, publicação e confirmação do asset `nexus.zip`.

- PR integrada: https://github.com/yottastrofficial-boop/Nexus/pull/182
- Commit de integração: `ec275897da8358fd31513dfa0eba3205d5d44af9`
- Validação CI da PR aprovada: sintaxe 107/107 e suíte 105/105.
- Validação manual no Foundry VTT 14.360: aprovada pelo responsável do projeto.
- Versão em publicação: 1.0.0.192; o manifesto estável só avança depois da confirmação do pacote oficial.

**Último checkpoint funcional confirmado: `1.0.0.192`.** O responsável do projeto aprovou o teste manual da ficha e dos menus no Foundry VTT 14.360.

## Publicação 1.0.0.191 — redesign dos sete painéis

A PR #178 foi integrada à `main` pelo commit `cc83cf0d8c08ac3213b05b1af0a88aca58a76ee8`. A preparação da versão 1.0.0.191 foi integrada pelas PRs #179 e #180. A release `v1.0.0.191` foi publicada pelo workflow oficial, o asset `nexus.zip` foi confirmado e `system.json` e `manifest.json` foram sincronizados para 1.0.0.191.

- Release: https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.191
- Pacote: https://github.com/yottastrofficial-boop/Nexus/releases/download/v1.0.0.191/nexus.zip
- SHA-256: `7320eedb247d8518dc3971f4f9bd2d50d3e448c0bbbe5fe1bee15f4ace4d3187`
- Workflows: Validate NEXUS [3969](https://github.com/yottastrofficial-boop/Nexus/actions/runs/47582576856) e Validate and Release [5780](https://github.com/yottastrofficial-boop/Nexus/actions/runs/47582576820), ambos concluídos com sucesso.

A atualização reconstrói a apresentação dos seis painéis de ferramentas, respeita as dimensões externas de 400×600 px e harmoniza a Biblioteca Universal independente, mantida em 900×600 px. IDs, atributos `data-*`, chaves, eventos, seleção, serviços, dados e persistência foram preservados.

**Limite da validação:** Playwright não foi utilizado por decisão de escopo. Não houve validação visual ou funcional em uma sessão real do Foundry VTT 14.360. A publicação e a aprovação automatizada não promovem o checkpoint funcional, que permanece em 1.0.0.70.

## Preparação de publicação 1.0.0.190 — painéis independentes

A PR #176 foi integrada à `main` pelo commit `e1cf8d29f503c9be385780c4edfcbd04e1d6df49`. A integração reúne os painéis independentes de Propriedades, Camadas e Comportamento, padroniza a geometria lateral em 400×600 px e amplia a cobertura de testes de fluxos e temas. A versão em preparação é 1.0.0.190; a publicação estável e a sincronização de `manifest.json` devem ocorrer exclusivamente pelo workflow oficial, após validação automatizada, construção do ZIP, publicação da release e confirmação do asset `nexus.zip`.

**Limite da validação e autorização:** os workflows automatizados e a construção do pacote da PR foram aprovados. Os cenários Playwright ampliados ainda não foram executados no Foundry VTT 14.360 autenticado. A publicação foi autorizada explicitamente pelo responsável do projeto apesar dessa pendência. Isso não representa validação funcional no cliente, não promove o checkpoint funcional e não altera o último checkpoint confirmado, que permanece em 1.0.0.70.

## Publicação 1.0.0.189 — Inspector, Canvas e Workspace

As PRs #172, #173 e #174 foram integradas à `main` em sequência, preservando a dependência entre as etapas. A versão 1.0.0.189 foi publicada na release `v1.0.0.189`; o asset `nexus.zip` foi confirmado e o workflow sincronizou `system.json` e `manifest.json` para a mesma versão. O pacote está disponível pelo manifesto estável canônico.

**Limite da validação:** CI, validação do pacote, publicação e sincronização do manifesto foram aprovadas pelo workflow. Os novos cenários Playwright foram adicionados ao harness local, mas não foram executados nesta atualização porque exigem uma instância local autenticada do Foundry VTT 14.360 e um mundo descartável. A validação manual de Canvas, Inspector, temas, persistência e múltiplas fichas permanece pendente. A publicação não promove o checkpoint funcional, que continua em 1.0.0.70.

## Preparação de publicação 1.0.0.188 — correção do Editor de Comportamentos

A PR #171 foi integrada à `main` pelo commit `8463450aa13c9f3b88ba00b7405dc6dd2dd24799`. O `system.json` foi preparado para 1.0.0.188 e o CHANGELOG/README registram a alteração. O workflow oficial deve validar e empacotar a versão, publicar a release e sincronizar `manifest.json` somente depois de confirmar o asset `nexus.zip`.

**Limite da validação:** a CI da PR e a validação/compilação do pacote pós-merge foram aprovadas, mas o teste funcional no Foundry VTT 14.360 ainda será feito pelo responsável do projeto. A publicação não representa aprovação manual nem promove o checkpoint funcional, que permanece em 1.0.0.70.

## Publicação 1.0.0.187 — remaster estrutural da ficha autorizado

A PR #170 foi integrada à `main` pelo commit `0ad8b20ae22a2b4601f484e35d4c6d8d9113bdc1`, após autorização explícita do responsável pelo projeto. A versão 1.0.0.187 contém a remoção da ativação duplicada do Canvas e a proteção do lifecycle de renderizações assíncronas.

**Limite da autorização:** os workflows automatizados e o empacotamento foram aprovados, mas o teste funcional no Foundry VTT 14.360 não foi executado. A publicação do pacote não declara a ficha funcionalmente validada e não promove o checkpoint, que permanece em 1.0.0.70. O roteiro manual de abertura, alternância de modos, fechamento e reabertura continua pendente.

## Publicação 1.0.0.186 — exceção autorizada

A integração da modernização arquitetural da ficha foi autorizada explicitamente pelo responsável do projeto após a aprovação dos workflows automatizados da PR #169. A versão 1.0.0.186 foi integrada na `main`, validada por CI, empacotada e publicada pelo workflow oficial, que sincroniza o manifesto após confirmar o asset `nexus.zip`.

**Limite da autorização:** a sessão funcional/visual no Foundry VTT 14.360 não foi executada nesta atualização. Esta publicação não registra nem presume aprovação manual, não promove o checkpoint funcional e não altera o último checkpoint confirmado, que permanece em 1.0.0.70. Qualquer comunicação sobre a versão deve preservar essa distinção.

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

- As inserções de componentes, grupos salvos e itens da Biblioteca usam uma única gravação e aguardam um único ciclo de renderização, evitando atualizações concorrentes da ficha.
