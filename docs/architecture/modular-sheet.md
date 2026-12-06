# Ficha NEXUS — módulos ativos

Este documento descreve a composição atual da ficha após a remoção integral dos menus antigos em 06/12/2026. A decisão completa e os limites de preservação estão em [LEGACY_SHEET_MENUS_REMOVAL.md](../LEGACY_SHEET_MENUS_REMOVAL.md).

## Composição ativa

```text
actor-sheet-v1.0.0.js
  ├─ actor-sheet-context.js
  │    └─ projeções de componentes e apresentações visuais do Canvas
  ├─ actor-sheet-listeners.js
  │    ├─ eventos do Canvas e campos inline
  │    ├─ actor-sheet-skill-listeners.js
  │    ├─ actor-sheet-resource-listeners.js
  │    └─ integração com Biblioteca Universal
  ├─ canvas-interactions.js
  │    ├─ seleção, atalhos e menu contextual do Canvas
  │    ├─ grupos e molduras redimensionáveis
  │    └─ geometria e ordenação
  ├─ canvas-play-interactions.js
  │    └─ execução de interações configuradas nos componentes
  ├─ sheet-focus-controller.js
  │    └─ seleção, grupos e operações de ordenação
  ├─ sheet-interaction-state.js
  │    └─ selectedIds e focusedComponentId
  └─ sheet-layout-navigation-context.js
       └─ reconhecimento do portal de navegação de páginas
```

## Domínios preservados fora da UI da ficha

- `actor-property-service.js`, `property-read-model.js`, `property-resolver.js`, `property-catalog.js` e `actor-property-writes.js`: leitura, catálogo, resolução e persistência de propriedades.
- `actor-property-definitions.js`, `actor-aliases.js` e `property-schema.js`: definições, aliases e schemas.
- `interactions.js`: normalização, comandos de domínio, biblioteca de interações e runtime. Os renderizadores DOM do antigo editor foram removidos.
- `group-hierarchy.js` e os módulos de geometria: hierarquia, composição, molduras e operações de grupos.
- Biblioteca Universal e Design Studio continuam como aplicações independentes.

## Módulos antigos removidos

- `panel-window.js`, `sheet-inspector-renderer.js`, `sheet-tool-navigation.js`, `sheet-tool-registry.js` e `window-layering.js`.
- `actor-property-picker-listeners.js`, `actor-property-value-listeners.js`, `actor-alias-listeners.js` e `property-picker-view.js`.
- `panel-window.hbs` e `nexus-floating-panels.css`.

## Fronteiras

A remoção da interface antiga não remove dados, flags, schemas, IDs, caminhos de propriedades, fórmulas, aliases, layouts ou fluxos já persistidos. Uma futura UI contextual deverá consumir os serviços existentes; não deve reintroduzir os painéis removidos nem duplicar regras de domínio.
