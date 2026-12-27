# Contrato de dados do Design System — schema 7 (E1a)

Estado: implementado e coberto por testes automatizados (Node). **Não validado no Foundry 14.360.**
Escopo: dados, resolver, migração, snapshot e filtros da Library. Nenhuma mudança visual ou de layout.

## Hierarquia

`Global → Família → Componente → Variante` (a Instância fica na ficha, fora do Studio).
Famílias = as 8 categorias do catálogo (`actions, inputs, selection, surfaces, navigation, overlays, feedback, structure`).
As 5 categorias antigas do perfil (`buttons, panels, containers, highlights, fields`) **continuam separadas**, sem mapeamento.
`variant` (campo do catálogo) é o *seletor* de variante, não um valor herdável.

## Formato

- `schemaVersion: 7`, `format: "NEXUS-DESIGN/7"`; importação aceita `NEXUS-DESIGN/1..7`; versões maiores são recusadas.
- Pacote de tema: `NEXUS-THEME/1`, `engineVersion: 2` (importa 1 e 2; maior é recusado).
- Campos antigos preservados: `components`, `customCss`, `componentStyles`, `componentOptions`, `systemComponentStyles`, `systemComponentOptions`, `palette`, `typography`, `layout`, `accessibility`.

## Namespace `systemUI` (novo, independente de `components`)

```
systemUI: {
  families:   { [familyId]: { [prop]: valor } },
  components: { [componentId]: { props: { [prop]: valor }, variants: { [variantId]: { props: { [prop]: valor } } } } },
  orphans:    { components: {}, families: {}, variants: {}, props: {} },   // dados válidos de outra época, sem aplicação
  unknown:    { profile: { [chaveDesconhecida]: valor }, ... }             // chaves desconhecidas do perfil
}
```

Somente chaves explícitas existem (esparso). Ausência = herdar. Nunca se copiam valores do pai para o filho.
`orphans` e `unknown` têm limite de 24.000 caracteres cada (excedente é descartado com diagnóstico `orphan-truncated`).

## Classificação das 58 props (`SYSTEM_UI_PROP_CLASSIFICATION`)

Cada prop do catálogo recebe `role` (`style` | `behavior`), `group` e, se aplicável, `global`.
- **style** (cascata): `color, customColor, size, borderRadius, thickness, padding, spacing, minWidth, minHeight, maxWidth, width, height, itemHeight, fullWidth, resize, elevation, disableElevation, disableRipple`.
- **behavior** (fora da cascata): `variant` (seletor), estrutura (`orientation, placement, attached, rows, show*`), capacidades (`resizable, clearable, clickable, delay`), estado (`disabled, loading, checked, error, indeterminate, selectedIndex, value, severity`), conteúdo (`label, helperText, placeholder, startIcon, endIcon, icon, tooltip, ariaLabel`).
- Só `borderRadius` herda token global (`layout.radius`: sharp 2, soft 5, rounded 8). Demais props pulam o nível global.
- Metadados mínimos novos por componente: `renderer` (`generic|custom`, inferência a validar na E1b), `html` (`tag`, `root`), `demo` (`variants`, `defaultVariant`).

## Resolver (`scripts/core/system-ui-resolver.js`)

Puro. `resolveSystemUIProp(systemUI, componentId, prop, { variant, globals })` → `{ value, origin }` com origem em
`variant | component | family | global | default`; props de comportamento retornam `cascaded: false`.
Auxiliares puros: `setSystemUIOverride`, `clearSystemUIOverride` (restaurar propriedade = remove só aquele nível),
`resetSystemUILevel` (restaurar nível), `getSystemUIGlobalTokens`. Override igual ao padrão continua override.

## Migração (`scripts/core/system-ui-profile.js`, `migrateDesignProfile`)

Pura, idempotente, não muta a entrada, em memória na leitura. Diagnósticos: `unknown-component, unknown-family, unknown-variant, unknown-prop, behavior-prop-in-cascade, invalid-value, unknown-top-level, orphan-truncated`.
Conversão de v≤6: campos legados mantidos; para cada prop `style`, valor legado ≠ padrão do catálogo vira override de componente em `systemUI`.
Props de comportamento e CSS ficam só nos campos legados. Componentes/props removidos do catálogo, valores inválidos e chaves desconhecidas vão para `orphans`/`unknown`.

**Limitações até a E1b:** o Studio atual ainda grava `systemComponentOptions` (valores completos). Em v6 um valor explícito igual ao padrão é indistinguível de "não customizado". Edições pelo caminho legado podem criar override, mas não removê-lo.

## Snapshot e recuperação

Antes do primeiro salvamento de um perfil armazenado com schema < 7, a cópia **bruta** é guardada uma única vez e nunca sobrescrita:
- Settings: `designWorldProfileSnapshot` / `designUserProfileSnapshot` (`NEXUS-DESIGN-SNAPSHOT/1`).
- Library: `legacySnapshot` na própria entrada do tema.
Ler não persiste nada. Recuperação: `design.getProfileSnapshot(scope)` e `design.restoreProfileSnapshot(scope)` (grava a cópia bruta de volta; a leitura migra em memória). Não há downgrade automático nem interface para isso nesta etapa.

## Library

Perfis `schemaVersion <= 7` são listados (migrados em memória); perfis futuros (`> 7`) continuam visíveis só como protegidos: sem renomear, excluir ou sobrescrever.
Ajustados: `design-library.js` (filtro `===` → `<=`), `library-nexus-provider.js` (removido o filtro que ocultava perfis antigos).
