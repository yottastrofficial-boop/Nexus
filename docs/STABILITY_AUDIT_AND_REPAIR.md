# Auditoria e estabilização — Ficha, Biblioteca e Workspace

**Branch:** `fix/stability-sheet-library-audit`  
**Base preservada:** NEXUS `1.0.0.180`  
**Commit-base:** `3c818e24e65a5106028c27ae672cab2315582bf1`  
**Foundry alvo:** V14 build 360  
**Estado:** correções integradas e publicadas na 1.0.0.181; validação manual no Foundry VTT 14.360 ainda pendente.

> A implementação foi desenvolvida em branch isolada, integrada à `main` pela PR #164 e publicada como 1.0.0.181. O workflow confirmou o pacote e sincronizou o manifesto. A publicação não substitui a validação visual e interativa no Foundry VTT 14.360, que continua pendente.

## 1. Objetivo e ordem de trabalho

**Release integrada:** [NEXUS 1.0.0.181](https://github.com/yottastrofficial-boop/Nexus/releases/tag/v1.0.0.181). Os workflows `Validate NEXUS` e `Validate and Release` passaram após a integração; a validação manual continua sendo um gate de confirmação funcional.

Estabilizar primeiro a ficha e os contratos com a Biblioteca; em seguida corrigir o ciclo de vida do Workspace; depois aprimorar a experiência Explorer e o Design System. Não substituir o núcleo de domínio da Biblioteca por um gerenciador de arquivos genérico.

Ordem obrigatória:

1. Baseline, inventário de regressões e dependências.
2. Auditoria histórica da ficha e correção de estado/integrações.
3. Auditoria e correção de identidade, ciclo de vida e transferência de janelas/abas.
4. Melhorias funcionais da Biblioteca inspiradas no Windows Explorer.
5. Correções visuais dos inspetores e painéis.
6. Testes automatizados, integração e validação manual no Foundry V14.360.
7. Revisão final; somente depois considerar PR de integração e release.

## 2. Referências históricas

- `1.0.0.70`: checkpoint funcional historicamente confirmado; referência para comportamento e regressões.
- `1.0.0.89`: referência intermediária da evolução da ficha.
- `1.0.0.171`: referência anterior à arquitetura recente de Workspace multi-janela.
- `1.0.0.174–1.0.0.180`: evolução do Explorer, janelas, abas, inspetores e Design System.

A comparação deve distinguir regressão introduzida recentemente de comportamento já existente. Não presumir que uma versão histórica seja superior em todos os recursos.

## 3. Achados e correções iniciais

### 3.0 Comparação histórica da ficha — seleção e alvo do inspetor

A comparação do método `_setSelection()` em `actor-sheet-v1.0.0.js` revelou uma regressão concreta:
- Nas referências 1.0.0.70 e 1.0.0.89, limpar a seleção visual não limpava o último `_componentEditorTargetId`.
- Na 1.0.0.171, com a introdução de `createSheetInteractionState()`, o método passou a chamar `setSelection()` sem `targetId` quando a seleção ficava vazia e depois atribuía `null` ao alvo do inspetor.
- Isso fazia a ficha perder o componente em edição ao limpar a seleção visual, apesar de a intenção de separar seleção e alvo de inspetor exigir que o alvo persistisse.
- A base 1.0.0.180 já contém uma correção explícita que restaura o alvo anterior quando a seleção fica vazia. Os testes `actor-sheet-editor-regressions.mjs` e `sheet-interaction-state.test.mjs` cobrem esse contrato.

**Conclusão:** não é necessário reverter o estado de interação atual. É necessário preservar o contrato da versão corrigida e impedir que listeners, atualizações ou integração da Biblioteca o contornem.

**Achado adicional nos listeners atuais:** três operações do inspetor (salvar valores de recursos, redefinir configuração de componente e redefinir estilo/conteúdo) escolhiam o primeiro ID da seleção quando não havia um alvo único. Em seleção múltipla isso podia aplicar uma alteração a um componente arbitrário. As três operações agora usam `getInspectorComponentId()`, que aceita somente seleção única ou alvo persistente válido; seleção múltipla não escolhe um componente implicitamente. A regressão está protegida por teste estático.

### 3.1 Workspace — criação concorrente e identidade das janelas

**Achado:** `createWorkspaceWindowCoordinator()` não mantinha uma promessa única por janela durante a criação assíncrona da ApplicationV2. Chamadas concorrentes podiam passar pela verificação de ausência antes que a primeira aplicação terminasse de ser criada. O registro também permitia substituir uma aplicação ativa sem validar a identidade.

**Correção aplicada nesta branch:**
- Adicionado controle de criação pendente por `windowId`.
- Chamadas concorrentes aguardam a mesma criação.
- O registro rejeita uma segunda aplicação diferente para uma janela que já possui proprietária.
- Eventos de fechamento carregam a identidade da aplicação; fechamento tardio de uma instância antiga não pode remover a aplicação nova.
- Fechamento de janela aguarda uma criação pendente; durante fechamento externo, nova abertura da mesma janela é bloqueada para evitar concorrência com o ciclo de encerramento.

**Ainda precisa validar:** abertura simultânea por diferentes pontos de entrada, recuperação após falha de renderização, fechamento externo e recriação da janela.

### 3.2 Biblioteca — adaptadores e ciclo de vida

**Achado:** cada instância de `NexusLibraryApplication` criava um adaptador para a mesma janela lógica e a limpeza de fechamento removia o registro por ID sem verificar se a instância ainda era a proprietária.

**Correção aplicada nesta branch:**
- Reutilização do adaptador existente por janela.
- Inicialização defensiva dos mapas de runtime.
- Abertura pública da Biblioteca serializada por promessa única; chamadas concorrentes compartilham a mesma abertura.
- Referência singleton removida somente quando a própria instância proprietária fecha; menu não reutiliza instância já fechada.
- Registro da aplicação condicionado à ausência de outra instância proprietária.
- Limpeza do mapa de aplicações condicionada à identidade (`registered === this`).

**Ainda precisa validar:** abrir/fechar/reabrir Biblioteca principal e destacada; última guia; múltiplas fichas; restauração de sessão.

### 3.3 Biblioteca — destacamento acidental por cancelamento

**Achado:** `dragend` também ocorre em cancelamentos e, isoladamente, não comprova que o usuário concluiu um drop fora da janela.

**Correção aplicada nesta branch:**
- `dragend` não cria mais janelas.
- O destacamento por arraste passa a depender de um evento `drop` intencional na área externa ao aplicativo.
- Drops dentro de outra janela da Biblioteca não são tratados como destacamento.

**Ainda precisa validar:** Escape/cancelamento, drop na área vazia, transferência entre janelas, drop fora da janela e comportamento em janelas destacadas do Foundry.

### 3.4 Ficha — editor de fluxos

**Achado:** os controles de criação de fluxo não declaravam diretamente o ID do componente e o handler podia encerrar silenciosamente quando não encontrava o alvo ou quando um comando era recusado.

**Correção aplicada nesta branch:**
- Botões de adicionar fluxo e inserir fluxo salvo passam a carregar explicitamente o ID do componente.
- O handler resolve o alvo pelo próprio controle, pelo editor e, como último fallback, pelo alvo atual do inspetor.
- Ausência de componente e comandos recusados geram feedback ao usuário em vez de falha silenciosa.

**Ainda precisa validar:** criação, edição, duplicação, remoção, salvamento e inserção de fluxo em Propriedades e Comportamento; persistência após fechar/reabrir ficha.

### 3.5 Design System — superfícies dos inspetores

**Achado:** uma regra aplicava a superfície da janela também aos elementos internos `.nexus-component-inspector` e `.nexus-behavior-editor`, criando superfícies aninhadas.

**Correção aplicada nesta branch:**
- A janela externa mantém a superfície e a borda.
- O conteúdo dos inspetores passa a ser transparente.
- O estado ativo das seções usa acento discreto em vez de um cartão preenchido forte.

**Ainda precisa validar:** temas diferentes, ficha, janelas portaled, Geral, Propriedades e Comportamento em resoluções distintas.

## 4. Auditoria da ficha — itens que permanecem obrigatórios

- Mapear seleção visual, grupo selecionado, alvo do inspetor e foco de janela como estados distintos.
- Verificar `_setSelection()`, `resolveSheetFocusTarget()` e `createSheetInteractionState()` em todos os caminhos de seleção.
- Confirmar que blur, clique em campo e perda de foco não apagam o alvo de edição.
- Verificar que exclusão de componente, troca de layout e fechamento dos dois inspetores limpam o alvo somente quando apropriado.
- Rastrear cada evento do editor até a persistência do layout.
- Auditar listeners globais/delegados, namespaces, abort controllers e limpeza em re-render/close.
- Comparar com 1.0.0.70, 1.0.0.89 e 1.0.0.171 sem reverter melhorias que não causaram regressões.
- Auditar aparência, temas legados e tokens atuais sem remover compatibilidade de dados.

## 5. Auditoria da Biblioteca — itens que permanecem obrigatórios

- Um único proprietário por aba e uma única aplicação ativa por janela lógica.
- Transferência muda a propriedade; nunca clona a identidade.
- Duplicação somente por ação explícita e com novo ID.
- Reordenação dentro da faixa de abas.
- Agrupamento com zona de interação clara, sem competir com reordenação.
- Transferência entre janelas e reanexação.
- Pop-Out somente por comando explícito do menu.
- Destacamento por arraste somente após drop intencional fora da janela.
- Cancelamento não altera o Workspace.
- Fechamento de última guia, fechamento de janela e restauração de sessão consistentes.
- Estado de navegação isolado por guia.
- Árvore, breadcrumb, histórico, grid/lista/detalhes, pesquisa, filtros, seleção, Inspector e menus contextuais.
- Persistência, backups, permissões e referências de recursos preservados.
- Integração da Biblioteca com ficha e sidebar por contratos públicos, sem dependência dos detalhes internos da ficha.

## 6. Testes e critérios de saída

### Testes automatizados obrigatórios
- Criação concorrente de duas chamadas para o mesmo `windowId`: uma aplicação criada e devolvida a todos os chamadores.
- Registro de segunda aplicação para janela já ocupada: rejeitado.
- Fechamento tardio de aplicação antiga: não remove a nova.
- Falha de criação/renderização: mapas e janela ficam consistentes.
- Transferência/destacamento: cada aba tem um único proprietário.
- Cancelamento de arraste: nenhuma mudança de estado.
- Comandos do editor: alvo válido, comando inválido e componente removido.
- CSS: inspeção de cascata e ausência de superfície duplicada nos inspetores.

### Validação manual no Foundry VTT 14.360
A validação no cliente real continua pendente e não pode ser inferida de testes automatizados.

Roteiro mínimo:
1. Abrir a ficha, selecionar componente A, abrir Propriedades e Comportamento.
2. Clicar no vazio e editar campos: A deve continuar sendo o alvo.
3. Selecionar B: ambos os inspetores devem acompanhar B.
4. Criar fluxo, adicionar gatilho/condição/ação, salvar, fechar e reabrir.
5. Abrir Biblioteca repetidamente e por diferentes entradas da ficha.
6. Reordenar, agrupar, transferir, destacar, reanexar e fechar abas.
7. Cancelar arraste: nenhuma janela deve surgir.
8. Fechar/reabrir janelas e restaurar sessão.
9. Repetir com diferentes temas e tamanhos de janela.
10. Verificar console, dados persistidos e ausência de duplicação.

## 7. Validação automatizada da rodada atual

Workflow `Validate and Release` no commit `55c596a4`:
- Sintaxe: 97/97 arquivos JavaScript aprovados.
- Testes: 85/85 arquivos de teste aprovados, incluindo os contratos de seleção única/múltipla do inspetor.
- Pacote `nexus.zip`: construído e validado.
- Testes adicionais confirmam que transferências aguardam a renderização inicial da janela de destino e que a mesma janela não pode ser reaberta enquanto o fechamento externo ainda está movendo suas guias.
- Etapa de publicação: ignorada, pois a branch não é a `main`.

Esta aprovação cobre a versão do código no commit indicado. A validação manual no Foundry V14.360 permanece pendente.

## 8. Política de conclusão

A atualização só pode ser considerada pronta quando:
- não houver pendências críticas/altas conhecidas;
- todas as regressões reproduzíveis tiverem correção e teste;
- a suíte automatizada e o empacotamento passarem;
- os roteiros manuais no Foundry V14.360 forem executados e registrados;
- compatibilidade de dados e rollback estiverem documentados.

Não atualizar `manifest.json`, `system.json`, release ou canal de instalação durante esta auditoria.
