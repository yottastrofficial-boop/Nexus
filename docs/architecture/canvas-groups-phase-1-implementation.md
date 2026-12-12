# Fase 1 — correção inicial do movimento de grupos

**Branch:** `fix/canvas-group-mixed-lock-movement-2026-12-12`  
**Base:** `main`  
**Escopo:** interação de movimento de grupos na ficha Canvas.

## Alterações

- O movimento de um grupo deixa de ser recusado apenas porque um descendente individual está bloqueado.
- O grupo e seus ancestrais continuam atuando como limites estruturais: se o próprio grupo ou qualquer ancestral estiver bloqueado ou oculto, a operação não começa.
- Em uma seleção mista, os membros bloqueados ou ocultos permanecem selecionados visualmente, mas apenas os descendentes elegíveis entram no gesto de movimento.
- Se nenhum descendente for elegível, o gesto não é iniciado; portanto, não captura histórico nem salva alterações.
- A política de elegibilidade foi extraída para `getMovableGroupElements`, compartilhando os critérios de visibilidade e bloqueio já usados no movimento por teclado.
- Removida uma reconstrução duplicada e consecutiva da hierarquia durante `_saveCanvas`.

## Testes adicionados

O teste `tests/canvas-interactions-locks.test.mjs` cobre:
- grupo desbloqueado com descendentes elegíveis, bloqueados e ocultos;
- ancestral bloqueado;
- ancestral oculto;
- grupo diretamente bloqueado;
- seleção sem qualquer descendente elegível;
- contrato de integração de `beginGroupMove`, preservando a seleção completa e movimentando somente os elegíveis.

## Limites desta entrega

Esta alteração corrige uma inconsistência específica de interação; não implementa containers DOM e não substitui o renderer estável. Também não comprova, por si só, a homologação visual no Foundry VTT.

## Validação pendente

- Execução da suíte automatizada pelo CI da branch.
- Teste manual no Foundry VTT 14.360 com grupo de três ou mais níveis, incluindo descendentes bloqueados/ocultos.
- Conferência de Undo/Redo, persistência após reabrir a ficha e seleção por mouse/teclado.


## Continuação da Fase 1 — estado herdado e roteiro Foundry

### Estado efetivo de componentes

A resolução de visibilidade e bloqueio herdados foi centralizada em `getEffectiveGroupState(componentId, hierarchy)`, em `scripts/core/group-hierarchy.js`. A ficha passou a consumir esse helper canônico ao preparar os componentes renderizados.

Isso reduz o risco de a árvore lateral, o renderer e os controles de movimento interpretarem de maneira diferente o estado de um componente em subgrupos. O estado efetivo considera o grupo proprietário mais todos os ancestrais; componentes soltos não herdam estado de grupos.

Testes de regressão adicionados em `tests/group-hierarchy.test.mjs` para:
- membro direto de grupo bloqueado;
- componente em subgrupo com ancestral bloqueado e grupo intermediário oculto;
- grupo independente sem bloqueios;
- componente solto sem herança.

### Foundry VTT 14.360 — roteiro manual obrigatório

Executar em mundo descartável, como GM, com a versão candidata instalada. Não usar uma campanha real.

1. Criar três componentes de teste e agrupá-los em um grupo externo.
2. Criar dois subgrupos, cada um com ao menos um componente; manter um componente diretamente no grupo externo.
3. Bloquear apenas um componente interno. Arrastar a superfície do grupo externo: somente os componentes elegíveis devem se mover.
4. Selecionar os componentes internos e tentar movê-los por setas do teclado: o componente bloqueado não deve se mover.
5. Bloquear o grupo externo e repetir o movimento por mouse e teclado: nenhum descendente deve se mover.
6. Desbloquear o grupo externo e ocultar um subgrupo. Confirmar que o subgrupo e seus descendentes não aparecem nem recebem interação; os demais membros continuam disponíveis.
7. Reexibir o subgrupo e confirmar que o estado de bloqueio individual continua preservado.
8. Mover um subgrupo interno: somente seus descendentes elegíveis devem acompanhar; componentes irmãos e grupo externo não devem mudar de posição.
9. Executar Undo e Redo depois de movimentos válidos. Confirmar posição e seleção.
10. Salvar, fechar e reabrir a ficha. Confirmar árvore, posição, visibilidade e bloqueios.
11. Repetir em uma segunda ficha aberta simultaneamente e alternar entre as duas.
12. Verificar o console e anexar captura da árvore e do Canvas em cada cenário com falha.

### Critérios de aprovação manual

- Nenhum componente bloqueado ou oculto se move por mouse ou teclado.
- Bloqueio/ocultação de um ancestral afeta toda a subárvore.
- Estados individuais reaparecem corretamente após reexibir/desbloquear ancestrais.
- Nenhum grupo interno é achatado, removido ou reposicionado por operação em outro ramo.
- Undo/Redo e reabertura preservam estrutura e geometria.
- Nenhum erro novo do NEXUS no console.

**Limite:** o harness Playwright existente ainda cobre apenas o smoke test geral e diagnóstico do sidebar. Não há automação de Canvas no Foundry real nesta entrega; este roteiro requer execução local e evidências antes da aprovação final.


## Revisão complementar — sincronização da árvore e superfícies

A revisão encontrou uma diferença entre o estado efetivo aplicado aos cards e o estado exibido em algumas superfícies/linhas da árvore. A implementação agora calcula separadamente o estado próprio e o herdado de cada grupo:

- A árvore de organização apresenta visibilidade e bloqueio efetivos para grupos e componentes descendentes.
- As dicas dos controles distinguem estado herdado de estado próprio, sem alterar o alvo da ação: o botão continua alterando somente a configuração do item selecionado.
- Superfícies de grupos aninhados recebem as classes e o atributo `hidden` conforme o estado efetivo dos ancestrais.
- Testes unitários cobrem estado próprio, herdado e combinação de ambos; teste de contrato confirma que o renderer consome o estado efetivo.

## Compatibilidade Foundry

A documentação oficial consultada foi a API V14 e as notas de versão 14.371 (26 nov 2026). O projeto ainda declara `verified: 14.360` no `system.json`; não alterei essa declaração sem homologação manual. O roteiro de homologação deve cobrir pelo menos a versão declarada pelo projeto (14.360) e a versão estável atual (14.371), antes de ampliar o campo `verified`.

A documentação oficial alerta que a API pública é a superfície recomendada e que métodos privados podem mudar sem período de depreciação. Esta revisão não introduziu novas chamadas à API interna do Foundry.

## Limites de evidência

Os testes Node/CI não executam gestos reais no Canvas do Foundry. O harness Playwright presente no repositório continua sendo smoke test de inicialização e abertura de ficha; não o descrevemos como teste de grupos. A homologação visual e interativa segue pendente.


## Revisão de interação — encerramento de ações sem gesto

A inspeção do listener de `pointerdown` encontrou caminhos de seleção que retornavam sem iniciar um gesto nem limpar `_nexusInteractionActive` e `data-nexus-gesture-active`. Isso ocorria em ações como clique modificador em grupo, clique em componente bloqueado e abertura do inspetor por duplo clique. Dependendo de onde o ponteiro fosse solto, o Canvas podia permanecer marcado como interação ativa.

A correção introduz `clearPointerIntent()` e a utiliza nesses caminhos sem gesto. Os testes de contrato agora verificam os principais retornos de seleção-only. Isso não substitui um teste real de pointer capture no navegador, mas elimina o estado transitório que permanecia sem necessidade.

## Estado atual da revisão

- Estado efetivo de grupo e componente agora é apresentado na árvore de camadas.
- Dicas de ferramenta diferenciam bloqueio/ocultação herdados dos estados próprios.
- Superfícies de grupos aninhados usam os estados efetivos.
- Caminhos de seleção sem gesto limpam o estado transitório do Canvas.
- O modelo persistido e o renderer sem wrappers DOM continuam preservados.
