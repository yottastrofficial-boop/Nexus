# Remoção integral dos menus antigos da ficha NEXUS

**Data da decisão:** 06/12/2026  
**Branch de trabalho:** `refactor/remove-legacy-sheet-menus-2026-12-06`  
**Base:** `main` em `8444ebfb0d569bbe663f0a7024b5f903c6aab0d8`  
**Status:** em execução; CI e validação manual no Foundry ainda pendentes.

## Decisão vigente

Remover da ficha os seis painéis/editorias embutidos e toda a infraestrutura exclusiva deles:

- Configurações
- Aparência
- Propriedades / Inspetor
- Organização / árvore de camadas
- Estrutura de dados / aliases
- Comportamento / editor de interações
- Barra flutuante antiga de ferramentas (`nexus-floating-tools`)

A remoção é estrutural: não basta esconder controles, bloquear listeners ou impedir a abertura. Não devem permanecer templates, janelas, registros, handlers, estilos, estados ou rotas de navegação que recriem esses painéis.

## O que permanece

- Canvas, renderização dos componentes, seleção, grupos, hierarquia, ordenação e interações diretas.
- Navegação entre layouts/páginas, apresentada no portal independente de abas; ela não é a antiga barra de ferramentas.
- Um único menu contextual do Canvas para ações compatíveis com o alvo, incluindo salvar na Biblioteca, exceto a ação antiga **Propriedades**.
- Os controles de modo do cabeçalho continuam como **Padrão**, **Configuração** e **Edição**; **Edição** ativa as ferramentas do Canvas e não abre um painel de aparência.
- Ações contextuais e integração da Biblioteca Universal.
- Biblioteca Universal como aplicação independente, com seu próprio ciclo de vida, abas, armazenamento e recursos.
- Modelos de dados, flags, schemas, serviços de propriedades, aliases, persistência, migrações e runtime de interações.
- Serviços de grupo, geometria e composição que são usados pelo Canvas ou pela Biblioteca.

A remoção dos editores visuais não deve apagar os dados dos atores, os formatos de layout, os contratos de persistência nem os serviços de domínio que poderão ser consumidos por uma futura interface contextual.

## Rotas antigas que não podem existir

- Ação **Propriedades** em qualquer menu contextual do Canvas.
- Um segundo menu contextual no elemento raiz da ficha, concorrendo com o menu único do Canvas.
- Duplo clique no componente ou em uma linha de camada abrindo o antigo Inspetor.
- `_openFloatingPanel`, `_mountFloatingUI`, `NexusPanelWindow` ou `_nexusPanelWindows`.
- Registro de ferramentas/painéis e renderizador de Inspetor.
- Templates-fonte ocultos dos seis painéis.
- Listener especializado que só existe para editar campos dentro desses painéis.
- Estilos específicos dos painéis ou da antiga barra de ferramentas.
- Flag temporária `SHEET_CANVAS_ONLY_MODE` usada para manter o Inspetor como exceção.

## Inventário técnico

### Removidos nesta branch

- `scripts/core/window-layering.js`
- `scripts/sheets/panel-window.js`
- `scripts/sheets/sheet-inspector-renderer.js`
- `scripts/sheets/sheet-tool-navigation.js`
- `scripts/sheets/sheet-tool-registry.js`
- `scripts/sheets/actor-property-picker-listeners.js`
- `scripts/sheets/actor-property-value-listeners.js`
- `scripts/sheets/actor-alias-listeners.js`
- `scripts/sheets/property-picker-view.js`
- `templates/actors/panel-window.hbs`
- `styles/nexus-floating-panels.css`

### Reestruturados nesta branch

- `actor-sheet-v1.0.0.js`: remove ciclo de vida dos painéis, renderização do Inspetor, projeções de aliases/propriedades/camadas e handlers exclusivos dos editores; mantém Canvas e navegação de layouts.
- `actor-sheet-listeners.js`: mantém controles inline, perícias, recursos e integração com a Biblioteca; remove o menu contextual duplicado da raiz da ficha e os handlers dos painéis antigos.
- `canvas-interactions.js`: concentra o único menu contextual do Canvas, incluindo salvar componentes/grupos na Biblioteca; remove a ação Propriedades.
- `canvas-interactions.js`: remove ação contextual Propriedades, abertura por duplo clique e verificações de painéis antigos.
- `actor-sheet-context.js`: mantém apenas a projeção visual necessária ao Canvas e apresentações de componentes; elimina viewmodels de painéis.
- `sheet-focus-controller.js`: mantém seleção e operações de grupo; elimina helpers exclusivos do Inspetor/árvore visual.
- `sheet-interaction-state.js`: renomeia o alvo de edição antigo para `focusedComponentId`, preservando o foco de componente sem manter estado de painel.
- CSS: remove seletores dos editores antigos e reescopa regras da Biblioteca para `.nexus-library-application`.
- `system.json`: deixa de carregar a folha de estilos dos painéis antigos.

## Testes e contratos

Os testes devem comprovar que:

1. O template não contém `data-tool-panel`, `nexus-panel-source` ou drawers dos editores.
2. O código ativo não registra nem abre `NexusPanelWindow`.
3. Existe apenas um menu contextual do Canvas; ele não oferece Propriedades e mantém a ação de salvar na Biblioteca.
4. Duplo clique não tenta abrir o Inspetor.
5. A barra `nexus-floating-tools` não existe; a navegação de páginas continua funcional.
6. A Biblioteca Universal continua independente e com seus fluxos.
7. Canvas, grupos, seleção, geometria, dados e runtime de interações continuam preservados.
8. O pacote não referencia arquivos removidos.

## Histórico da PR anterior

A PR #187 foi preparada sobre uma base anterior e não pode ser incorporada diretamente: ela estava divergente da `main` atual e ainda conservava a ação contextual Propriedades e uma rotina de duplo clique do Inspetor. Esta branch foi aberta a partir da `main` atual para portar a intenção com as correções recentes do Canvas e fechar essas lacunas.

## Validação

- [ ] Revisão completa de referências a painéis/menus antigos em scripts, templates, CSS, manifestos, testes e documentação.
- [ ] Suíte de testes automatizados aprovada.
- [ ] Validação de pacote e integridade do ZIP aprovadas.
- [ ] Revisão do diff para confirmar que funcionalidades compartilhadas não foram removidas.
- [ ] CI da PR aprovado.
- [ ] Teste manual no Foundry VTT 14.360 pelo responsável do projeto.

**Importante:** testes automatizados não substituem a validação manual no Foundry. Até a aprovação desta lista, não publicar release nem atualizar o manifesto estável.
