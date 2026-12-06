# Reestruturação dos menus flutuantes da ficha

> **Status atualizado em 06/12/2026 — SUPERSEDIDO COMO PLANO DE IMPLEMENTAÇÃO.** Este documento registra uma etapa anterior que propunha reconstruir e manter os seis painéis embutidos. A decisão posterior do projeto é removê-los integralmente, junto da barra de ferramentas flutuante antiga e dos caminhos de abertura do Inspetor. A direção vigente, o inventário de preservação e a validação estão em [LEGACY_SHEET_MENUS_REMOVAL.md](./LEGACY_SHEET_MENUS_REMOVAL.md). Use o documento novo como fonte de verdade para qualquer alteração nessa área.


## Objetivo

Preparar a consolidação dos sete destinos atuais da barra lateral em uma experiência de Workspace com painel contextual, preservando as capacidades existentes e evitando uma migração visual que quebre os fluxos de edição.

Este documento define a direção e os critérios de migração. Não autoriza remover ou substituir os painéis atuais antes da estabilização funcional e dos testes de paridade.

## Estrutura atual observada

A ficha cria os destinos a partir de `panelKeys` em `scripts/sheets/actor-sheet-v1.0.0.js`:

| Chave | Rótulo atual | Responsabilidade |
|---|---|---|
| `style` | Aparência global | Tema e apresentação visual |
| `component` | Propriedades | Inspeção e edição do componente selecionado |
| `layers` | Organização | Camadas, grupos e hierarquia |
| `library` | Biblioteca de elementos | Inserção e reutilização de recursos |
| `aliases` | Estrutura de dados | Caminhos, aliases e propriedades |
| `settings` | Configurações do editor | Preferências e opções da ficha |
| `behavior` | Comportamento | Interações e fluxos |

A Biblioteca e Comportamento usam janelas mais largas. Propriedades e Organização dependem da seleção atual do Canvas. Aparência e Configurações têm escopo global da ficha.

## Direção proposta

### 1. Workspace

Uma área de trabalho principal, com navegação agrupada por intenção:

- **Design:** Aparência global e Propriedades.
- **Estrutura:** Organização e Estrutura de dados.
- **Automação:** Comportamento.
- **Sistema:** Configurações do editor.
- **Biblioteca:** continua como espaço amplo, com navegação e múltiplas abas próprias.

### 2. Inspector contextual

Um único painel de inspeção muda seu conteúdo conforme a seleção e o contexto:

- Sem seleção: orientação e ações gerais do Canvas.
- Um componente: propriedades, apresentação e comportamento do componente.
- Múltiplos componentes: operações em lote e propriedades comuns.
- Grupo selecionado: hierarquia, composição e operações do grupo.

O Inspector não deve duplicar estado de edição. Ele deve consumir os serviços e controladores já existentes.

### 3. Canvas e menus contextuais

O Canvas continua sendo a superfície central. O menu de contexto deve oferecer ações compatíveis com o alvo clicado (fundo, componente ou grupo), sem substituir os controles persistentes nem depender exclusivamente de menus de botão direito.

## Restrições de implementação

1. Não remover funcionalidades atuais durante a primeira etapa.
2. Preservar IDs, chaves de estado, permissões e persistência existentes.
3. Não criar duas fontes de verdade para seleção, layout, tema ou abas.
4. Manter a Biblioteca como workspace independente enquanto suas abas e janelas forem parte do fluxo.
5. Reutilizar os serviços de tema, seleção, hierarquia, interações e Workspace.
6. Cada destino migrado deve manter equivalência funcional antes da remoção do painel antigo.
7. A migração deve ser incremental e reversível por etapa.

## Sequência recomendada

1. Estabilizar abertura/fechamento da Biblioteca, persistência das abas e criação de fluxos.
2. Corrigir contraste e estados de seleção no Canvas para todos os temas.
3. Padronizar os menus contextuais de fundo, componente e grupo.
4. Definir o contrato de contexto do Inspector (seleção, grupo, layout e escopo).
5. Migrar Propriedades e Organização como primeira fatia, por compartilharem dependência da seleção.
6. Migrar Aparência, Estrutura de dados, Comportamento e Configurações em etapas separadas.
7. Só então remover a navegação redundante e validar a experiência completa no Foundry VTT 14.360.

## Critérios de aceite da futura refatoração

- Cada ação atualmente disponível continua acessível.
- Abrir uma ferramenta não cria janelas duplicadas.
- Seleção e foco permanecem coerentes ao trocar de painel.
- Mudanças de tema atualizam Canvas, Inspector, menus e janelas sem cores ilegíveis.
- Menus contextuais funcionam com mouse, teclado e alvos dinâmicos.
- A Biblioteca mantém abas independentes, fechamento, criação e restauração de sessão.
- Não há regressões nos testes automatizados e a validação manual no Foundry 14.360 cobre os sete destinos.
