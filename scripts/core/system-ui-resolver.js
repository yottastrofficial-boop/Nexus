/**
 * NEXUS System UI inheritance resolver (schema 7).
 *
 * Pure module: no DOM, no Foundry globals, no side effects, never mutates its input.
 *
 * Cascade, per property (the most specific level that holds the key wins):
 *   variant -> component -> family -> global -> catalog default
 *
 * Rules:
 * - An absent key means "inherit". Parent values are never copied down.
 * - A key present with a value equal to the default is still an override.
 * - Only props classified as role "style" take part. Behavior props are outside the cascade.
 * - A prop only inherits a global token when the catalog declares `global` for it.
 * - Unknown components/props are never applied; they are preserved by the migration (orphans).
 *
 * Shape of the `systemUI` namespace (profile.systemUI):
 *   {
 *     families:   { [familyId]: { [prop]: value } },
 *     components: { [componentId]: { props: { [prop]: value }, variants: { [variantId]: { props: { [prop]: value } } } } },
 *     orphans:    { components: {}, families: {}, variants: {}, props: {} },
 *     unknown:    {}
 *   }
 * The Instance level stays in the actor sheet and is outside the Studio.
 */
import { SYSTEM_UI_COMPONENTS, SYSTEM_UI_COMPONENT_CATEGORIES } from "./system-ui-components.js";

export const SYSTEM_UI_LEVELS = Object.freeze(["variant", "component", "family", "global", "default"]);

const RADIUS_TOKENS = Object.freeze({ sharp: 0, soft: 5, rounded: 8 });

const isRecord = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const own = (object, key) => isRecord(object) && Object.hasOwn(object, key);

export function createEmptySystemUI() {
  return {
    families: {},
    components: {},
    orphans: { components: {}, families: {}, variants: {}, props: {} },
    unknown: {}
  };
}

/** Returns the catalog prop schema, or null for an unknown component/prop. */
export function getSystemUIPropSchema(componentId, prop) {
  const definition = SYSTEM_UI_COMPONENTS[componentId];
  return definition && Object.hasOwn(definition.props, prop) ? definition.props[prop] : null;
}

export function isSystemUIStyleProp(componentId, prop) {
  return getSystemUIPropSchema(componentId, prop)?.role === "style";
}

/** Validates a value against a catalog prop schema. Never throws; never coerces strings to numbers. */
export function coerceSystemUIValue(schema, value) {
  if (!schema) return { valid: false, value: undefined };
  if (schema.type === "enum") return schema.values.includes(value) ? { valid: true, value } : { valid: false, value: undefined };
  if (schema.type === "boolean") return typeof value === "boolean" ? { valid: true, value } : { valid: false, value: undefined };
  if (schema.type === "number") {
    if (typeof value !== "number" || !Number.isFinite(value)) return { valid: false, value: undefined };
    return { valid: true, value: Math.min(schema.max, Math.max(schema.min, value)) };
  }
  if (schema.type === "color") return typeof value === "string" && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) ? { valid: true, value } : { valid: false, value: undefined };
  return typeof value === "string" ? { valid: true, value: value.slice(0, 160) } : { valid: false, value: undefined };
}

/** Global tokens derived from the profile (only those a catalog prop declares through `global`). */
export function getSystemUIGlobalTokens(profile) {
  const layout = isRecord(profile?.layout) ? profile.layout : {};
  const tokens = {};
  if (Object.hasOwn(RADIUS_TOKENS, layout.radius)) tokens["layout.radius"] = RADIUS_TOKENS[layout.radius];
  // Same factor theme.js uses for --nexus-density-scale x --nexus-spacing-unit, so tokens and components agree.
  const density = layout.density === "compact" ? 0.88 : layout.density === "spacious" ? 1.14 : 1;
  const spacing = typeof layout.spacing === "number" && Number.isFinite(layout.spacing) ? Math.min(1.5, Math.max(0.75, layout.spacing)) : 1;
  tokens["layout.density"] = Math.round(density * spacing * 1000) / 1000;
  return tokens;
}

/**
 * Bridge from the customization cascade to the GLOBAL controls (Foundry windows, sheets, panels, sidebar).
 * token -> [component, prop, unit]. Only the family/component levels apply (a variant is a per-element style, never
 * a global one). Without a customization the token is `initial`, so `var(token, fallback)` keeps today's look.
 */
export const SYSTEM_UI_THEME_TOKENS = Object.freeze({
  "--nexus-ui-button-radius": ["button", "borderRadius"],
  "--nexus-ui-button-height": ["button", "minHeight"],
  "--nexus-ui-field-radius": ["text-field", "borderRadius"],
  "--nexus-ui-select-radius": ["select", "borderRadius"],
  "--nexus-ui-panel-radius": ["panel", "borderRadius"],
  "--nexus-menu-item-height": ["menu", "itemHeight"],
  "--nexus-menu-min-width": ["menu", "minWidth"]
});

export function getSystemUIThemeTokens(profile) {
  const systemUI = profile?.systemUI;
  const tokens = {};
  for (const [token, [componentId, prop]] of Object.entries(SYSTEM_UI_THEME_TOKENS)) {
    const resolved = resolveSystemUIProp(systemUI, componentId, prop);
    tokens[token] = resolved && ["component", "family"].includes(resolved.origin) ? `${resolved.value}px` : "initial";
  }
  return tokens;
}

/** Family of a component = its catalog category. */
export function getSystemUIFamilyId(componentId) {
  return SYSTEM_UI_COMPONENTS[componentId]?.category ?? null;
}

export function listSystemUIFamilyIds() {
  return Object.keys(SYSTEM_UI_COMPONENT_CATEGORIES);
}

/**
 * Resolves one prop. Returns { prop, role, cascaded, value, origin }.
 * origin is one of SYSTEM_UI_LEVELS; behavior props return cascaded:false, origin:null, value:undefined.
 * Unknown component/prop returns null.
 */
export function resolveSystemUIProp(systemUI, componentId, prop, { variant = null, globals = {} } = {}) {
  const schema = getSystemUIPropSchema(componentId, prop);
  if (!schema) return null;
  if (schema.role !== "style") return { prop, role: schema.role, cascaded: false, value: undefined, origin: null };
  const definition = SYSTEM_UI_COMPONENTS[componentId];
  const component = isRecord(systemUI?.components?.[componentId]) ? systemUI.components[componentId] : null;
  const variantProps = variant && definition.variants.includes(variant) ? component?.variants?.[variant]?.props : null;
  const levels = [
    ["variant", variantProps],
    ["component", component?.props],
    ["family", systemUI?.families?.[definition.category]]
  ];
  for (const [origin, bag] of levels) {
    if (!own(bag, prop)) continue;
    const checked = coerceSystemUIValue(schema, bag[prop]);
    if (checked.valid) return { prop, role: "style", cascaded: true, value: checked.value, origin };
  }
  if (schema.global && Object.hasOwn(globals, schema.global)) {
    const global = coerceSystemUIValue(schema, globals[schema.global]);
    if (global.valid) return { prop, role: "style", cascaded: true, value: global.value, origin: "global" };
  }
  const scale = schema.globalScale ? globals[schema.globalScale] : 1;
  if (schema.type === "number" && Number.isFinite(scale) && scale !== 1) {
    const scaled = coerceSystemUIValue(schema, Math.round(schema.default * scale));
    if (scaled.valid) return { prop, role: "style", cascaded: true, value: scaled.value, origin: "global" };
  }
  return { prop, role: "style", cascaded: true, value: schema.default, origin: "default" };
}

/** Resolves every style prop of a component: { componentId, variant, values, origins }. */
export function resolveSystemUIComponent(systemUI, componentId, options = {}) {
  const definition = SYSTEM_UI_COMPONENTS[componentId];
  if (!definition) return null;
  const values = {};
  const origins = {};
  for (const prop of Object.keys(definition.props)) {
    const resolved = resolveSystemUIProp(systemUI, componentId, prop, options);
    if (!resolved?.cascaded) continue;
    values[prop] = resolved.value;
    origins[prop] = resolved.origin;
  }
  return { componentId, variant: options.variant ?? null, values, origins };
}

const clone = value => structuredClone(value);

function locate(draft, { level, componentId, familyId, variant }, create) {
  if (level === "family") {
    if (!create && !isRecord(draft.families[familyId])) return null;
    return (draft.families[familyId] ??= {});
  }
  if (level === "component" || level === "variant") {
    if (!create && !isRecord(draft.components[componentId])) return null;
    const entry = (draft.components[componentId] ??= { props: {}, variants: {} });
    entry.props = isRecord(entry.props) ? entry.props : {};
    entry.variants = isRecord(entry.variants) ? entry.variants : {};
    if (level === "component") return entry.props;
    if (!create && !isRecord(entry.variants[variant])) return null;
    const scoped = (entry.variants[variant] ??= { props: {} });
    scoped.props = isRecord(scoped.props) ? scoped.props : {};
    return scoped.props;
  }
  return null;
}

function prune(draft) {
  for (const [id, entry] of Object.entries(draft.components)) {
    for (const [variant, scoped] of Object.entries(entry.variants ?? {})) if (!Object.keys(scoped.props ?? {}).length) delete entry.variants[variant];
    if (!Object.keys(entry.props ?? {}).length && !Object.keys(entry.variants ?? {}).length) delete draft.components[id];
  }
  for (const [id, bag] of Object.entries(draft.families)) if (!Object.keys(bag).length) delete draft.families[id];
}

/** Returns a new systemUI with one override set. Invalid targets/values return the input untouched (as a copy). */
export function setSystemUIOverride(systemUI, target, prop, value) {
  const draft = clone(systemUI ?? createEmptySystemUI());
  const componentId = target.componentId;
  const probe = target.level === "family"
    ? Object.values(SYSTEM_UI_COMPONENTS).find(def => def.category === target.familyId && own(def.props, prop))?.props[prop]
    : getSystemUIPropSchema(componentId, prop);
  if (!probe || probe.role !== "style") return draft;
  if (target.level === "variant" && !SYSTEM_UI_COMPONENTS[componentId]?.variants.includes(target.variant)) return draft;
  const checked = coerceSystemUIValue(probe, value);
  if (!checked.valid) return draft;
  const bag = locate(draft, target, true);
  if (bag) bag[prop] = checked.value;
  return draft;
}

/** Restores one property at one level = removes only that override (lower levels untouched). */
export function clearSystemUIOverride(systemUI, target, prop) {
  const draft = clone(systemUI ?? createEmptySystemUI());
  const bag = locate(draft, target, false);
  if (bag) delete bag[prop];
  prune(draft);
  return draft;
}

/** Restores a whole level = clears only that level (variant scope, component props, or family). */
export function resetSystemUILevel(systemUI, target) {
  const draft = clone(systemUI ?? createEmptySystemUI());
  if (target.level === "family") delete draft.families[target.familyId];
  else if (target.level === "variant") delete draft.components[target.componentId]?.variants?.[target.variant];
  else if (target.level === "component" && isRecord(draft.components[target.componentId])) draft.components[target.componentId].props = {};
  prune(draft);
  return draft;
}
