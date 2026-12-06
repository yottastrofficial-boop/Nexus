# Auditoria de estabilidade da Biblioteca e do Editor — 1.0.0.184

> **Atualização de 06/12/2026 — estado histórico:** as referências deste documento a menus/painéis embutidos da ficha, Inspetor contextual, janelas internas, barra flutuante de ferramentas e listeners de edição descrevem uma arquitetura anterior. A decisão vigente é remover integralmente essa interface e suas rotas; consulte [LEGACY_SHEET_MENUS_REMOVAL.md](./LEGACY_SHEET_MENUS_REMOVAL.md). Os contratos de dados, persistência, schemas e runtime continuam válidos, salvo quando explicitamente indicado como UI removida.


## Escopo

Esta auditoria parte da captura enviada em 03/12/2026, das solicitações desta conversa, dos registros de versões anteriores e da implementação existente na branch `main`. O alvo de compatibilidade do pacote é Foundry VTT 14.360.

## Achados confirmados no código

### 1. Abas da Biblioteca

**Arquivos:** `scripts/library/library-application.js`, `styles/nexus-universal-library.css`, `styles/nexus-design-system.css`.

- O cabeçalho é criado com um contêiner `.nexus-library-tab` e um botão filho `.nexus-library-tab-label`. Logo, apenas o botão de rótulo é a superfície interativa.
- O CSS aplica `:focus-within` ao contêiner, embora o foco real esteja no botão filho. O contorno pode ser desenhado no retângulo externo e não na superfície clicável.
- Há regras repetidas para largura, alinhamento e estado ativo da aba em blocos diferentes do CSS.
- O botão de fechar é um controle separado, mas suas dimensões e estados estavam definidos em mais de um bloco.

**Correção iniciada:** o botão `.nexus-library-tab-select` passa a ocupar toda a largura disponível, enquanto `.nexus-library-tab-close` permanece irmão independente, circular e com hitbox de 18 × 18 px. O foco visível passa a pertencer ao botão seletor. O arraste continua permitido pela superfície da aba, mas não pelo X.

### 2. Janelas vazias e reabertura

**Arquivos:** `scripts/library/library-tab-manager.js`, `scripts/core/workspace-window-coordinator.js`, `scripts/library/library-application.js`, `scripts/nexus-v1.0.0.js`.

- O gerenciador de abas permite fechar a última aba, deixando o Workspace lógico sem abas.
- O coordenador preserva a última janela lógica quando sua ApplicationV2 fecha externamente. Isso preserva a sessão, mas exige que a janela receba uma aba antes de ser renderizada novamente.
- O adaptador da Biblioteca é reutilizado por janela através de `runtime.adapters`. Antes desta revisão, reutilizar um adaptador que já havia perdido sua última aba não garantia uma nova aba inicial.
- A restauração de sessão do Workspace aceita registros de janelas destacadas sem abas.
- O callback `ensureWindowTab` já era fornecido ao coordenador, mas não era utilizado no caminho de reconciliação das janelas.
- A abertura pública da Biblioteca criava/renderizava a aplicação diretamente, sem aguardar a conclusão conjunta da limpeza do coordenador e do fechamento da ApplicationV2.

**Correção iniciada:** adicionar `ensureInitialTab` ao adaptador; descartar janelas destacadas vazias na restauração; utilizar `ensureWindowTab` durante a reconciliação; manter uma promessa de fechamento por janela; aguardar a promessa do coordenador e a promessa real de `ApplicationV2.close()` antes de abrir a substituta.

### 3. Botão de criação de fluxo

**Arquivos:** `scripts/core/interactions.js`, `scripts/sheets/actor-sheet-listeners.js`.

- O botão é criado com a ação `data-interaction-action="add-flow"` e identificador do componente.
- O listener delegado do Inspector recebe ações dentro de `.nexus-behavior-editor` e `.nexus-component-inspector`.
- A persistência resolve o componente no layout ativo, aplica o comando, grava o layout e renderiza novamente o editor.

O caminho de ação existe no código. A captura, por si só, não prova falha de persistência ou de listener; a correção visual/hitbox foi iniciada e a validação final de clique deve ocorrer no Foundry real.

### 4. Menus Geral e Propriedades

**Arquivos:** `styles/nexus-v1.0.0.css`, `styles/nexus-design-system.css`.

A estrutura de Geral e Propriedades está distribuída entre regras antigas da folha principal e sobrescritas do Design System. A revisão acrescenta uma camada final e escopada para o painel de navegação Geral, o drawer de configurações, o Inspector, as abas segmentadas e os campos. O objetivo é reduzir superfícies pesadas e alinhar foco/hover/seleção sem remover os estados necessários.

### 5. Highlights em cards e componentes

**Arquivo:** `styles/nexus-design-system.css`.

A regra compartilhada de seleção de componentes associa cor do texto, fundo e borda ao estado persistente `.is-selected` / `.is-selection-highlight`. Essa indicação de seleção deve ser preservada. O foco de teclado é um estado distinto e deve ser desenhado apenas no controle focado, não no contêiner pai por `:focus-within`. A validação visual final precisa conferir componentes, grupos, cards e painéis sem mouse e com teclado.

## Referência oficial do Foundry VTT V14

- `ApplicationV2.render()` e `ApplicationV2.close()` são assíncronos e retornam Promises.
- `ApplicationV2.state` e `ApplicationV2.rendered` descrevem o ciclo de vida.
- `ApplicationV2.addEventListener("close", ...)` permite observar o evento de fechamento.
- `foundry.applications.ux.Tabs` gerencia navegação entre abas dentro de uma aplicação; não substitui o gerenciamento dinâmico de abas destacáveis da Biblioteca.

Referências:
- https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html
- https://foundryvtt.com/api/classes/foundry.applications.ux.Tabs.html

## Plano de validação

1. Rodar a suíte completa `node tests/run-all.mjs`.
2. Testar chamadas simultâneas de abertura e fechamento da Biblioteca.
3. Fechar a última aba e reabrir a Biblioteca imediatamente.
4. Restaurar sessão contendo janela destacada vazia.
5. Abrir/fechar múltiplas abas e testar arraste, seleção e X.
6. Criar, renomear, duplicar, excluir e reabrir fluxos de comportamento.
7. Conferir Geral, Propriedades, cards, componentes e grupos no Foundry VTT 14.360.
8. Só então integrar na `main` e deixar o workflow oficial atualizar o manifesto estável.

## Limitações conhecidas

Testes automatizados e inspeção de código não substituem a validação visual no cliente Foundry. A próxima versão não deve ser declarada funcionalmente validada até que o teste manual seja concluído.
