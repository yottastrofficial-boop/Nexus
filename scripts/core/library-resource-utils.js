import { DESIGN_THEME_CHOICES } from "./design-constants.js";
import { matchesLibrarySearchQuery } from "./library-search-query.js";
import { DESIGN_PROFILE_SCHEMA_VERSION } from "./design-profile.js";
/**
 * Shared normalization and query helpers for the NEXUS Universal Library.
 * Kept independent from concrete providers and UI modules.
 */

export const PROVIDER_ID = /^[a-z][a-z0-9._-]{1,63}$/i;
export const MAX_PAGE_SIZE = 50;
export const LOGIC_TYPE_BY_COLLECTION = Object.freeze({ properties: "property", rules: "rule", behaviors: "behavior", flows: "flow", functions: "function" });
export const COLLECTION_TYPES = Object.freeze({
  components: "component",
  groups: "group",
  compositions: "composition",
  layouts: "layout",
  templates: "template",
  assets: "asset",
  media: "media",
  themes: "theme",
  styles: "style",
  properties: "property",
  rules: "rule",
  behaviors: "behavior",
  flows: "flow",
  functions: "function"
});
export const THEME_LABELS = DESIGN_THEME_CHOICES;

// Canonical default destinations for resources that are intrinsically part of
// the NEXUS catalog. User folder assignments still override these locations.
export function getDefaultLibraryFolderId(collection, entry = {}) {
  if (collection === "themes") return "nexus-base-nexus-temas";
  if (collection === "groups") return "nexus-base-nexus-componentes";
  if (collection === "compositions") return "nexus-base-nexus-composicoes";
  if (collection === "styles") {
    return String(entry.type ?? entry.kind ?? "").toLowerCase() === "font"
      ? "nexus-base-assets-fontes"
      : "nexus-base-nexus-estilos-visuais";
  }
  return "";
}

export const COLLECTION_KINDS = Object.freeze({
  components: "component",
  groups: "group",
  compositions: "composition",
  layouts: "layout",
  templates: "template",
  assets: "asset",
  media: "media",
  themes: "theme",
  styles: "style",
  properties: "logic",
  rules: "logic",
  behaviors: "logic",
  flows: "logic",
  functions: "logic"
});

export const cleanText = (value, max = 240) => String(value ?? "").trim().slice(0, max);
export function normalizeThumbnailSource(value) {
  const source = cleanText(value, 2048);
  if (!source || source.includes(String.fromCharCode(92)) || /[\u0000-\u001f]/.test(source)) return "";
  if (/^https?:\/\//i.test(source)) {
    try {
      const url = new URL(source);
      return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
    } catch { return ""; }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(source) || source.startsWith("//")) return "";
  let segments;
  try { segments = source.split(/[?#]/, 1)[0].split("/").map(part => decodeURIComponent(part)); }
  catch { return ""; }
  if (segments.some(part => part === "." || part === ".." || part.includes("/"))) return "";
  return /^\/?[a-z0-9_.-]+(?:\/[a-z0-9_.-]+)*(?:[?#][^\s]*)?$/i.test(source) ? source : "";
}
export const safeLimit = value => Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(Number(value) || 30)));
export const safeOffset = value => Math.max(0, Math.floor(Number(value) || 0));
export const isPlainObject = value => Boolean(value && typeof value === "object" && !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null));

export function cloneReference(value, depth = 0) {
  if (depth > 8) throw new Error("A referência da Biblioteca é profunda demais.");
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("A referência contém um número inválido.");
    return value;
  }
  if (Array.isArray(value)) return value.slice(0, 64).map(item => cloneReference(item, depth + 1));
  if (!isPlainObject(value)) throw new Error("A referência precisa conter somente dados simples.");
  const result = {};
  for (const [key, child] of Object.entries(value)) {
    if (["__proto__", "prototype", "constructor"].includes(key)) continue;
    result[key] = cloneReference(child, depth + 1);
  }
  return result;
}

export const THEME_PREVIEW_COMPONENTS = Object.freeze(["buttons", "panels", "containers", "highlights", "fields"]);
export function normalizeThemePreview(raw) {
  if (!isPlainObject(raw)) return null;
  const source = isPlainObject(raw.profile) ? raw.profile : raw;
  const paletteSource = isPlainObject(source.palette) ? source.palette : {};
  const palette = {};
  for (const [key, value] of Object.entries(paletteSource)) {
    if (/^(panel|surface|input|border|text|muted|hover|scroll|windowHeader|windowContent|menu|placeholder|resourceButton|canvas|card|accent|highlight|button)$/.test(key) &&
        typeof value === "string" && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim())) palette[key] = value.trim();
  }
  const typography = isPlainObject(source.typography) ? source.typography : {};
  const family = cleanText(typography.family, 180);
  const safeFamily = family && /^[\w\s'",.-]+$/.test(family) ? family : "";
  const layoutSource = isPlainObject(source.layout) ? source.layout : {};
  const layout = {
    density: ["compact", "comfortable", "spacious"].includes(layoutSource.density) ? layoutSource.density : "comfortable",
    radius: ["sharp", "soft", "rounded"].includes(layoutSource.radius) ? layoutSource.radius : "rounded",
    spacing: Math.min(3, Math.max(0.5, Number(layoutSource.spacing) || 1)),
    controlHeight: Math.min(44, Math.max(28, Number(layoutSource.controlHeight) || 34))
  };
  const componentsSource = isPlainObject(source.components) ? source.components : {};
  const components = {};
  for (const key of THEME_PREVIEW_COMPONENTS) {
    const component = isPlainObject(componentsSource[key]) ? componentsSource[key] : {};
    const safeColor = value => typeof value === "string" && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim()) ? value.trim() : "";
    components[key] = {
      background: safeColor(component.background),
      text: safeColor(component.text),
      border: safeColor(component.border),
      borderStyle: ["solid", "dashed", "dotted", "none"].includes(component.borderStyle) ? component.borderStyle : "solid",
      borderWidth: Math.min(4, Math.max(0, Number(component.borderWidth) || 0)),
      radius: Math.min(18, Math.max(0, Number(component.radius) || 0))
    };
  }
  return Object.freeze({
    schemaVersion: Number(source.schemaVersion) || DESIGN_PROFILE_SCHEMA_VERSION,
    preset: cleanText(source.preset ?? source.id, 48),
    name: cleanText(source.name, 120),
    palette: Object.freeze(palette),
    typography: Object.freeze({ family: safeFamily, baseSize: Math.min(18, Math.max(10, Number(typography.baseSize) || 13)) }),
    layout: Object.freeze(layout),
    components: Object.freeze(Object.fromEntries(Object.entries(components).map(([key, value]) => [key, Object.freeze(value)])))
  });
}

export function normalizeResource(raw, providerId, defaultOrigin = providerId) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new TypeError("O provedor retornou um recurso inválido.");
  }
  const id = cleanText(raw.id, 192);
  const kind = cleanText(raw.kind, 48);
  const type = cleanText(raw.type, 64);
  const name = cleanText(raw.name, 160);
  if (!id || !kind || !type || !name) {
    throw new Error("Cada recurso precisa de id, kind, type e name.");
  }
  const tags = Array.isArray(raw.tags)
    ? [...new Set(raw.tags.map(tag => cleanText(tag, 48)).filter(Boolean))].slice(0, 32)
    : [];
  const capabilities = Array.isArray(raw.capabilities)
    ? [...new Set(raw.capabilities.map(value => cleanText(value, 48)).filter(Boolean))].slice(0, 24)
    : [];
  return Object.freeze({
    id,
    providerId,
    kind,
    type,
    name,
    version: Math.max(1, Number(raw.version) || 1),
    description: cleanText(raw.description, 1000),
    tags: Object.freeze(tags),
    thumbnail: normalizeThumbnailSource(raw.thumbnail),
    documentType: cleanText(raw.documentType, 64),
    packLabel: cleanText(raw.packLabel, 120),
    previewColors: Object.freeze((Array.isArray(raw.previewColors) ? raw.previewColors : []).slice(0, 8).map(item => ({ label: cleanText(item?.label, 32), value: typeof item?.value === "string" && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(item.value) ? item.value : "" })).filter(item => item.label && item.value)),
    fontFamily: cleanText(raw.fontFamily, 180),
    themePreview: normalizeThemePreview(raw.themePreview),
    folder: cleanText(raw.folder, 160),
    libraryFolderId: cleanText(raw.libraryFolderId ?? raw.defaultFolderId, 64),
    sizeBytes: Number.isFinite(Number(raw.sizeBytes ?? raw.size)) && Number(raw.sizeBytes ?? raw.size) >= 0 ? Number(raw.sizeBytes ?? raw.size) : null,
    modifiedAt: cleanText(raw.modifiedAt ?? raw.updatedAt ?? raw.lastModified, 40),
    origin: cleanText(raw.origin, 48) || defaultOrigin,
    reference: Object.freeze(cloneReference(raw.reference ?? {})),
    capabilities: Object.freeze(capabilities),
    isExternal: Boolean(raw.isExternal),
    isCompendium: Boolean(raw.isCompendium)
  });
}

export function matchesText(resource, query) {
  if (!query || resource.providerId === "foundry-documents") return true;
  const searchText = [
    resource.name, resource.description, resource.type, resource.folder,
    ...(Array.isArray(resource.tags) ? resource.tags : [])
  ].join(" ");
  return matchesLibrarySearchQuery({ ...resource, searchText }, query);
}



/**
 * Cache one in-flight asynchronous build per object key. Rejected builds are
 * evicted, and invalidation during a pending build cannot repopulate the cache.
 */
export function getOrCreateWeakPromise(cache, key, factory) {
  if (!cache || typeof cache.get !== "function" || typeof cache.set !== "function" ||
      typeof cache.delete !== "function" || typeof factory !== "function") {
    throw new TypeError("Cache assíncrono inválido.");
  }
  if (key === null || (typeof key !== "object" && typeof key !== "function")) {
    return Promise.resolve().then(factory);
  }
  let pending = cache.get(key);
  if (pending) return pending;
  pending = Promise.resolve().then(factory);
  cache.set(key, pending);
  pending.catch(() => {
    if (cache.get(key) === pending) cache.delete(key);
  });
  return pending;
}
