/**
 * Universal Library Explorer view.
 *
 * This module owns only catalog presentation and selection. It does not know
 * about Actor sheets, Canvas components, or the persistence implementation.
 * The caller supplies the registry and user-preference callbacks.
 */
import { toggleLibraryCollectionResource, removeLibraryResourceReferences } from "../core/library-preferences.js";
import { setActiveLibraryDragPreview, clearActiveLibraryDragPreview } from "../core/library-drop-preview.js";
import { getLibraryDesignProfilePreviewModel } from "./theme-inspector.js";
import { createLibraryPreviewFrame, getLibraryPreviewRenderer } from "./preview-renderer.js";
import { createExplorerSelectionModel } from "../core/explorer-selection-model.js";
import { getLibraryMediaPreviewModel, normalizeSafeLibraryMediaSource as safeMediaSource } from "../core/library-media-model.js";
export { getLibraryMediaInsertionSource } from "../core/library-media-model.js";

const PAGE_SIZE = 30;
const LIBRARY_FOLDER_ICON_CLASSES = Object.freeze({
  folder: "fa-regular fa-folder", actors: "fa-solid fa-user-group", dragon: "fa-solid fa-dragon",
  equipment: "fa-solid fa-box-open", map: "fa-solid fa-map", book: "fa-solid fa-book",
  dice: "fa-solid fa-dice-d20", cards: "fa-solid fa-clone", music: "fa-solid fa-music",
  image: "fa-solid fa-image", landscape: "fa-solid fa-mountain-sun", palette: "fa-solid fa-palette",
  font: "fa-solid fa-font", puzzle: "fa-solid fa-puzzle-piece", layers: "fa-solid fa-layer-group",
  scroll: "fa-solid fa-scroll", sparkles: "fa-solid fa-wand-magic-sparkles",
  archive: "fa-solid fa-box-archive", star: "fa-solid fa-star"
});

const LEGACY_COLLECTIONS = new Set(["components", "groups", "compositions", "layouts", "templates", "assets", "media", "themes", "styles", "properties", "rules", "behaviors", "flows", "functions", "world-flows"]);

export function cloneLibraryPageForFiltering(page) {
  // Providers return immutable snapshots. The Explorer applies local folder
  // filters, so only the page shell and items array need writable copies.
  return { ...(page && typeof page === "object" ? page : {}), items: Array.isArray(page?.items) ? [...page.items] : [] };
}

export const getLibraryCatalogResourceKey = resource => {
  const reference = resource?.reference ?? {};
  if (resource?.providerId === "nexus-library" && reference.collection && reference.id) {
    return `${reference.collection}:${reference.id}`;
  }
  return `${String(resource?.providerId ?? "")}:${String(resource?.id ?? "")}`;
};
const canAccessCompendium = pack => {
  if (!pack || pack.visible === false) return false;
  const user = globalThis.game?.user;
  if (user?.isGM === true) return true;
  const observerPermission = globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OBSERVER ?? 2;
  if (!user || typeof pack.testUserPermission !== "function") return false;
  try { return pack.testUserPermission(user, observerPermission) === true; }
  catch { return false; }
};

export function populateLibraryCompendiumSelect(select, selectedIds = []) {
  if (!select) return [];
  const packs = globalThis.game?.packs;
  const entries = Array.isArray(packs?.contents)
    ? packs.contents
    : typeof packs?.values === "function" ? [...packs.values()] : [];
  const supported = new Set(["Actor", "Item", "Scene", "JournalEntry", "Macro", "Playlist", "RollTable", "Cards"]);
  const selected = new Set(Array.isArray(selectedIds) ? selectedIds.map(String) : []);
  select.replaceChildren();
  const available = entries.filter(pack =>
    canAccessCompendium(pack) && supported.has(pack.documentName) && typeof pack.collection === "string"
  );
  for (const pack of available) {
    const option = document.createElement("option");
    option.value = pack.collection;
    option.textContent = String(pack.metadata?.label ?? pack.collection) + " · " + String(pack.documentName);
    option.selected = selected.has(pack.collection);
    select.append(option);
  }
  if (!available.length) {
    const option = document.createElement("option");
    option.disabled = true;
    option.textContent = "Nenhum compêndio disponível";
    select.append(option);
  }
  return available.map(pack => pack.collection);
}

const resourceKey = getLibraryCatalogResourceKey;

export function getLibraryFolderPath(preferences, folderId) {
  const folders = Array.isArray(preferences?.folders) ? preferences.folders : [];
  let folder = folders.find(item => item.id === String(folderId ?? ""));
  if (!folder) return "";
  const names = [];
  const visited = new Set();
  while (folder && !visited.has(folder.id)) {
    visited.add(folder.id);
    names.push(String(folder.name ?? ""));
    folder = folders.find(item => item.id === folder.parentId);
  }
  return names.reverse().filter(Boolean).join(" / ");
}

export function createLibraryResourceDragPayload(resources) {
  const entries = new Map();
  for (const resource of Array.isArray(resources) ? resources : []) {
    const key = resourceKey(resource);
    const separator = key.indexOf(":");
    if (separator <= 0 || separator === key.length - 1) continue;
    entries.set(key, {
      providerId: resource.providerId,
      collection: key.slice(0, separator),
      entryId: key.slice(separator + 1),
      reference: resource.reference,
      kind: resource.kind,
      type: resource.type,
      name: resource.name,
      description: resource.description,
      thumbnail: resource.thumbnail,
      tags: resource.tags,
      capabilities: resource.capabilities,
      origin: resource.origin,
      documentName: resource.reference?.documentName,
      documentType: resource.reference?.documentType,
      ...(resource.shortcutId ? { shortcutId: String(resource.shortcutId) } : {})
    });
  }
  const values = [...entries.values()];
  if (!values.length) return null;
  return values.length === 1 ? values[0] : { ...values[0], resources: values };
}

/** Keeps Recentes in the persisted newest-first order when the default sort is active. */
export function sortLibraryRecentResources(resources, recentKeys) {
  const positions = new Map((Array.isArray(recentKeys) ? recentKeys : []).map((key, index) => [String(key), index]));
  return [...(Array.isArray(resources) ? resources : [])].sort((left, right) => {
    const leftPosition = positions.get(resourceKey(left)) ?? Number.POSITIVE_INFINITY;
    const rightPosition = positions.get(resourceKey(right)) ?? Number.POSITIVE_INFINITY;
    return leftPosition === rightPosition ? 0 : leftPosition - rightPosition;
  });
}

/** Removes hidden/stale selections when a new non-appended result page replaces the catalog. */
export function retainVisibleLibrarySelection(selectedKeys, visibleKeys) {
  const visible = new Set(Array.from(visibleKeys ?? [], String));
  return new Set(Array.from(selectedKeys ?? [], String).filter(key => visible.has(key)));
}

/** Merges catalog pages by stable resource identity, preserving the first occurrence. */
/** Describes the actual scope of the current catalog ordering while pagination is incomplete. */
export function formatLibraryCatalogCount({ loadedCount = 0, total = 0, hasMore = false, hasErrors = false, sortComplete = false, totalKnown = true } = {}) {
  const loaded = Math.max(0, Math.floor(Number(loadedCount) || 0));
  const found = Math.max(loaded, Math.floor(Number(total) || 0));
  const sourceWarning = hasErrors ? " · fontes indisponíveis" : "";
  if (!totalKnown && hasMore) {
    return `${loaded} carregados · total em apuração · ${sortComplete ? "ordenação global preservada" : "ordenação aplicada aos itens carregados"}${sourceWarning}`;
  }
  return hasMore
    ? `${loaded} carregados de ${found} encontrados · ${sortComplete ? "ordenação global preservada" : "ordenação aplicada aos itens carregados"}${sourceWarning}`
    : `${loaded} exibidos · ${found} encontrados${sourceWarning}`;
}

/** Returns the canonical value and label used by the catalog's type filter. */
export function getLibraryTypeFilterOption(resource) {
  const value = String(resource?.type ?? "").trim();
  return value ? Object.freeze({ value, label: value }) : null;
}

export function mergeLibraryResourcePages(previousResources, nextResources) {
  const merged = [];
  const seen = new Set();
  for (const resource of [...(Array.isArray(previousResources) ? previousResources : []), ...(Array.isArray(nextResources) ? nextResources : [])]) {
    const key = resourceKey(resource);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(resource);
  }
  return merged;
}

export function getLibraryTabIndexForKey(key, currentIndex, count) {
  if (!Number.isInteger(currentIndex) || !Number.isInteger(count) || count <= 0) return -1;
  if (key === "ArrowRight") return (currentIndex + 1) % count;
  if (key === "ArrowLeft") return (currentIndex - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return -1;
}
export const getLibraryCatalogPreferenceReference = key => {
  const value = String(key ?? "");
  const separator = value.indexOf(":");
  if (separator <= 0 || separator === value.length - 1) return null;
  const prefix = value.slice(0, separator);
  if (LEGACY_COLLECTIONS.has(prefix)) {
    return { providerId: "nexus-library", id: value };
  }
  return { providerId: prefix, id: value.slice(separator + 1) };
};

/**
 * Resolves a smart-view page in the user's stored key order while applying the
 * same catalog filters and calculating totals from the complete reference set.
 * Large collections are counted in bounded batches; page scans stop once full.
 */
export async function resolveLibrarySmartViewPage({
  registry,
  keys = [],
  offset = 0,
  pageSize = PAGE_SIZE,
  loadedCount = 0,
  knownTotal = null,
  filters = {},
  isCurrent = () => true
} = {}) {
  if (!registry || typeof registry.list !== "function") {
    throw new TypeError("A página inteligente precisa de um registro válido da Biblioteca.");
  }
  const orderedKeys = [...new Set((Array.isArray(keys) ? keys : []).map(String).filter(Boolean))];
  const size = Math.min(PAGE_SIZE, Math.max(1, Math.floor(Number(pageSize) || PAGE_SIZE)));
  const errors = [];
  const errorSnapshot = () => [...new Map(errors.map(error => [
    String(error?.providerId ?? "") + ":" + String(error?.message ?? error),
    error
  ])).values()];
  const listBatch = async (keyBatch, limit) => {
    const references = keyBatch.map(getLibraryCatalogPreferenceReference).filter(Boolean);
    if (!references.length) return { items: [], total: 0, errors: [] };
    const page = await registry.list({ ...filters, references, limit });
    if (Array.isArray(page?.errors)) errors.push(...page.errors);
    return page;
  };

  let total;
  if (knownTotal !== null && knownTotal !== undefined && Number.isFinite(Number(knownTotal))) {
    total = Math.max(0, Number(knownTotal));
  } else if (orderedKeys.length <= size) {
    const page = await listBatch(orderedKeys, size);
    if (!isCurrent()) return null;
    const byKey = new Map((Array.isArray(page?.items) ? page.items : []).map(resource => [resourceKey(resource), resource]));
    return {
      items: orderedKeys.map(key => byKey.get(key)).filter(Boolean),
      total: Math.max(0, Number(page?.total) || 0),
      hasMore: false,
      cursor: { smartOffset: orderedKeys.length },
      errors: errorSnapshot()
    };
  } else {
    total = 0;
    for (let start = 0; start < orderedKeys.length; start += 500) {
      const summary = await listBatch(orderedKeys.slice(start, start + 500), 1);
      if (!isCurrent()) return null;
      total += Math.max(0, Number(summary?.total) || 0);
    }
  }

  if (total === 0 || Number(loadedCount) >= total) {
    return { items: [], total, hasMore: false, cursor: { smartOffset: orderedKeys.length }, errors: errorSnapshot() };
  }

  let scanOffset = Math.min(orderedKeys.length, Math.max(0, Math.floor(Number(offset) || 0)));
  const items = [];
  while (scanOffset < orderedKeys.length && items.length < size) {
    const keyBatch = orderedKeys.slice(scanOffset, scanOffset + size);
    const page = await listBatch(keyBatch, size);
    if (!isCurrent()) return null;
    const byKey = new Map((Array.isArray(page?.items) ? page.items : []).map(resource => [resourceKey(resource), resource]));
    items.push(...keyBatch.map(key => byKey.get(key)).filter(Boolean));
    scanOffset += keyBatch.length;
  }

  return {
    items,
    total,
    hasMore: scanOffset < orderedKeys.length && Number(loadedCount) + items.length < total,
    cursor: { smartOffset: scanOffset },
    errors: errorSnapshot()
  };
}

const text = (value, fallback = "") => String(value ?? fallback);

export function createLibraryEventScope() {
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const cleanups = [];
  let disposed = false;
  const listen = (target, type, handler, options = {}) => {
    if (disposed || !target?.addEventListener) return;
    if (controller) {
      const normalized = typeof options === "boolean" ? { capture: options } : (options ?? {});
      target.addEventListener(type, handler, { ...normalized, signal: controller.signal });
    } else {
      target.addEventListener(type, handler, options);
      cleanups.push(() => target.removeEventListener(type, handler, options));
    }
  };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    controller?.abort();
    for (const cleanup of cleanups.splice(0)) cleanup();
  };
  return Object.freeze({ listen, dispose });
}

function makeElement(tag, className, content = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content !== "") element.textContent = content;
  return element;
}

const LIBRARY_RESOURCE_ICONS = Object.freeze({
  component: "fa-solid fa-puzzle-piece",
  composition: "fa-solid fa-layer-group",
  group: "fa-solid fa-object-group",
  layout: "fa-solid fa-table-columns",
  template: "fa-solid fa-file-lines",
  asset: "fa-solid fa-cube",
  media: "fa-solid fa-photo-film",
  theme: "fa-solid fa-palette",
  style: "fa-solid fa-swatchbook",
  logic: "fa-solid fa-diagram-project",
  document: "fa-solid fa-file",
  property: "fa-solid fa-list-check",
  rule: "fa-solid fa-scale-balanced",
  behavior: "fa-solid fa-bolt",
  flow: "fa-solid fa-diagram-project",
  function: "fa-solid fa-code"
});

const DOCUMENT_RESOURCE_ICONS = Object.freeze({
  actors: "fa-solid fa-user",
  items: "fa-solid fa-box",
  scenes: "fa-solid fa-map",
  journals: "fa-solid fa-book-open",
  macros: "fa-solid fa-code",
  playlists: "fa-solid fa-music",
  tables: "fa-solid fa-dice",
  cards: "fa-solid fa-clone"
});

export function getLibraryResourceIcon(resource = {}) {
  const type = String(resource.type ?? "").toLocaleLowerCase().replace(/[\s_-]/g, "");
  if (resource.kind === "logic") return LIBRARY_RESOURCE_ICONS[type] ?? LIBRARY_RESOURCE_ICONS.logic;
  if (resource.kind === "document") return DOCUMENT_RESOURCE_ICONS[type] ?? LIBRARY_RESOURCE_ICONS.document;
  return LIBRARY_RESOURCE_ICONS[resource.kind] ?? LIBRARY_RESOURCE_ICONS.asset;
}


const THEME_PREVIEW_LABELS = Object.freeze({
  canvasColor: "Canvas", canvas: "Canvas",
  cardColor: "Cartão", card: "Cartão",
  highlightColor: "Destaque", highlight: "Destaque",
  buttonColor: "Botão", button: "Botão",
  accentColor: "Acento", accent: "Acento",
  panelColor: "Painel", panel: "Painel",
  surfaceColor: "Superfície", surface: "Superfície",
  textColor: "Texto", text: "Texto",
  borderColor: "Borda", border: "Borda",
  fieldColor: "Campo", field: "Campo",
  mutedTextColor: "Texto secundário", mutedText: "Texto secundário"
});

export function getLibraryThemePreviewColors(raw = {}) {
  const entry = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const profile = entry.profile && typeof entry.profile === "object" ? entry.profile : entry;
  const palette = profile.palette ?? entry.palette ?? entry.tokens ?? {};
  if (!palette || typeof palette !== "object" || Array.isArray(palette)) return [];
  return Object.entries(palette)
    .filter(([, value]) => typeof value === "string" &&
      /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim()))
    .slice(0, 12)
    .map(([key, value]) => ({
      label: THEME_PREVIEW_LABELS[key] ?? String(key).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").replace(/^./, char => char.toLocaleUpperCase()).slice(0, 32),
      value: value.trim()
    }));
}


function renderDesignProfilePreview(resource, resolved) {
  if (resource?.kind !== "theme" || resolved?.kind !== "design-profile" || !resolved.profile) return null;
  const model = getLibraryDesignProfilePreviewModel(resolved);
  if (!model) return null;
  const section = makeElement("section", "nexus-library-design-preview");
  section.append(makeElement("strong", "nexus-library-design-preview-heading", "Prévia do perfil"));
  if (!model.supported) {
    section.append(makeElement("p", "nexus-library-design-preview-warning", model.message));
    return section;
  }

  const palette = Object.fromEntries(model.palette.map(color => [color.key, color.value]));
  for (const [key, value] of Object.entries(palette)) section.style.setProperty("--nexus-inspector-" + key, value);
  section.dataset.radius = model.layout.radius;
  section.dataset.density = model.layout.density;
  section.style.setProperty("--nexus-inspector-radius", model.layout.radius === "sharp" ? "0px" : model.layout.radius === "soft" ? "5px" : "11px");
  section.style.setProperty("--nexus-inspector-font", model.typography.family);
  section.style.setProperty("--nexus-inspector-font-size", model.typography.baseSize + "px");
  section.style.setProperty("--nexus-inspector-line-height", String(model.typography.lineHeight));
  section.style.setProperty("--nexus-inspector-spacing", String(model.layout.spacing));
  section.style.setProperty("--nexus-inspector-control-height", model.layout.controlHeight + "px");

  const stage = makeElement("div", "nexus-library-design-preview-stage");
  stage.setAttribute("role", "img");
  stage.setAttribute("aria-label", "Exemplo de painel NEXUS com a paleta, tipografia e geometria deste perfil.");
  const mockWindow = makeElement("div", "nexus-library-design-preview-window");
  const header = makeElement("div", "nexus-library-design-preview-window-header");
  header.append(makeElement("span", "nexus-library-design-preview-window-dot"), makeElement("strong", "", model.name), makeElement("small", "", model.presetLabel));
  const body = makeElement("div", "nexus-library-design-preview-window-body");
  const nav = makeElement("div", "nexus-library-design-preview-nav");
  nav.append(makeElement("span", "is-active", "Ficha"), makeElement("span", "", "Inventário"), makeElement("span", "", "Efeitos"));
  const content = makeElement("div", "nexus-library-design-preview-content");
  content.append(makeElement("small", "", "PERSONAGEM · EXEMPLO"));
  content.append(makeElement("strong", "nexus-library-design-preview-value", "Título de exemplo"));
  content.append(makeElement("span", "nexus-library-design-preview-subtitle", "Subtítulo da interface"));
  const description = makeElement("p", "nexus-library-design-preview-copy", "Texto normal com ");
  description.append(makeElement("strong", "", "bold"), document.createTextNode(" e "), makeElement("em", "", "italic"), document.createTextNode(" para demonstrar a hierarquia tipográfica."));
  content.append(description);
  const highlight = makeElement("span", "nexus-library-design-preview-highlight", "Destaque ativo");
  content.append(highlight);
  const progress = makeElement("div", "nexus-library-design-preview-progress");
  const progressFill = makeElement("span", "");
  progressFill.style.width = "68%";
  progress.append(progressFill);
  const secondaryProgress = makeElement("div", "nexus-library-design-preview-progress is-secondary");
  const secondaryFill = makeElement("span", "");
  secondaryFill.style.width = "42%";
  secondaryProgress.append(secondaryFill);
  content.append(progress, secondaryProgress);
  const sampleCard = makeElement("div", "nexus-library-design-preview-card");
  sampleCard.append(makeElement("small", "", "ATRIBUTO"), makeElement("strong", "", "FOR 16"));
  content.append(sampleCard);
  const controls = makeElement("div", "nexus-library-design-preview-controls");
  controls.append(makeElement("span", "", "Campo de exemplo"), makeElement("button", "", "Ação"), makeElement("button", "is-secondary", "Secundário"));
  content.append(controls);
  const scroll = makeElement("span", "nexus-library-design-preview-scroll");
  body.append(nav, content, scroll);
  mockWindow.append(header, body);
  stage.append(mockWindow);
  section.append(stage);

  const swatches = makeElement("div", "nexus-library-design-preview-palette");
  for (const color of model.palette) {
    const item = makeElement("div", "nexus-library-design-preview-color");
    const sample = makeElement("span", "");
    sample.style.backgroundColor = color.value;
    sample.setAttribute("aria-label", color.label + ": " + color.value);
    sample.title = color.label + " · " + color.value;
    item.append(sample, makeElement("small", "", color.label));
    swatches.append(item);
  }
  section.append(makeElement("strong", "nexus-library-design-preview-subheading", "Paleta semântica"), swatches);

  const settings = makeElement("dl", "nexus-library-design-preview-settings");
  const facts = [
    ["Preset", model.presetLabel], ["Tipografia", model.typography.family],
    ["Tamanho base", model.typography.baseSize + " px"], ["Densidade", model.layout.densityLabel],
    ["Cantos", model.layout.radiusLabel], ["Espaçamento", model.layout.spacing + "×"],
    ["Altura dos controles", model.layout.controlHeight + " px"],
    ["Contraste", model.accessibility.contrast === "high" ? "Alto" : "Padrão"],
    ["Movimento reduzido", model.accessibility.reducedMotion ? "Ativado" : "Desativado"]
  ];
  for (const [label, value] of facts) settings.append(makeElement("dt", "", label), makeElement("dd", "", value));
  section.append(makeElement("strong", "nexus-library-design-preview-subheading", "Configuração visual"), settings);

  const diagnostics = makeElement("div", "nexus-library-design-preview-diagnostics");
  diagnostics.append(makeElement("strong", "nexus-library-design-preview-subheading", "Contraste"));
  for (const check of model.diagnostics.checks) {
    const row = makeElement("p", check.passes ? "is-passing" : "is-warning");
    row.append(makeElement("span", "", check.label), makeElement("strong", "", check.ratio + ":1"));
    diagnostics.append(row);
  }
  diagnostics.append(makeElement("p",
    model.diagnostics.warnings.length ? "nexus-library-design-preview-warning" : "nexus-library-design-preview-success",
    model.diagnostics.warnings.length
      ? "Há combinações que não atingem o contraste recomendado."
      : "Todos os pares avaliados atingem o limite selecionado."
  ));
  section.append(diagnostics);
  return section;
}

const safeCount = value => Array.isArray(value) ? value.length : 0;

const safeDimension = value => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(number) : null;
};

const normalizeThemeColorKey = value => String(value ?? "")
  .replace(/([a-z])([A-Z])/g, "$1 $2")
  .toLocaleLowerCase("pt-BR")
  .replace(/[^a-z0-9]/g, "");

export function getLibraryThemePreviewTokens(rawColors = []) {
  const entries = Array.isArray(rawColors)
    ? rawColors
    : rawColors && typeof rawColors === "object"
      ? Object.entries(rawColors).map(([key, value]) => ({ key, value }))
      : [];
  const colors = new Map(entries
    .filter(item => item && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(item.value ?? "").trim()))
    .map(item => [normalizeThemeColorKey(item.key ?? item.label), String(item.value).trim()]));
  const pick = (keys, fallback) => {
    for (const key of keys) {
      const value = colors.get(normalizeThemeColorKey(key));
      if (value) return value;
    }
    return fallback;
  };
  return Object.freeze({
    canvas: pick(["canvas", "canvasColor", "background"], "#171f2a"),
    panel: pick(["panel", "panelColor"], "#182330"),
    surface: pick(["surface", "surfaceColor"], "#202e3e"),
    input: pick(["input", "inputColor", "field", "fieldColor"], "#111b27"),
    border: pick(["border", "borderColor"], "#3c5067"),
    text: pick(["text", "textColor"], "#e7edf5"),
    muted: pick(["muted", "mutedText", "mutedTextColor", "secondaryText"], "#9aadc2"),
    hover: pick(["hover", "hoverColor"], "#2a3d52"),
    scroll: pick(["scroll", "scrollColor"], "#111923"),
    windowHeader: pick(["windowHeader", "windowHeaderColor"], "#223246"),
    windowContent: pick(["windowContent", "windowContentColor"], "#192431"),
    menu: pick(["menu", "menuColor"], "#202f40"),
    placeholder: pick(["placeholder", "placeholderColor"], "#91a6bd"),
    resourceButton: pick(["resourceButton", "resourceButtonColor"], "#315b7d"),
    card: pick(["card", "cardColor"], "#273443"),
    accent: pick(["accent", "accentColor"], "#52647b"),
    highlight: pick(["highlight", "highlightColor", "selected"], "#78b7e8"),
    button: pick(["button", "buttonColor"], "#315b7d")
  });
}

const LIBRARY_RESOURCE_PREVIEW_TYPES = new Set([
  "resourcemeter", "assetmeter", "resourcebar", "pv", "pm", "pe",
  "pvbar", "pmbar", "pebar", "pvring", "pmring", "pering", "sheetresource"
]);
const normalizePreviewRange = (currentValue, maxValue) => {
  const rawMax = Number(maxValue);
  const max = Number.isFinite(rawMax) && rawMax > 0 ? rawMax : 40;
  const rawCurrent = Number(currentValue);
  const current = Number.isFinite(rawCurrent) ? rawCurrent : max * 0.8;
  return Object.freeze({
    current, max,
    percent: Math.max(0, Math.min(100, current / max * 100)),
    configured: Number.isFinite(rawCurrent) && Number.isFinite(rawMax) && rawMax > 0
  });
};

export function getLibraryResourceBarCardPreviewModel(resource = {}, resolved = {}) {
  const type = String(resource.type ?? resolved.type ?? "").toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
  const component = resource.kind === "component" || resource.reference?.collection === "components";
  if (!component || !LIBRARY_RESOURCE_PREVIEW_TYPES.has(type)) return null;
  const settings = resolved.settings && typeof resolved.settings === "object" ? resolved.settings
    : resolved.template && typeof resolved.template === "object" ? resolved.template
      : resolved;
  const range = normalizePreviewRange(
    settings.previewCurrent ?? settings.current ?? resource.previewCurrent,
    settings.previewMax ?? settings.max ?? resource.previewMax
  );
  return Object.freeze({
    type,
    label: String(settings.customLabel ?? (type === "sheetresource" ? (String(settings.sheetContent1 ?? "").trim() || "PV") : type === "resourcemeter" ? (String(settings.resourceLabel ?? "").trim() || "Medidor") : settings.label || resource.name || resource.label || "Recurso")).slice(0, 48),
    ...range
  });
}

function createLibraryResourceBarCardPreview(resource) {
  const model = getLibraryResourceBarCardPreviewModel(resource);
  if (!model) return null;
  const preview = makeElement("div", "nexus-library-resource-meter-card-preview");
  preview.append(makeElement("small", "", model.label));
  const track = makeElement("span", "nexus-library-component-preview-track");
  const fill = makeElement("i", "");
  fill.style.width = model.percent + "%";
  track.append(fill);
  preview.append(track, makeElement("strong", "", model.configured ? model.current + " / " + model.max : "Prévia"));
  return preview;
}

function createLibraryThemeSample({ palette = [], typography = {}, layout = {}, components = {}, compact = false } = {}) {
  const tokens = getLibraryThemePreviewTokens(palette);
  const root = makeElement("div", "nexus-library-theme-window-preview");
  root.dataset.previewSize = compact ? "compact" : "full";
  root.setAttribute("aria-hidden", "true");
  for (const [key, value] of Object.entries(tokens)) root.style.setProperty("--nexus-library-theme-" + key, value);
  const family = safeFontFamily(typography.family) || "system-ui, sans-serif";
  root.style.setProperty("--nexus-library-theme-font", family);
  root.style.setProperty("--nexus-library-theme-radius", layout.radius === "sharp" ? "0px" : layout.radius === "soft" ? "5px" : "10px");
  for (const [key, style] of Object.entries(components ?? {})) {
    if (!["buttons", "panels", "containers", "highlights", "fields"].includes(key) || !style) continue;
    const prefix = "--nexus-library-theme-component-" + key + "-";
    for (const [property, token] of [["background", "background"], ["text", "text"], ["border", "border"], ["borderStyle", "border-style"], ["borderWidth", "border-width"], ["radius", "radius"]]) {
      const value = style[property];
      if (value !== undefined && value !== null && value !== "") root.style.setProperty(prefix + token, String(value));
    }
  }
  const window = makeElement("div", "nexus-library-theme-window");
  const topbar = makeElement("div", "nexus-library-theme-window-topbar");
  const traffic = makeElement("span", "nexus-library-theme-window-traffic");
  for (let index = 0; index < 3; index += 1) traffic.append(makeElement("i", ""));
  topbar.append(traffic, makeElement("span", "nexus-library-theme-window-titlebar"));
  const body = makeElement("div", "nexus-library-theme-window-body");
  const sidebar = makeElement("div", "nexus-library-theme-window-sidebar");
  for (let index = 0; index < 4; index += 1) {
    const item = makeElement("span", index === 0 ? "is-active" : "");
    item.append(makeElement("i", ""), makeElement("b", ""));
    sidebar.append(item);
  }
  const content = makeElement("div", "nexus-library-theme-window-content");
  const header = makeElement("div", "nexus-library-theme-window-heading");
  header.append(makeElement("i", ""), makeElement("span", ""));
  const highlight = makeElement("div", "nexus-library-theme-window-highlight");
  highlight.append(makeElement("i", ""), makeElement("span", ""));
  const meters = makeElement("div", "nexus-library-theme-window-meters");
  for (const width of ["72%", "46%"]) {
    const meter = makeElement("span", "");
    const fill = makeElement("i", "");
    fill.style.width = width;
    meter.append(fill);
    meters.append(meter);
  }
  const cards = makeElement("div", "nexus-library-theme-window-cards");
  for (let index = 0; index < 3; index += 1) {
    const card = makeElement("span", index === 0 ? "is-active" : "");
    card.append(makeElement("i", ""), makeElement("b", ""));
    cards.append(card);
  }
  const controls = makeElement("div", "nexus-library-theme-window-controls");
  controls.append(makeElement("i", ""), makeElement("i", "is-secondary"));
  content.append(header, highlight, meters, cards, controls);
  body.append(sidebar, content);
  window.append(topbar, body);
  root.append(window);
  return root;
}

const countLabel = (count, singular, plural = singular + "s") => String(count) + " " + (count === 1 ? singular : plural);

export function getLibraryResourcePreviewModel(resource = {}, resolved = {}) {
  const reference = resource?.reference ?? {};
  const collection = String(reference.collection ?? "");
  const data = resolved && typeof resolved === "object" && !Array.isArray(resolved) ? resolved : {};
  if (resource.kind === "theme" || collection === "themes") return null;
  if (resource.kind === "media" || collection === "media") return getLibraryMediaPreviewModel(resource, data);
  if (collection === "compositions") {
    const entries = Array.isArray(data.entries) ? data.entries : [];
    const nested = entries.filter(entry => entry?.kind === "composition").length;
    const copies = entries.filter(entry => entry?.mode === "copy").length;
    const references = entries.filter(entry => entry?.mode === "reference").length;
    return {
      kind: "composition",
      title: "Composição de conteúdo",
      summary: `${countLabel(entries.length, "recurso")} · ${countLabel(nested, "subcomposição")}`,
      members: [],
      details: [
        ["Recursos", String(entries.length)],
        ["Cópias", String(copies)],
        ["Referências", String(references)],
        ["Subcomposições", String(nested)]
      ]
    };
  }
  if (collection === "groups") {
    const rawMembers = Array.isArray(data.components) ? data.components : Array.isArray(data.members) ? data.members : [];
    const members = rawMembers.slice(0, 64).map(item => {
      const source = item && typeof item === "object" ? item : {};
      const color = value => typeof value === "string" && /^#[0-9a-f]{3,8}$/i.test(value) ? value : "";
      return {
        type: String(source.type ?? "component").slice(0, 64),
        label: String(source.customLabel ?? source.text ?? source.sheetContent1 ?? source.resourceLabel ?? source.label ?? "Componente").trim().slice(0, 12),
        value: String(source.text ?? source.sheetCode ?? "").trim().slice(0, 14),
        x: safeDimension(source.x) ?? 0,
        y: safeDimension(source.y) ?? 0,
        w: safeDimension(source.w) ?? 100,
        h: safeDimension(source.h) ?? 60,
        current: Number.isFinite(Number(source.previewCurrent)) ? Number(source.previewCurrent) : 32,
        max: Number.isFinite(Number(source.previewMax)) && Number(source.previewMax) > 0 ? Number(source.previewMax) : 40,
        color: color(source.sheetColor),
        borderColor: color(source.borderColor)
      };
    });
    const components = safeCount(data.components ?? data.members);
    const groups = safeCount(data.groups);
    return {
      kind: "composition",
      title: "Composição",
      summary: `${countLabel(components, "componente")} · ${countLabel(groups, "subgrupo")}`,
      members,
      details: [
        ["Componentes", String(components)],
        ["Subgrupos", String(groups)],
        ["Organização", data.groupSettings?.layoutMode ?? data.layoutMode ?? "Preservada na composição"]
      ]
    };
  }
  if (resource.kind === "layout" || collection === "layouts" || collection === "templates") {
    const layout = data.layout && typeof data.layout === "object" ? data.layout : data;
    const components = safeCount(layout.components);
    const groups = safeCount(layout.groups);
    const width = safeDimension(layout.width);
    const height = safeDimension(layout.height);
    return {
      kind: collection === "templates" ? "template" : "layout",
      title: collection === "templates" ? "Modelo de ficha" : "Layout de ficha",
      summary: `${countLabel(components, "componente")} · ${countLabel(groups, "grupo")}${width && height ? ` · ${width} × ${height} px` : ""}`,
      details: [
        ["Componentes", String(components)],
        ["Grupos", String(groups)],
        ...(width && height ? [["Dimensões", `${width} × ${height} px`]] : [])
      ]
    };
  }
  if (resource.kind === "component" || resource.kind === "asset" || collection === "components" || reference.builtin === "asset") {
    const settings = data.settings && typeof data.settings === "object" ? data.settings
      : data.template && typeof data.template === "object" ? data.template : data;
    const width = safeDimension(settings.w ?? data.w);
    const height = safeDimension(settings.h ?? data.h);
    const type = String(data.type ?? resource.type ?? "componente").slice(0, 64);
    const source = safeMediaSource(settings.src ?? settings.path ?? settings.url ?? settings.image ?? data.src ?? data.path);
    const sourcePreview = source
      ? getLibraryResourcePreviewModel({ kind: "media", reference: { collection: "media" } }, { path: source })
      : null;
    const previewLabel = String(
      type === "sheet-resource" ? (String(settings.sheetContent1 ?? data.sheetContent1 ?? "").trim() || "PV")
        : type.replace(/[^a-z0-9]/gi, "").toLowerCase() === "resourcemeter"
          ? settings.customLabel ?? (String(settings.resourceLabel ?? data.resourceLabel ?? "").trim() || settings.label || resource.name || "Medidor")
          : settings.customLabel ?? data.customLabel ?? settings.label ?? settings.title ?? data.label ?? resource.name ?? type
    ).slice(0, 80);
    const safePreviewColor = value => typeof value === "string" && /^#[0-9a-f]{3,8}$/i.test(value) ? value : "";
    const sheetResource = type === "sheet-resource";
    const resourceCode = String(settings.sheetCode ?? data.sheetCode ?? settings.sheetContent1 ?? data.sheetContent1 ?? "PV").toUpperCase();
    const defaultResourceColor = ({ PV: "#d94b4b", PM: "#3979d8", PE: "#39a86b" })[resourceCode] ?? "#d94b4b";
    const defaultResourceIcon = ({ PV: "❤️", PM: "💧", PE: "⚡" })[resourceCode] ?? "✦";
    const sheetResourceIcon = sheetResource ? (String(settings.sheetContent2 ?? data.sheetContent2 ?? settings.sheetIcon ?? data.sheetIcon ?? "").trim() || defaultResourceIcon).slice(0, 32) : "";
    const resourceColor = sheetResource ? (safePreviewColor(settings.sheetColor ?? data.sheetColor) || defaultResourceColor) : "";
    const resourceTrackColor = sheetResource ? (safePreviewColor(settings.sheetTrackColor ?? data.sheetTrackColor) || "#080d14") : "";
    const resourceOrientation = sheetResource && settings.sheetOrientation === "vertical" ? "vertical" : "horizontal";
    const previewValue = String(
      settings.previewValue ?? settings.value ?? settings.text ?? data.previewValue ?? data.text ?? ""
    ).slice(0, 80);
    const range = normalizePreviewRange(
      settings.previewCurrent ?? settings.current,
      settings.previewMax ?? settings.max
    );
    const preview = {
      type, label: previewLabel, value: previewValue,
      hasValue: previewValue.trim().length > 0,
      showLabel: settings.showLabel !== false && data.showLabel !== false && !!previewLabel,
      current: range.current,
      max: range.max,
      percent: range.percent,
      hasConfiguredRange: range.configured,
      source: sourcePreview?.mediaType === "image" ? sourcePreview.source : "",
      sheetResource,
      sheetResourceIcon,
      resourceColor,
      resourceTrackColor,
      resourceOrientation,
      labelPosition: ["top-left", "top-center", "side-left"].includes(settings.labelPosition) ? settings.labelPosition : "top-left"
    };
    return {
      kind: "component",
      title: "Prévia do componente",
      summary: `${type}${width && height ? ` · ${width} × ${height} px` : ""}`,
      type,
      preview,
      details: [
        ["Tipo", type],
        ["Configurações", String(Object.keys(settings).length)],
        ...(width && height ? [["Dimensões iniciais", `${width} × ${height} px`]] : [])
      ]
    };
  }
  if (reference.builtin === "font") {
    const family = resolveLibraryFontFamily(resource, data) || "system-ui, sans-serif";
    return {
      kind: "font",
      title: "Prévia tipográfica",
      summary: family,
      family,
      sample: "Lorem ipsum dolor sit amet",
      details: [["Família", family], ["Uso", String(data.category ?? "Tipografia")]]
    };
  }
  if (resource.kind === "style" || collection === "styles") {
    const tokens = data.tokens ?? data.palette ?? data.styles ?? {};
    const colors = Object.entries(tokens && typeof tokens === "object" && !Array.isArray(tokens) ? tokens : {})
      .filter(([key, value]) => /color|background|border|accent|surface/i.test(key) && typeof value === "string" && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value))
      .slice(0, 12)
      .map(([label, value]) => ({ label: label.slice(0, 40), value }));
    return { kind: "style", title: "Prévia de estilo", summary: countLabel(colors.length, "cor reconhecida", "cores reconhecidas"), colors };
  }
  if (resource.kind === "logic") {
    const payload = data.payload ?? data.flow ?? data;
    const details = [];
    if (resource.type === "property") {
      details.push(["Caminho", String(payload.path ?? payload.key ?? "Não definido").slice(0, 120)]);
      details.push(["Tipo", String(payload.valueType ?? payload.type ?? "Não definido").slice(0, 64)]);
    } else if (resource.type === "rule") {
      details.push(["Expressão", String(payload.expression ?? "Não definida").slice(0, 180)]);
    } else if (["behavior", "flow"].includes(resource.type)) {
      details.push(["Gatilhos", String(safeCount(payload.triggers))]);
      details.push(["Condições", String(safeCount(payload.conditions))]);
      details.push(["Ações", String(safeCount(payload.actions ?? payload.nodes))]);
    } else if (resource.type === "function") {
      details.push(["Operação", String(payload.operation ?? payload.signature ?? "Não definida").slice(0, 120)]);
      if (payload.returnType) details.push(["Retorno", String(payload.returnType).slice(0, 64)]);
    }
    return {
      kind: "logic",
      title: "Definição de lógica",
      summary: `${resource.type || "Ativo lógico"} · ${data.enabled === false ? "Desativado" : "Definição inerte"}`,
      details
    };
  }
  return null;
}

function safeFontFamily(value) {
  const family = String(value ?? "").trim();
  return family && family.length <= 180 && /^[\w\s'",.-]+$/.test(family) ? family : "";
}

function resolveLibraryFontFamily(resource = {}, resolved = {}) {
  const data = resolved && typeof resolved === "object" && !Array.isArray(resolved) ? resolved : {};
  return [
    data.family,
    data.typography?.family,
    data.fontFamily,
    resource?.fontFamily,
    resource?.metadata?.fontFamily
  ].map(safeFontFamily).find(Boolean) ?? "";
}

const GENERIC_FONT_FAMILIES = new Set([
  "serif", "sans-serif", "monospace", "system-ui", "ui-serif",
  "ui-sans-serif", "ui-monospace", "ui-rounded", "cursive",
  "fantasy", "math", "fangsong"
]);

function normalizeFontFamilyName(value) {
  return String(value ?? "").split(",", 1)[0].trim().replace(/^["']|["']$/g, "").toLocaleLowerCase();
}

function updateLibraryFontStatus(specimen, status, message, fallbackState = "possible") {
  specimen.dataset.fontLoadState = status;
  specimen.dataset.fontFallbackState = fallbackState;
  const statusElement = specimen.querySelector(".nexus-library-font-specimen-status");
  if (statusElement) statusElement.textContent = message;
}

function createLibraryFontSpecimen(family, compact = false) {
  const specimen = makeElement("div", "nexus-library-font-specimen");
  specimen.style.setProperty("font-family", family, "important");
  specimen.style.setProperty("--nexus-library-preview-font", family);
  specimen.setAttribute("aria-hidden", "true");
  const status = makeElement("small", "nexus-library-font-specimen-status", "Verificando carregamento…");
  status.hidden = compact;
  specimen.append(
    makeElement("strong", "nexus-library-font-specimen-aa", "Aa"),
    makeElement("span", "nexus-library-font-specimen-alphabet", "Aa Bb Cc Dd Ee Ff"),
    makeElement("small", "nexus-library-font-specimen-glyphs", "0123456789 · !?&%"),
    status
  );
  if (compact) specimen.dataset.compact = "true";

  const primaryFamily = normalizeFontFamilyName(family);
  specimen.dataset.fontDeclaredFamily = family;
  // CSSOM exposes the requested stack, not the concrete font selected per glyph.
  specimen.dataset.fontUsedFamily = "not-exposed";
  specimen.dataset.fontFallbackState = "possible";

  const definitions = globalThis.CONFIG?.fontDefinitions;
  let worldDefinitions = null;
  try { worldDefinitions = globalThis.game?.settings?.get?.("core", "fonts") ?? null; } catch {}
  const definitionKeys = [
    ...(definitions && typeof definitions === "object" ? Object.keys(definitions) : []),
    ...(worldDefinitions && typeof worldDefinitions === "object" ? Object.keys(worldDefinitions) : [])
  ];
  const hasRegistrationSource = Boolean(definitions || worldDefinitions);
  const registered = hasRegistrationSource
    ? definitionKeys.some(name => String(name).toLocaleLowerCase() === primaryFamily)
    : null;
  specimen.dataset.fontRegistered = registered === null ? "unknown" : String(registered);

  const fontConfig = globalThis.foundry?.applications?.settings?.menus?.FontConfig;
  let foundryFonts = [];
  try {
    const available = typeof fontConfig?.getAvailableFonts === "function"
      ? fontConfig.getAvailableFonts()
      : [];
    if (Array.isArray(available)) foundryFonts = available.map(normalizeFontFamilyName);
  } catch {}
  const foundryLoaded = foundryFonts.includes(primaryFamily);
  specimen.dataset.fontFoundryLoaded = String(foundryLoaded);

  if (GENERIC_FONT_FAMILIES.has(primaryFamily)) {
    specimen.dataset.fontAvailability = "generic";
    updateLibraryFontStatus(
      specimen, "generic",
      "Família genérica do navegador; a seleção efetiva por glifo não é exposta.",
      "per-glyph-unknown"
    );
    return specimen;
  }
  if (foundryLoaded) {
    specimen.dataset.fontAvailability = "foundry-loaded";
    updateLibraryFontStatus(
      specimen, "loaded-foundry",
      "Família carregada pelo Foundry; a seleção efetiva por glifo não é exposta.",
      "per-glyph-unknown"
    );
    return specimen;
  }

  const fontSet = document.fonts;
  if (!fontSet || typeof fontSet.load !== "function") {
    specimen.dataset.fontAvailability = "unknown";
    updateLibraryFontStatus(specimen, "unverified",
      "Carregamento não verificável neste navegador; fallback possível.");
    return specimen;
  }

  const escapedFamily = primaryFamily.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  let loading;
  try {
    loading = fontSet.load('72px "' + escapedFamily + '"', "Aa 0123456789");
  } catch {
    specimen.dataset.fontAvailability = "unknown";
    updateLibraryFontStatus(specimen, "error",
      "Falha ao verificar a fonte; fallback possível.");
    return specimen;
  }
  if (!loading || typeof loading.then !== "function") {
    specimen.dataset.fontAvailability = "unknown";
    updateLibraryFontStatus(specimen, "unverified",
      "Carregamento não confirmado; fallback possível.");
    return specimen;
  }

  specimen.dataset.fontAvailability = "pending";
  specimen.dataset.fontLoadState = "loading";
  loading.then(faces => {
    const matchingFaceLoaded = Array.isArray(faces) && faces.some(face =>
      normalizeFontFamilyName(face?.family) === primaryFamily && face?.status === "loaded"
    );
    if (matchingFaceLoaded) {
      specimen.dataset.fontAvailability = "css-face-loaded";
      updateLibraryFontStatus(
        specimen, "loaded-css",
        "Face CSS carregada; a seleção efetiva por glifo não é exposta.",
        "per-glyph-unknown"
      );
    } else {
      specimen.dataset.fontAvailability = "unknown";
      updateLibraryFontStatus(
        specimen, "not-confirmed",
        "Fonte específica não confirmada; fallback possível."
      );
    }
  }).catch(() => {
    specimen.dataset.fontAvailability = "unknown";
    updateLibraryFontStatus(specimen, "error",
      "Falha ao carregar/verificar a fonte; fallback possível.");
  });
  return specimen;
}

function bindLibraryRasterFallback(image, preview, resource) {
  image.addEventListener("error", () => {
    if (image.parentElement !== preview) return;
    const fallback = makeElement("i", getLibraryResourceIcon(resource));
    fallback.setAttribute("aria-hidden", "true");
    preview.replaceChildren(fallback);
  }, { once: true });
}

function createLibraryTypedCardPreview(resource) {
  const preview = makeElement("span", "nexus-library-typed-card-preview");
  preview.dataset.resourceKind = String(resource?.kind ?? "resource");
  const icon = makeElement("i", getLibraryResourceIcon(resource));
  icon.setAttribute("aria-hidden", "true");
  const label = String(resource?.type ?? resource?.kind ?? "Recurso")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .slice(0, 20);
  preview.append(icon, makeElement("small", "", label));
  return preview;
}

function renderLibraryFontPreview(resource, resolved) {
  if (resource?.reference?.builtin !== "font") return null;
  const model = getLibraryResourcePreviewModel(resource, resolved);
  const family = resolveLibraryFontFamily(resource, resolved) || model?.family || "system-ui, sans-serif";
  const section = makeElement("section", "nexus-library-font-preview");
  section.dataset.previewKind = "font";
  section.style.setProperty("--nexus-library-preview-font", family);
  section.style.setProperty("font-family", family, "important");
  section.append(createLibraryFontSpecimen(family));
  return section;
}

function renderGenericLibraryPreview(resource) {
  if (!resource || resource.reference?.builtin === "font" || resource.kind === "theme") return null;
  const section = makeElement("section", "nexus-library-generic-resource-preview");
  section.dataset.previewKind = String(resource.kind ?? "resource");
  const visual = makeElement("div", "nexus-library-generic-resource-preview-visual");
  const icon = makeElement("i", getLibraryResourceIcon(resource));
  icon.setAttribute("aria-hidden", "true");
  const thumbnail = safeMediaSource(resource.thumbnail);
  if (thumbnail) {
    const image = document.createElement("img");
    image.className = "nexus-library-resource-preview-thumbnail";
    image.src = thumbnail;
    image.alt = resource.name ? "Miniatura de " + resource.name : "Miniatura do recurso";
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener("error", () => {
      image.remove();
      if (!visual.contains(icon)) visual.append(icon);
      visual.dataset.thumbnailState = "fallback";
    }, { once: true });
    visual.append(image);
    visual.dataset.thumbnailState = "loaded";
  } else {
    visual.append(icon);
  }
  if (resource.kind === "document" && ["cards", "card"].includes(String(resource.type).toLowerCase())) {
    visual.classList.add("is-card-deck");
    visual.append(makeElement("span", "nexus-library-generic-resource-preview-card"));
    visual.append(makeElement("span", "nexus-library-generic-resource-preview-card"));
  }
  const title = makeElement("strong", "nexus-library-generic-resource-preview-name", resource.name || "Recurso");
  const subtitle = makeElement("small", "nexus-library-generic-resource-preview-type",
    [resource.kind, resource.documentType ?? resource.type].filter(Boolean).join(" · "));
  section.append(visual, title, subtitle);
  return section;
}

function renderLibraryResourcePreview(resource, resolved) {
  const model = getLibraryResourcePreviewModel(resource, resolved);
  if (!model || model.kind === "font") return null;
  const section = makeElement("section", "nexus-library-resource-preview");
  section.dataset.previewKind = model.kind;

  if (model.kind === "composition" && Array.isArray(model.members) && model.members.length) {
    const members = model.members;
    const bounds = {
      left: Math.min(...members.map(item => item.x)),
      top: Math.min(...members.map(item => item.y)),
      right: Math.max(...members.map(item => item.x + Math.max(20, item.w))),
      bottom: Math.max(...members.map(item => item.y + Math.max(20, item.h)))
    };
    const scale = Math.min(82 / Math.max(1, bounds.right - bounds.left), 82 / Math.max(1, bounds.bottom - bounds.top));
    const gridMode = members.length > 8 || scale < 0.12;
    const visible = gridMode ? members.slice(0, 8) : members;
    const stage = makeElement("div", "nexus-library-saved-group-preview");
    stage.setAttribute("aria-hidden", "true");
    stage.classList.toggle("is-grid", gridMode);
    for (const member of visible) {
      const type = member.type.toLowerCase();
      const resource = ["pv", "pm", "pe", "pv-bar", "pm-bar", "pe-bar", "pv-ring", "sheet-resource", "resource-meter", "asset-meter"].includes(type);
      const card = makeElement("span", "nexus-library-saved-group-card");
      card.dataset.previewType = member.type;
      card.classList.toggle("is-resource", resource);
      card.append(makeElement("strong", "", member.label || "Componente"));
      if (resource) {
        const track = makeElement("span", "nexus-library-saved-group-track");
        const fill = makeElement("i", "");
        fill.style.width = Math.max(0, Math.min(100, member.current / member.max * 100)) + "%";
        fill.style.background = member.color || "var(--nexus-highlight-color, #78b7e8)";
        track.append(fill);
        card.append(track);
      } else if (member.value) {
        card.append(makeElement("small", "", member.value));
      }
      card.style.borderColor = member.borderColor || member.color || "var(--nexus-panel-border, #3c5067)";
      if (gridMode) stage.append(card);
      else {
        card.style.left = (9 + (member.x - bounds.left) * scale) + "px";
        card.style.top = (9 + (member.y - bounds.top) * scale) + "px";
        card.style.width = Math.max(10, member.w * scale) + "px";
        card.style.height = Math.max(10, member.h * scale) + "px";
        card.style.background = "var(--nexus-panel-surface, #202e3e)";
        stage.append(card);
      }
    }
    if (members.length > visible.length) {
      stage.append(makeElement("span", "nexus-library-saved-group-overflow", "+" + (members.length - visible.length)));
    }
    section.append(stage);
  }
  if (model.kind === "component" && model.preview) {
    const preview = model.preview;
    const type = String(preview.type ?? "").toLowerCase();
    const stage = makeElement("div", "nexus-library-component-preview");
    const surface = makeElement("div", "nexus-library-component-preview-surface");
    surface.dataset.componentType = type;
    surface.dataset.labelPosition = preview.labelPosition ?? "top-left";
    if (type === "custom-card") {
      if (preview.showLabel) surface.append(makeElement("div", "nexus-library-component-preview-heading", preview.label));
      surface.append(makeElement(
        "div",
        "nexus-library-custom-card-preview-value" + (preview.hasValue ? "" : " is-placeholder"),
        preview.hasValue ? preview.value : "Conteúdo do card"
      ));
    } else if (LIBRARY_RESOURCE_PREVIEW_TYPES.has(type.replace(/[^a-z0-9]/g, ""))) {
      const heading = makeElement("div", "nexus-library-component-preview-heading");
      const rangeLabel = preview.hasConfiguredRange ? String(preview.current) + " / " + String(preview.max) : "Prévia";
      if (preview.sheetResource) {
        const identity = makeElement("span", "nexus-library-component-preview-resource-identity");
        identity.append(makeElement("span", "nexus-library-component-preview-resource-icon", preview.sheetResourceIcon),
          makeElement("strong", "", preview.label));
        heading.append(identity, makeElement("small", "", rangeLabel));
        if (preview.resourceColor) surface.style.setProperty("--nexus-resource-color", preview.resourceColor);
        if (preview.resourceTrackColor) surface.style.setProperty("--nexus-resource-track-color", preview.resourceTrackColor);
        surface.dataset.orientation = preview.resourceOrientation;
      } else {
        heading.append(makeElement("strong", "", preview.label), makeElement("small", "", rangeLabel));
      }
      const normalizedType = type.replace(/[^a-z0-9]/g, "");
      if (["pvring", "pmring", "pering"].includes(normalizedType)) {
        const ring = makeElement("span", "nexus-library-component-preview-ring");
        ring.style.setProperty("--nexus-preview-percent", String(preview.percent));
        ring.append(makeElement("strong", "", Math.round(preview.percent) + "%"));
        ring.setAttribute("aria-label", "Prévia de preenchimento: " + Math.round(preview.percent) + "%");
        surface.append(heading, ring);
      } else {
        const vertical = preview.sheetResource && preview.resourceOrientation === "vertical";
        const track = makeElement("span", "nexus-library-component-preview-track" + (vertical ? " is-vertical" : ""));
        const fill = makeElement("i", "");
        if (vertical) {
          fill.style.height = preview.percent + "%";
          fill.style.width = "100%";
        } else fill.style.width = preview.percent + "%";
        track.append(fill);
        surface.append(heading, track);
      }
    } else if (["asset-image", "token"].includes(type)) {
      if (preview.source) {
        const image = document.createElement("img");
        image.src = preview.source;
        image.alt = preview.label;
        image.loading = "lazy";
        image.decoding = "async";
        surface.append(image);
      } else {
        surface.append(makeElement("i", "fa-solid fa-image"), makeElement("small", "", preview.label));
      }
    } else if (["asset-table", "table"].includes(type)) {
      const table = makeElement("div", "nexus-library-component-preview-table");
      for (let index = 0; index < 9; index += 1) table.append(makeElement("span", index < 3 ? "is-heading" : ""));
      surface.append(makeElement("strong", "", preview.label), table);
    } else if (["asset-notes", "notes", "sheet-skill-group"].includes(type)) {
      surface.append(makeElement("strong", "", preview.label));
      for (let index = 0; index < 3; index += 1) surface.append(makeElement("span", "nexus-library-component-preview-line"));
    } else if (["asset-field", "text-field", "sheet-name", "sheet-lineage", "sheet-legacy", "sheet-physiognomy"].includes(type)) {
      surface.append(makeElement("small", "", preview.label), makeElement("span", "nexus-library-component-preview-input", preview.value || "Conteúdo de exemplo"));
    } else if (["asset-value", "sheet-level", "sheet-derived", "sheet-attribute"].includes(type)) {
      surface.append(makeElement("small", "", preview.label), makeElement("strong", "nexus-library-component-preview-value", preview.value || "16"));
    } else if (type === "sheet-section") {
      surface.append(makeElement("strong", "nexus-library-component-preview-section", preview.label));
    } else if (type === "sheet-skill" || type === "sheet-proficiency") {
      surface.append(makeElement("strong", "", preview.label));
      if (preview.value) surface.append(makeElement("span", "nexus-library-component-preview-input", preview.value));
    } else if (["sheet-action-attack", "sheet-action-general", "sheet-action-reaction"].includes(type)) {
      surface.append(makeElement("strong", "", preview.label));
      if (preview.value) surface.append(makeElement("span", "nexus-library-component-preview-input", preview.value));
    } else if (type === "asset-link") {
      surface.append(makeElement("strong", "", preview.label), makeElement("span", "nexus-library-component-preview-link", "Abrir recurso"));
    } else {
      surface.append(makeElement("strong", "", preview.label), makeElement("small", "", type || "Componente"));
      if (preview.value) surface.append(makeElement("span", "nexus-library-component-preview-input", preview.value));
    }
    stage.append(surface);
    section.append(stage);
  }
  if (model.source && model.mediaType !== "unsupported") {
    let media;
    if (model.mediaType === "image") {
      media = document.createElement("img");
      media.alt = resource.name || "Prévia de mídia";
      media.loading = "lazy";
      media.decoding = "async";
    } else if (model.mediaType === "audio") {
      media = document.createElement("audio");
      media.controls = true;
      media.preload = "none";
    } else {
      media = document.createElement("video");
      media.controls = true;
      media.preload = "none";
      media.playsInline = true;
    }
    media.src = model.source;
    section.append(media);
  }
  if (model.colors?.length) {
    const colors = makeElement("div", "nexus-library-resource-preview-colors");
    for (const color of model.colors) {
      const swatch = makeElement("span", "nexus-library-resource-preview-swatch");
      swatch.style.backgroundColor = color.value;
      swatch.title = `${color.label}: ${color.value}`;
      swatch.setAttribute("aria-label", `${color.label}: ${color.value}`);
      colors.append(swatch);
    }
    section.append(colors);
  }
  return section;
}

export function createLibraryCatalogExplorer({
  registry,
  container,
  detail,
  getPreferences,
  savePreferences,
  canApplyResource = () => false,
  onApplyResource = null,
  applyLabel = "Aplicar ao contexto",
  getUpdateInfo = null,
  onUpdateInstances = null,
  canUpdateDefinition = () => false,
  onUpdateDefinition = null,
  renderSpecializedEditor = null,
  onOpenFolder = null,
  onSelectionChange = null,
} = {}) {
  if (!registry || typeof registry.list !== "function" || typeof registry.resolve !== "function") {
    throw new TypeError("O Explorer precisa de um registro válido da Biblioteca.");
  }
  if (!container || !detail || typeof getPreferences !== "function" || typeof savePreferences !== "function") {
    throw new TypeError("O Explorer precisa dos elementos e callbacks de preferências.");
  }

  const eventScope = createLibraryEventScope();
  let disposed = false;
  let cursor = {};
  let hasMore = false;
  let renderRequestVersion = 0;
  let detailRequestVersion = 0;
  let currentResources = [];
  const selection = createExplorerSelectionModel();
  const notifySelectionChanged = () => onSelectionChange?.(selection.getKeys());
  let currentQuery = "";
  let currentSmartView = "all";
  let currentFolder = "";
  let selectedFolderId = "";
  let currentCollectionId = "";
  let currentOrigin = "all";
  let currentKind = "all";
  let currentType = "all";
  let currentCompendiumIds = [];
  let currentViewMode = "grid";
  let currentCardSize = "medium";
  let currentSortMode = "name-asc";
  let smartOffset = 0;
  let smartTotal = null;

  const renderEmpty = message => {
    container.replaceChildren(makeElement("p", "nexus-library-empty", message));
  };

  const renderFolderCard = (folder, preferences) => {
    const children = preferences.folders.filter(item => item.parentId === folder.id).length;
    const card = makeElement("article", "nexus-library-generic-card nexus-library-folder-card");
    card.dataset.libraryFolderEntry = folder.id;
    const button = makeElement("button", "nexus-library-folder-entry nexus-library-generic-item");
    button.type = "button";
    button.dataset.libraryOpenFolder = folder.id;
    button.dataset.libraryFolderSelect = folder.id;
    button.setAttribute("aria-label", "Selecionar pasta " + folder.name);
    button.title = "Clique para selecionar; duplo clique para abrir";
    button.setAttribute("aria-pressed", "false");
    const preview = makeElement("span", "nexus-library-generic-preview nexus-library-folder-preview");
    preview.append(makeElement("i", LIBRARY_FOLDER_ICON_CLASSES[folder.appearance?.icon] ?? LIBRARY_FOLDER_ICON_CLASSES.folder, ""));
    if (folder.appearance?.color) preview.style.setProperty("--nexus-library-folder-color", folder.appearance.color);
    const name = makeElement("strong", "nexus-library-card-name", folder.name);
    if (currentViewMode === "list") {
      const nameCell = makeElement("span", "nexus-library-list-name-cell");
      nameCell.append(preview, name);
      button.append(
        nameCell,
        makeElement("span", "nexus-library-list-category", ""),
        makeElement("span", "nexus-library-list-type", "")
      );
    } else {
      button.append(preview, name);
    }
    card.append(button);
    return card;
  };

  const renderResourceCard = (resource, preferences) => {
    const key = resourceKey(resource);
    const shortcut = currentSmartView === "all" && !currentQuery
      ? preferences.shortcuts.find(item => item.resourceKey === key && item.folderId === currentFolder)
      : null;
    const displayName = shortcut?.name || resource.name;
    const card = makeElement("article", "nexus-library-generic-card");
    card.dataset.libraryResourceKey = key;
    if (shortcut) {
      card.dataset.libraryShortcutId = shortcut.id;
      card.classList.add("is-library-shortcut");
      card.setAttribute("aria-label", "Atalho da Biblioteca: " + displayName);
      card.title = "Atalho para " + resource.name;
    }
    card.dataset.libraryReference = JSON.stringify(resource.reference ?? {});
    const select = makeElement("button", "nexus-library-generic-item");
    select.type = "button";
    select.dataset.libraryResource = resource.id;
    select.dataset.libraryProvider = resource.providerId;
    select.setAttribute("aria-label", `${displayName}, ${resource.type}`);
    select.classList.toggle("is-selected", selection.has(key));
    select.setAttribute("aria-pressed", String(selection.has(key)));

    const preview = makeElement("span", "nexus-library-generic-preview");
    const thumbnail = safeMediaSource(text(resource.thumbnail).trim());
    const builtin = resource.reference?.builtin;
    const previewRenderer = getLibraryPreviewRenderer(resource);
    const previewDimension = currentViewMode === "list" ? 32 : ({ small: 32, medium: 64, large: 128 }[currentCardSize] ?? 64);
    if (previewRenderer === "scaled-dom" && builtin === "font") {
      preview.dataset.previewKind = "font";
      const family = resolveLibraryFontFamily(resource) || "system-ui, sans-serif";
      // Typography is content, not a miniature interface: render it directly in
      // the available card area so 32px/64px/128px cards remain legible.
      const specimen = createLibraryFontSpecimen(family, true);
      specimen.dataset.previewScale = String(previewDimension);
      preview.style.setProperty("--nexus-library-preview-size", previewDimension + "px");
      preview.append(specimen);
    } else if (previewRenderer === "scaled-dom" && resource.kind === "theme") {
      preview.dataset.previewKind = "theme";
      const themeModel = getLibraryDesignProfilePreviewModel(resource);
      const themeColors = themeModel?.palette ?? (Array.isArray(resource.previewColors) ? resource.previewColors : []);
      preview.append(createLibraryPreviewFrame(createLibraryThemeSample({
        palette: themeColors,
        typography: themeModel?.typography ?? {},
        layout: { ...(themeModel?.layout ?? {}), preset: themeModel?.preset },
        components: themeModel?.components ?? {},
        compact: true
      }), { contentWidth: 280, contentHeight: 200, viewportWidth: previewDimension, viewportHeight: previewDimension, kind: "theme" }));
    } else if (getLibraryResourceBarCardPreviewModel(resource)) {
      preview.dataset.previewKind = "resource-bar";
      preview.append(createLibraryResourceBarCardPreview(resource));
    } else if (thumbnail) {
      preview.dataset.previewKind = "raster";
      const image = document.createElement("img");
      image.src = thumbnail;
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      bindLibraryRasterFallback(image, preview, resource);
      preview.append(image);
    } else if (previewRenderer === "typed") {
      preview.dataset.previewKind = "typed";
      preview.append(createLibraryTypedCardPreview(resource));
    } else {
      preview.dataset.previewKind = "icon";
      const icon = makeElement("i", getLibraryResourceIcon(resource));
      icon.setAttribute("aria-hidden", "true");
      preview.append(icon);
    }

    const name = makeElement("strong", "nexus-library-card-name", displayName);
    const nameCell = makeElement("span", "nexus-library-list-name-cell");
    const listPreview = preview.cloneNode(true);
    const listImage = listPreview.querySelector("img");
    if (listImage) bindLibraryRasterFallback(listImage, listPreview, resource);
    nameCell.append(listPreview, name.cloneNode(true));
    const categoryLabels = {
      component: "Componente", composition: "Composição", layout: "Layout", template: "Modelo",
      asset: "Asset", media: "Mídia", theme: "Conjunto visual", style: "Estilo", logic: "Lógica", document: "Documento"
    };
    const category = resource.kind === "theme" ? "Conjunto visual"
      : builtin === "font" ? "Fonte"
        : categoryLabels[resource.kind] || resource.kind || "Recurso";
    const typeLabels = {
      font: "Fonte", theme: "Tema", component: "Componente", asset: "Asset", media: "Mídia",
      actors: "Atores", items: "Itens", scenes: "Cenas", journals: "Documentos",
      macros: "Macros", playlists: "Playlists", tables: "Tabelas", cards: "Baralhos",
      property: "Propriedade", rule: "Regra", behavior: "Comportamento", flow: "Fluxo", function: "Função"
    };
    const typeLabel = resource.documentType || typeLabels[resource.type] || resource.type || "—";
    const categoryCell = makeElement("span", "nexus-library-list-category", category);
    const typeCell = makeElement("span", "nexus-library-list-type", typeLabel);
    if (currentViewMode === "list") {
      select.append(nameCell, categoryCell, typeCell);
    } else {
      select.append(preview, name);
    }
    select.dataset.resourceCategory = resource.kind === "theme" ? "visual-collection" : builtin === "font" ? "font" : String(resource.kind ?? resource.type);
    const isFavorite = preferences.favorites.includes(key);
    const favorite = makeElement("button", "nexus-library-favorite");
    favorite.type = "button";
    favorite.dataset.libraryResourceFavorite = resource.id;
    favorite.dataset.libraryProvider = resource.providerId;
    favorite.classList.toggle("is-favorite", isFavorite);
    favorite.setAttribute("aria-pressed", String(isFavorite));
    favorite.setAttribute("aria-label", isFavorite ? "Remover dos favoritos" : "Adicionar aos favoritos");
    favorite.title = isFavorite ? "Remover dos favoritos" : "Adicionar aos favoritos";
    favorite.append(makeElement("i", isFavorite ? "fa-solid fa-star" : "fa-regular fa-star"));
    card.draggable = true;
    card.addEventListener("dragstart", event => {
      if (!event.dataTransfer) return;
      const dragKeys = selection.has(key) ? selection.getKeys() : [key];
      const dragResources = dragKeys
        .map(selectedKey => {
          const item = currentResources.find(candidate => resourceKey(candidate) === selectedKey);
          if (!item) return null;
          const itemCard = [...container.querySelectorAll("[data-library-resource-key]")]
            .find(candidate => candidate.dataset.libraryResourceKey === selectedKey);
          return { ...item, shortcutId: itemCard?.dataset.libraryShortcutId ?? "" };
        })
        .filter(Boolean);
      const payload = createLibraryResourceDragPayload(dragResources.length ? dragResources : [resource]);
      if (!payload) return;
      setActiveLibraryDragPreview(payload);
      event.dataTransfer.setData("application/x-nexus-library-resource", JSON.stringify(payload));
      // Native Foundry drag contract: documents remain UUID references and are
      // resolved by the destination's own drop handler.
      if (resource.kind === "document" && resource.reference?.uuid && resource.reference?.documentName) {
        const nativeData = JSON.stringify({ type: resource.reference.documentName, uuid: resource.reference.uuid });
        event.dataTransfer.setData("text/plain", nativeData);
        event.dataTransfer.setData("application/json", nativeData);
      }
      event.dataTransfer.effectAllowed = "copyMove";
    });
    card.addEventListener("dragend", () => clearActiveLibraryDragPreview());
    card.append(select);
    if (shortcut) {
      // Explorer-style shortcut overlay: one link glyph, without badge text or
      // a second action button. Removal remains available through Delete/context menu.
      const badge = makeElement("span", "nexus-library-shortcut-badge");
      badge.setAttribute("aria-label", "Atalho; o recurso original será preservado.");
      badge.title = "Atalho para o recurso original";
      badge.append(makeElement("i", "fa-solid fa-arrow-up-right-from-square"));
      card.append(badge);
    }
    if (currentViewMode === "list") card.append(favorite);
    return card;
  };

  let currentInspectorTab = "preview";
  const renderInspectorTabs = (previewContent, detailsContent) => {
    const root = makeElement("div", "nexus-library-inspector-content");
    const tabs = makeElement("div", "nexus-library-inspector-tabs");
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", "Visualização do recurso");
    tabs.setAttribute("aria-orientation", "horizontal");

    const previewTab = makeElement("button", "nexus-library-inspector-tab-button", "Padrão");
    previewTab.type = "button";
    previewTab.dataset.libraryInspectorTab = "preview";
    previewTab.id = "nexus-library-inspector-tab-preview";
    previewTab.setAttribute("role", "tab");
    previewTab.setAttribute("aria-controls", "nexus-library-inspector-panel-preview");
    previewTab.title = "Visualização principal do recurso";
    const detailsTab = makeElement("button", "nexus-library-inspector-tab-button", "Detalhes");
    detailsTab.type = "button";
    detailsTab.dataset.libraryInspectorTab = "details";
    detailsTab.id = "nexus-library-inspector-tab-details";
    detailsTab.setAttribute("role", "tab");
    detailsTab.setAttribute("aria-controls", "nexus-library-inspector-panel-details");
    detailsTab.title = "Etiquetas, metadados e informações técnicas";
    tabs.append(previewTab, detailsTab);

    // Identity and metadata belong to the default tab, not a persistent header.
    // This keeps the Details tab focused on tags, summaries and less-visual data.
    const contentNodes = previewContent.filter(Boolean);
    const heading = contentNodes[0]?.classList?.contains("nexus-library-detail-heading")
      ? contentNodes.shift()
      : null;

    const previewPanel = makeElement("section", "nexus-library-inspector-panel");
    previewPanel.dataset.libraryInspectorPanel = "preview";
    previewPanel.id = "nexus-library-inspector-panel-preview";
    previewPanel.setAttribute("role", "tabpanel");
    previewPanel.setAttribute("aria-labelledby", previewTab.id);
    if (heading) previewPanel.append(heading);
    for (const node of contentNodes) previewPanel.append(node);

    const detailsPanel = makeElement("section", "nexus-library-inspector-panel");
    detailsPanel.dataset.libraryInspectorPanel = "details";
    detailsPanel.id = "nexus-library-inspector-panel-details";
    detailsPanel.setAttribute("role", "tabpanel");
    detailsPanel.setAttribute("aria-labelledby", detailsTab.id);
    for (const node of detailsContent.filter(Boolean)) detailsPanel.append(node);

    const activate = selected => {
      currentInspectorTab = selected === "details" ? "details" : "preview";
      for (const tab of [previewTab, detailsTab]) {
        const active = tab.dataset.libraryInspectorTab === currentInspectorTab;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
      }
      previewPanel.hidden = currentInspectorTab !== "preview";
      detailsPanel.hidden = currentInspectorTab !== "details";
    };
    activate(currentInspectorTab);
    root.append(tabs, previewPanel, detailsPanel);
    return { root, detailsPanel };
  };

  eventScope.listen(detail, "keydown", event => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const tab = target?.closest("[data-library-inspector-tab]");
    if (!tab || !detail.contains(tab)) return;
    const tabs = [...(tab.closest(".nexus-library-inspector-tabs")?.querySelectorAll("[data-library-inspector-tab]") ?? [])];
    const nextIndex = getLibraryTabIndexForKey(event.key, tabs.indexOf(tab), tabs.length);
    if (nextIndex < 0) return;
    event.preventDefault();
    tabs[nextIndex]?.focus();
    tabs[nextIndex]?.click();
  });

  eventScope.listen(detail, "click", event => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const tab = target?.closest("[data-library-inspector-tab]");
    if (!tab || !detail.contains(tab)) return;
    const root = tab.closest(".nexus-library-inspector-content");
    if (!root) return;
    event.preventDefault();
    const selected = tab.dataset.libraryInspectorTab === "details" ? "details" : "preview";
    currentInspectorTab = selected;
    root.querySelectorAll("[data-library-inspector-tab]").forEach(item => {
      const active = item.dataset.libraryInspectorTab === selected;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-selected", String(active));
      item.tabIndex = active ? 0 : -1;
    });
    root.querySelectorAll("[data-library-inspector-panel]").forEach(panel => {
      panel.hidden = panel.dataset.libraryInspectorPanel !== selected;
    });
  });

  const renderDetails = async resource => {
    if (disposed) return;
    const version = ++detailRequestVersion;
    currentInspectorTab = "preview";
    const key = resourceKey(resource);
    detail.dataset.selectedProvider = resource.providerId;
    detail.dataset.selectedResource = resource.id;
    detail.replaceChildren(makeElement("p", "nexus-library-detail-placeholder", "Carregando detalhes…"));

    try {
      await savePreferences(current => ({
        ...current,
        recent: [key, ...current.recent.filter(item => item !== key)].slice(0, 30)
      }));
    } catch (error) {
      if (version !== detailRequestVersion) return;
      globalThis.ui?.notifications?.warn?.("Não foi possível registrar o acesso em Recentes: " + error.message);
    }
    if (version !== detailRequestVersion) return;
    let resolved;
    try {
      resolved = await registry.resolve(resource.reference, resource);
    } catch (error) {
      if (version !== detailRequestVersion) return;
      detail.replaceChildren(makeElement("p", "nexus-library-empty", "Não foi possível abrir este recurso: " + error.message));
      return;
    }
    if (version !== detailRequestVersion) return;
    let updateInfo = null;
    if (typeof getUpdateInfo === "function") {
      try { updateInfo = await getUpdateInfo(resource, resolved); }
      catch (error) { updateInfo = { error: error.message }; }
    }
    if (version !== detailRequestVersion) return;

    const heading = makeElement("div", "nexus-library-detail-heading");
    heading.append(makeElement("strong", "nexus-library-detail-title", resource.name));
    const detailFavorite = makeElement("button", "nexus-library-detail-favorite");
    detailFavorite.type = "button";
    const favoriteKey = key;
    const preferences = getPreferences();
    const favoriteIsActive = preferences.favorites.includes(favoriteKey);
    detailFavorite.classList.toggle("is-favorite", favoriteIsActive);
    detailFavorite.setAttribute("aria-pressed", String(favoriteIsActive));
    detailFavorite.setAttribute("aria-label", favoriteIsActive ? "Remover dos favoritos" : "Adicionar aos favoritos");
    detailFavorite.title = detailFavorite.getAttribute("aria-label");
    detailFavorite.append(makeElement("i", favoriteIsActive ? "fa-solid fa-star" : "fa-regular fa-star"));
    detailFavorite.addEventListener("click", async () => {
      let active = false;
      try {
        await savePreferences(current => {
          active = current.favorites.includes(favoriteKey);
          const favorites = active
            ? current.favorites.filter(item => item !== favoriteKey)
            : [favoriteKey, ...current.favorites].slice(0, 500);
          return { ...current, favorites };
        });
      } catch (error) {
        detail.append(makeElement("p", "nexus-library-empty", "Não foi possível atualizar os favoritos: " + error.message));
        return;
      }
      detailFavorite.classList.toggle("is-favorite", !active);
      detailFavorite.setAttribute("aria-pressed", String(!active));
      detailFavorite.setAttribute("aria-label", active ? "Adicionar aos favoritos" : "Remover dos favoritos");
      detailFavorite.title = detailFavorite.getAttribute("aria-label");
      detailFavorite.replaceChildren(makeElement("i", active ? "fa-regular fa-star" : "fa-solid fa-star"));
      container.querySelectorAll("[data-library-resource-key]").forEach(card => {
        if (card.dataset.libraryResourceKey !== favoriteKey) return;
        const button = card.querySelector("[data-library-resource-favorite]");
        if (!button) return;
        button.classList.toggle("is-favorite", !active);
        button.setAttribute("aria-pressed", String(!active));
        button.setAttribute("aria-label", active ? "Adicionar aos favoritos" : "Remover dos favoritos");
        button.title = button.getAttribute("aria-label");
        button.replaceChildren(makeElement("i", active ? "fa-regular fa-star" : "fa-solid fa-star"));
      });
    });
    heading.append(detailFavorite);
    const meta = makeElement("p", "nexus-library-summary-meta",
      [resource.kind, resource.type, resource.origin, resource.isCompendium ? "Compêndio" : ""].filter(Boolean).join(" · "));
    const description = makeElement("p", "nexus-library-resource-description", resource.description || "Sem descrição.");
    const themeModel = resource.kind === "theme" ? getLibraryDesignProfilePreviewModel(resolved) : null;
    const themeColors = resource.kind === "theme"
      ? (themeModel?.palette?.map(color => ({ label: color.label, value: color.value })) ?? getLibraryThemePreviewColors(resolved))
      : [];
    const previewModel = getLibraryResourcePreviewModel(resource, resolved);
    const fontPreview = renderLibraryFontPreview(resource, resolved);
    const resourcePreview = renderLibraryResourcePreview(resource, resolved);
    const genericPreview = !fontPreview && !resourcePreview && resource.kind !== "theme"
      ? renderGenericLibraryPreview(resource)
      : null;
    const resourceSummary = makeElement("p", "nexus-library-resource-preview-summary", previewModel?.summary ?? "");
    resourceSummary.hidden = !previewModel?.summary;
    const themePreview = makeElement("section", "nexus-library-theme-preview");
    themePreview.hidden = resource.kind !== "theme";
    if (resource.kind === "theme") {
      const palette = themeModel?.palette ?? themeColors;
      const sample = createLibraryThemeSample({
        palette,
        typography: themeModel?.typography ?? {},
        layout: { ...(themeModel?.layout ?? {}), preset: themeModel?.preset },
        components: themeModel?.components ?? {},
        compact: false
      });
      themePreview.append(sample);

      const swatches = makeElement("div", "nexus-library-theme-swatches");
      for (const color of themeColors) {
        const swatch = makeElement("div", "nexus-library-theme-swatch");
        const sampleColor = makeElement("span", "");
        sampleColor.style.backgroundColor = color.value;
        sampleColor.setAttribute("aria-label", color.label + ": " + color.value);
        sampleColor.title = color.label + " · " + color.value;
        swatch.append(sampleColor, makeElement("small", "", color.label));
        swatches.append(swatch);
      }
      const paletteDetails = makeElement("details", "nexus-library-theme-palette-details");
      paletteDetails.append(makeElement("summary", "", "Paleta de cores"), swatches);
      themePreview.append(paletteDetails);
      if (themeModel?.cssExample) {
        const cssDetails = makeElement("details", "nexus-library-theme-css-details");
        const cssSummary = makeElement("summary", "", "Amostra de CSS");
        const cssNote = makeElement("p", "nexus-library-theme-css-note", "Exemplo de referência gerado a partir da paleta. A edição avançada fica no Estúdio de Aparência.");
        const code = makeElement("pre", "nexus-library-theme-css-sample");
        code.append(makeElement("code", "", themeModel.cssExample));
        cssDetails.append(cssSummary, cssNote, code);
        themePreview.append(cssDetails);
      }
    }
    const facts = makeElement("dl", "nexus-library-resource-facts");
    const resourceFacts = [
      ["Provedor", resource.providerId],
      ["Tipo", resource.type],
      ["Origem", resource.origin],
      ["Pasta de origem", resource.folder],
      ["Localização na Biblioteca", getLibraryFolderPath(preferences, preferences.assignments[key]) || "Biblioteca (raiz)"],
      ["Etiquetas", resource.tags.join(", ") || "—"],
      ["Estilo", resource.style ?? resource.reference?.style ?? ""],
      ["Versão", "v" + String(resource.version ?? 1)],
      ["Capacidades", resource.capabilities?.length ? resource.capabilities.join(", ") : "—"],
      ...(previewModel?.details ?? [])
    ];
    if (resource.providerId === "nexus-library" && resource.reference?.collection === "components") {
      resourceFacts.push(["Versão", "v" + String(resource.version ?? resolved?.version ?? 1)]);
      resourceFacts.push(["Versões anteriores", String(resolved?.history?.length ?? 0)]);
    }
    let libraryLocationValue = null;
    for (const [label, value] of resourceFacts) {
      if (!value) continue;
      const term = makeElement("dt", "", label);
      const description = makeElement("dd", "", value);
      if (label === "Localização na Biblioteca") libraryLocationValue = description;
      facts.append(term, description);
    }

    const folderLabel = makeElement("label", "nexus-library-folder-assignment", "Pasta pessoal");
    const folderSelect = makeElement("select");
    const noFolder = makeElement("option", "", "Sem pasta");
    noFolder.value = "";
    folderSelect.append(noFolder);
    for (const folder of preferences.folders.filter(item =>
      !item.collection || item.collection === resource.providerId || item.collection === resource.reference?.collection
    )) {
      const option = makeElement("option", "", getLibraryFolderPath(preferences, folder.id) || folder.name);
      option.value = folder.id;
      folderSelect.append(option);
    }
    folderSelect.value = preferences.assignments[key] ?? "";
    folderSelect.addEventListener("change", async () => {
      try {
        await savePreferences(current => {
          const assignments = { ...current.assignments };
          if (folderSelect.value) assignments[key] = folderSelect.value;
          else delete assignments[key];
          return { ...current, assignments };
        });
        const latest = getPreferences();
        folderSelect.value = latest.assignments[key] ?? "";
        if (libraryLocationValue) {
          libraryLocationValue.textContent = getLibraryFolderPath(latest, latest.assignments[key]) || "Biblioteca (raiz)";
        }
      }
      catch (error) { detail.append(makeElement("p", "nexus-library-empty", "Não foi possível salvar a pasta: " + error.message)); }
    });
    folderLabel.append(folderSelect);

    const collectionSection = makeElement("div", "nexus-library-resource-collections");
    collectionSection.append(makeElement("strong", "", "Conjuntos"));
    if (!preferences.collections.length) {
      collectionSection.append(makeElement("p", "", "Nenhuma conjunto criada."));
    } else {
      for (const collection of preferences.collections) {
        const label = makeElement("label", "nexus-library-collection-membership");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = collection.resources.includes(key);
        checkbox.addEventListener("change", async () => {
          try {
            await savePreferences(current => toggleLibraryCollectionResource(current, collection.id, key));
            if (currentCollectionId === collection.id && !checkbox.checked) await render();
          } catch (error) {
            detail.append(makeElement("p", "nexus-library-empty", "Não foi possível atualizar a conjunto: " + error.message));
          }
        });
        label.append(checkbox, makeElement("span", "", collection.name));
        collectionSection.append(label);
      }
    }

    const updateSection = makeElement("div", "nexus-library-definition-update");
    if (updateInfo?.available?.length) {
      updateSection.append(makeElement("p", "", updateInfo.available.length + " instância(s) podem receber uma atualização da definição."));
      if (updateInfo.requiresReview?.length) {
        updateSection.append(makeElement("p", "", updateInfo.requiresReview.length + " instância(s) antigas precisam de revisão manual."));
      }
      if (typeof onUpdateInstances === "function") {
        const updateButton = makeElement("button", "", "Revisar e atualizar instâncias");
        updateButton.type = "button";
        updateButton.addEventListener("click", async () => {
          try {
            const result = await onUpdateInstances(resource, resolved, updateInfo);
            if (result !== false) await renderDetails(resource);
          } catch (error) {
            detail.append(makeElement("p", "nexus-library-empty", "Não foi possível atualizar as instâncias: " + error.message));
          }
        });
        updateSection.append(updateButton);
      }
    } else if (updateInfo?.requiresReview?.length) {
      updateSection.append(makeElement("p", "", updateInfo.requiresReview.length + " instância(s) antigas precisam de revisão manual antes de receber uma atualização."));
    }
    if (updateInfo?.error) updateSection.append(makeElement("p", "nexus-library-empty", "Não foi possível verificar atualizações: " + updateInfo.error));
    if (typeof onUpdateDefinition === "function" && canUpdateDefinition(resource, resolved)) {
      const updateDefinitionButton = makeElement("button", "", "Atualizar definição a partir da seleção");
      updateDefinitionButton.type = "button";
      updateDefinitionButton.addEventListener("click", async () => {
        try {
          const result = await onUpdateDefinition(resource, resolved);
          if (result !== false) await renderDetails(resource);
        } catch (error) {
          detail.append(makeElement("p", "nexus-library-empty", "Não foi possível atualizar a definição: " + error.message));
        }
      });
      updateSection.append(updateDefinitionButton);
    }

    const actions = makeElement("div", "nexus-library-item-actions");
    const availableActions = typeof registry.getActions === "function"
      ? registry.getActions(resource.reference, resource)
      : [];
    for (const action of availableActions) {
      const button = makeElement("button", "", action.label);
      button.type = "button";
      button.dataset.libraryAction = action.id;
      button.addEventListener("click", async () => {
        if (action.id === "edit-metadata") {
          const editor = makeElement("div", "nexus-library-metadata-editor");
          const nameLabel = makeElement("label", "", "Nome");
          const nameInput = makeElement("input");
          nameInput.type = "text";
          nameInput.maxLength = 120;
          nameInput.value = resource.name;
          nameLabel.append(nameInput);
          const descriptionLabel = makeElement("label", "", "Descrição");
          const descriptionInput = makeElement("textarea");
          descriptionInput.rows = 3;
          descriptionInput.maxLength = 1000;
          descriptionInput.value = resource.description;
          descriptionLabel.append(descriptionInput);
          const tagsLabel = makeElement("label", "", "Etiquetas (separadas por vírgula)");
          const tagsInput = makeElement("input");
          tagsInput.type = "text";
          tagsInput.maxLength = 240;
          tagsInput.value = resource.tags.join(", ");
          tagsLabel.append(tagsInput);
          const thumbnailLabel = makeElement("label", "", "Miniatura (URL ou caminho seguro)");
          const thumbnailInput = makeElement("input");
          thumbnailInput.type = "text";
          thumbnailInput.maxLength = 2048;
          thumbnailInput.value = resource.thumbnail ?? "";
          thumbnailInput.placeholder = "icons/meu-asset.webp ou https://…";
          thumbnailLabel.append(thumbnailInput);
          const save = makeElement("button", "", "Salvar metadados");
          save.type = "button";
          save.addEventListener("click", async () => {
            try {
              await registry.executeAction(action.id, resource.reference, resource, {
                name: nameInput.value,
                description: descriptionInput.value,
                tags: tagsInput.value.split(",").map(tag => tag.trim()).filter(Boolean),
                thumbnail: thumbnailInput.value
              });
              await render();
            } catch (error) {
              editor.append(makeElement("p", "nexus-library-empty", "Não foi possível salvar: " + error.message));
            }
          });
          editor.append(nameLabel, descriptionLabel, tagsLabel, thumbnailLabel, save);
          const inspector = renderInspectorTabs(
            [heading, meta, ...(fontPreview ? [fontPreview] : []), themePreview, ...(resourcePreview ? [resourcePreview] : []), ...(genericPreview ? [genericPreview] : [])],
            [description, resourceSummary, facts, folderLabel, collectionSection, updateSection, editor, actions]
          );
          detail.replaceChildren(inspector.root);
          return;
        }

        if (action.requiresConfirmation) {
          const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
          if (typeof DialogV2?.confirm !== "function") return;
          const accepted = await DialogV2.confirm({
            window: { title: action.label },
            content: "<p>Deseja realmente executar esta operação?</p>",
            rejectClose: false
          });
          if (!accepted) return;
        }

        try {
          await registry.executeAction(action.id, resource.reference, resource);
          if (action.id === "delete") {
            await savePreferences(current => removeLibraryResourceReferences(current, [key]));
          }
          await render();
        } catch (error) {
          detail.append(makeElement("p", "nexus-library-empty", "Não foi possível executar a operação: " + error.message));
        }
      });
      actions.append(button);
    }

    if (typeof onApplyResource === "function" && canApplyResource(resource, resolved)) {
      const apply = makeElement("button", "nexus-library-apply-context", applyLabel);
      apply.type = "button";
      apply.addEventListener("click", async () => {
        try {
          const result = await onApplyResource(resource, resolved);
          if (result === false) return;
          globalThis.ui?.notifications?.info?.("Recurso aplicado ao contexto atual.");
        } catch (error) {
          detail.append(makeElement("p", "nexus-library-empty", "Não foi possível aplicar o recurso: " + error.message));
        }
      });
      actions.append(apply);
    }

    const advanced = makeElement("details", "nexus-library-resource-raw");
    advanced.append(makeElement("summary", "", "Dados técnicos"));
    const raw = makeElement("pre");
    raw.textContent = "Abra para carregar os dados técnicos deste recurso.";
    advanced.addEventListener("toggle", () => {
      if (!advanced.open || raw.dataset.loaded === "true") return;
      const safeResolved = resolved && typeof resolved.toObject === "function"
        ? resolved.toObject()
        : resolved;
      try {
        raw.textContent = JSON.stringify(safeResolved, (property, value) => {
          if (["parent", "apps", "sheet", "collection", "pack", "folder"].includes(property)) return undefined;
          if (typeof value === "function") return undefined;
          return value;
        }, 2).slice(0, 10000);
      } catch {
        raw.textContent = "Não foi possível gerar uma prévia dos dados deste recurso.";
      }
      raw.dataset.loaded = "true";
    });
    advanced.append(raw);
    const designProfilePreview = renderDesignProfilePreview(resource, resolved);
    const inspector = renderInspectorTabs(
      [heading, meta, ...(fontPreview ? [fontPreview] : []), themePreview, ...(resourcePreview ? [resourcePreview] : []), ...(genericPreview ? [genericPreview] : [])],
      [description, resourceSummary, facts, ...(designProfilePreview ? [designProfilePreview] : []), folderLabel, collectionSection, updateSection, actions, advanced]
    );
    detail.replaceChildren(inspector.root);
    if (typeof renderSpecializedEditor === "function") {
      try {
        const specializedEditor = renderSpecializedEditor(resource, resolved);
        if (specializedEditor && typeof specializedEditor.nodeType === "number") inspector.detailsPanel.append(specializedEditor);
      } catch (error) {
        inspector.detailsPanel.append(makeElement("p", "nexus-library-empty", "Editor especializado indisponível: " + String(error?.message ?? error)));
      }
    }
  };

  const render = async ({ query = currentQuery, smartView = currentSmartView, folder = currentFolder, collectionId = currentCollectionId, origin = currentOrigin, kind = currentKind, type = currentType, compendiumIds = currentCompendiumIds, viewMode = currentViewMode, cardSize = currentCardSize, sortMode = currentSortMode, folderFilter = null, append = false } = {}) => {
    if (disposed) return;
    currentQuery = text(query).trim();
    currentSmartView = smartView;
    currentFolder = folder;
    currentCollectionId = collectionId;
    currentOrigin = origin;
    currentKind = kind || "all";
    currentType = type || "all";
    currentCompendiumIds = Array.isArray(compendiumIds) ? [...new Set(compendiumIds.map(String).filter(Boolean))].slice(0, 32) : [];
    currentViewMode = viewMode === "list" ? "list" : "grid";
    currentCardSize = ["small", "medium", "large"].includes(cardSize) ? cardSize : "medium";
    currentSortMode = ["name-asc", "name-desc", "type-asc", "type-desc", "source-asc", "source-desc", "size-desc", "size-asc", "modified-desc", "modified-asc", "tag-asc", "tag-desc"].includes(sortMode) ? sortMode : "name-asc";
    const version = ++renderRequestVersion;
    if (!append) {
      detailRequestVersion++;
      selectedFolderId = "";
      cursor = {};
      smartOffset = 0;
      smartTotal = null;
      currentResources = [];
      container.replaceChildren();
    }
    container.dataset.viewMode = currentViewMode;
    container.dataset.cardSize = currentCardSize;
    const preferences = getPreferences();
    const hiddenResourceKeySet = new Set(preferences.hiddenResourceKeys ?? []);
    const isFolderListing = currentSmartView === "all" && Boolean(currentFolder) && !folderFilter;
    const folderResourceKeys = isFolderListing ? [...new Set([
      ...Object.entries(preferences.assignments).filter(([, folderId]) => folderId === currentFolder).map(([key]) => key),
      ...preferences.shortcuts.filter(shortcut => shortcut.folderId === currentFolder).map(shortcut => shortcut.resourceKey)
    ])].filter(key => !hiddenResourceKeySet.has(key)) : [];
    const rootShortcutKeys = [...new Set([...preferences.rootEntries, ...preferences.shortcuts.filter(shortcut => !shortcut.folderId).map(shortcut => shortcut.resourceKey)])]
      .filter(key => !hiddenResourceKeySet.has(key));
    const smartKeys = currentSmartView === "favorites"
      ? preferences.favorites.filter(key => !hiddenResourceKeySet.has(key))
      : currentSmartView === "recent"
        ? preferences.recent.filter(key => !hiddenResourceKeySet.has(key))
        : currentSmartView === "collection"
          ? (preferences.collections.find(collection => collection.id === currentCollectionId)?.resources ?? []).filter(key => !hiddenResourceKeySet.has(key))
          : currentSmartView === "shortcut"
            ? [preferences.shortcuts.find(shortcut => shortcut.id === currentCollectionId)?.resourceKey].filter(key => key && !hiddenResourceKeySet.has(key))
            : currentFolder
              ? null
              : currentQuery ? null : rootShortcutKeys;
    let page;
    if (isFolderListing) {
      const references = folderResourceKeys.map(key => {
        const reference = getLibraryCatalogPreferenceReference(key);
        return reference ? { providerId: reference.providerId, id: reference.id } : null;
      }).filter(Boolean);
      try {
        page = await registry.list({
          query: currentQuery,
          kind: currentKind,
          type: currentType,
          limit: PAGE_SIZE,
          cursor,
          compendiumIds: currentCompendiumIds,
          origin: currentOrigin,
          references,
          libraryFolderId: currentFolder,
          sortMode: currentSortMode
        });
        page = cloneLibraryPageForFiltering(page);
        const shortcutKeys = new Set(preferences.shortcuts.filter(shortcut => shortcut.folderId === currentFolder).map(shortcut => shortcut.resourceKey));
        page.items = page.items.filter(resource => {
          const key = resourceKey(resource);
          const assignedFolder = preferences.assignments[key];
          return assignedFolder === currentFolder || shortcutKeys.has(key) || (!assignedFolder && resource.libraryFolderId === currentFolder);
        });
        page.items = [...new Map(page.items.map(resource => [resourceKey(resource), resource])).values()];
        page.totalKnown = !page.hasMore && !page.errors?.length;
        if (!page.hasMore && !page.errors?.length) page.total = page.items.length;
      } catch (error) {
        page = {
          items: [],
          total: currentResources.length,
          totalKnown: false,
          hasMore: append && hasMore,
          cursor: append ? cursor : {},
          errors: [{ message: String(error?.message ?? error) }]
        };
      }
    } else if (smartKeys) {
      try {
        page = await resolveLibrarySmartViewPage({
          registry,
          keys: smartKeys,
        offset: smartOffset,
        pageSize: PAGE_SIZE,
        loadedCount: currentResources.length,
        knownTotal: smartTotal,
        filters: {
          query: currentQuery,
          kind: currentKind,
          type: currentType,
          compendiumIds: currentCompendiumIds,
          origin: currentOrigin,
          sortMode: currentSortMode
        },
          isCurrent: () => version === renderRequestVersion
        });
      } catch (error) {
        page = {
          items: [],
          total: smartTotal ?? currentResources.length,
          hasMore: append && hasMore,
          cursor: { smartOffset },
          errors: [{ message: String(error?.message ?? error) }]
        };
      }
      if (!page) return;
      smartOffset = page.cursor.smartOffset;
      smartTotal = page.total;
    } else {
      try {
        page = await registry.list({
          query: currentQuery,
          kind: currentKind,
          type: currentType,
          limit: PAGE_SIZE,
          cursor,
          compendiumIds: currentCompendiumIds,
          origin: currentOrigin,
          sortMode: currentSortMode
        });
      } catch (error) {
        page = {
          items: [],
          total: currentResources.length,
          hasMore: append && hasMore,
          cursor: append ? cursor : {},
          errors: [{ message: String(error?.message ?? error) }]
        };
      }
    }
    if (version !== renderRequestVersion) return;

    page.items = (Array.isArray(page.items) ? page.items : []).filter(resource => !hiddenResourceKeySet.has(resourceKey(resource)));
    page.total = Math.max(page.items.length, Number(page.total) || 0);
    cursor = page.cursor ?? (append ? cursor : {});
    hasMore = Boolean(page.hasMore || (append && page.errors?.length && hasMore));
    if (!append) {
      selection.retainVisible(page.items.map(resourceKey));
      notifySelectionChanged();
    }
    currentResources = append
      ? mergeLibraryResourcePages(currentResources, page.items)
      : mergeLibraryResourcePages([], page.items);
    const categoryOptions = container.closest(".nexus-library-panel")?.querySelector("#nexus-library-category-options");
    const typeOptions = container.closest(".nexus-library-panel")?.querySelector("#nexus-library-type-options");
    const categoryLabels = {
      component: "Componente", composition: "Composição", layout: "Layout", template: "Modelo",
      asset: "Asset", media: "Mídia", theme: "Conjunto visual", style: "Estilo", logic: "Lógica", document: "Documento"
    };
    const optionList = (records, keyOf, labelOf, allLabel, defaults = []) => {
      const values = new Map([["all", allLabel], ...defaults]);
      for (const resource of records) {
        if (resource.kind === "folder" || resource.type === "folder") continue;
        const key = String(keyOf(resource) ?? "").trim();
        if (key && !values.has(key)) values.set(key, String(labelOf(resource) ?? key));
      }
      return [...values].map(([value, label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.label = label;
        return option;
      });
    };
    const categoryDefaults = [
      ["component", "Componente"], ["composition", "Composição"], ["layout", "Layout"],
      ["template", "Modelo"], ["asset", "Asset"], ["media", "Mídia"], ["theme", "Conjunto visual"],
      ["style", "Estilo"], ["logic", "Lógica"], ["document", "Documento"]
    ];
    const typeDefaults = [
      ["font", "Fonte"], ["theme", "Tema"], ["component", "Componente"], ["asset", "Asset"],
      ["media", "Mídia"], ["property", "Propriedade"], ["rule", "Regra"], ["behavior", "Comportamento"],
      ["flow", "Fluxo"], ["function", "Função"], ["actors", "Atores"], ["items", "Itens"],
      ["scenes", "Cenas"], ["journals", "Documentos"], ["macros", "Macros"], ["playlists", "Playlists"],
      ["tables", "Tabelas"], ["cards", "Baralhos"]
    ];
    categoryOptions?.replaceChildren(...optionList(currentResources, item => item.kind,
      item => categoryLabels[item.kind] || item.kind, "Todas", categoryDefaults));
    typeOptions?.replaceChildren(...optionList(currentResources, item => getLibraryTypeFilterOption(item)?.value,
      item => getLibraryTypeFilterOption(item)?.label ?? "", "Todos", typeDefaults));
    let visible = currentResources.filter(resource => {
      const key = resourceKey(resource);
      if (currentSmartView === "favorites" && !preferences.favorites.includes(key)) return false;
      if (currentSmartView === "recent" && !preferences.recent.includes(key)) return false;
      if (smartKeys && !smartKeys.includes(key)) return false;
      return true;
    });
    const preserveRecentOrder = currentSmartView === "recent" && currentSortMode === "name-asc";
    if (preserveRecentOrder) visible = sortLibraryRecentResources(visible, preferences.recent);
    const compareText = (left, right) => String(left ?? "").localeCompare(String(right ?? ""), "pt-BR", { sensitivity: "base", numeric: true });
    if (!preserveRecentOrder) visible.sort((left, right) => {
      if (currentSortMode === "name-desc") return compareText(right.name ?? right.title ?? right.label, left.name ?? left.title ?? left.label);
      if (currentSortMode === "type-asc" || currentSortMode === "type-desc") {
        const categoryLabel = resource => resource.kind === "theme" ? "Conjunto visual"
          : resource.reference?.builtin === "font" ? "Fonte"
            : resource.documentType ?? resource.kind ?? resource.type;
        const order = compareText(categoryLabel(left), categoryLabel(right));
        return (currentSortMode === "type-desc" ? -order : order) || compareText(left.name ?? left.title, right.name ?? right.title);
      }
      if (currentSortMode === "source-asc" || currentSortMode === "source-desc") {
        const order = compareText(left.origin ?? left.source ?? left.providerId, right.origin ?? right.source ?? right.providerId);
        return (currentSortMode === "source-desc" ? -order : order) || compareText(left.name ?? left.title, right.name ?? right.title);
      }
      if (currentSortMode === "size-desc" || currentSortMode === "size-asc") {
        const order = (Number(left.sizeBytes) || 0) - (Number(right.sizeBytes) || 0);
        return (currentSortMode === "size-desc" ? -order : order) || compareText(left.name, right.name);
      }
      if (currentSortMode === "modified-desc" || currentSortMode === "modified-asc") {
        const order = (Date.parse(left.modifiedAt ?? "") || 0) - (Date.parse(right.modifiedAt ?? "") || 0);
        return (currentSortMode === "modified-desc" ? -order : order) || compareText(left.name, right.name);
      }
      if (currentSortMode === "tag-asc" || currentSortMode === "tag-desc") {
        const order = compareText((left.tags ?? []).join(", "), (right.tags ?? []).join(", "));
        return (currentSortMode === "tag-desc" ? -order : order) || compareText(left.name, right.name);
      }
      return compareText(left.name ?? left.title ?? left.label, right.name ?? right.title ?? right.label);
    });

    const folderEntries = currentSmartView === "all" &&
      (Boolean(currentFolder) || (currentKind === "all" && currentType === "all"))
      ? preferences.folders
        .filter(folder => (folder.parentId || "") === currentFolder)
        .filter(folder => !currentQuery || folder.name.toLocaleLowerCase("pt-BR").includes(currentQuery.toLocaleLowerCase("pt-BR")))
        .sort((left, right) => currentSortMode === "name-desc"
          ? compareText(right.name, left.name)
          : compareText(left.name, right.name))
      : [];

    container.replaceChildren();
    for (const folder of folderEntries) container.append(renderFolderCard(folder, preferences));
    for (const resource of visible) container.append(renderResourceCard(resource, preferences));
    if (!visible.length && !folderEntries.length) {
      const message = page.errors?.length
        ? "Não foi possível consultar a Biblioteca: " + String(page.errors[0]?.message ?? page.errors[0])
        : currentSmartView === "favorites" ? "Nenhum favorito nesta página do catálogo."
          : currentSmartView === "recent" ? "Nenhum item recente nesta página do catálogo."
            : "Nenhum recurso corresponde à pesquisa.";
      renderEmpty(message);
    }
    if (hasMore) {
      const loadMore = makeElement("button", "nexus-library-load-more", page.errors?.length ? "Tentar novamente" : "Carregar mais");
      loadMore.type = "button";
      loadMore.dataset.libraryLoadMore = "";
      container.append(loadMore);
    }
    const heading = container.closest("[data-library-section-panel]")?.querySelector("[data-library-collection-heading]");
    const count = container.closest("[data-library-section-panel]")?.querySelector("[data-library-collection-count]");
    if (heading) heading.textContent = "Biblioteca";
    if (count) {
      count.textContent = formatLibraryCatalogCount({
        loadedCount: currentResources.length,
        total: page.total,
        hasMore,
        hasErrors: Boolean(page.errors?.length),
        sortComplete: page.sortComplete === true,
        totalKnown: page.totalKnown !== false
      });
      if (page.errors?.length) {
        count.title = page.errors.map(error => String(error?.message ?? error)).join("\n");
      } else count.removeAttribute("title");
    }
    if (!append) {
      detail.dataset.selectedProvider = "";
      detail.dataset.selectedResource = "";
      detail.replaceChildren(makeElement("div", "nexus-library-detail-placeholder", "Selecione um recurso para consultar seus detalhes."));
    }
  };

  eventScope.listen(container, "click", async event => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const removeShortcut = target?.closest("[data-library-remove-shortcut]");
    if (removeShortcut && container.contains(removeShortcut)) {
      event.preventDefault();
      event.stopPropagation();
      container.dispatchEvent(new CustomEvent("nexus-library-remove-shortcut", {
        bubbles: true,
        detail: { shortcutId: removeShortcut.dataset.libraryRemoveShortcut }
      }));
      return;
    }
    const folderSelection = target?.closest("[data-library-folder-select]");
    if (folderSelection && container.contains(folderSelection)) {
      event.preventDefault();
      event.stopPropagation();
      selectedFolderId = folderSelection.dataset.libraryFolderSelect;
      detailRequestVersion++;
      selection.clear();
      notifySelectionChanged();
      container.querySelectorAll("[data-library-resource]").forEach(item => {
        item.classList.remove("is-selected");
        item.setAttribute("aria-pressed", "false");
      });
      detail.dataset.selectedProvider = "";
      detail.dataset.selectedResource = "";
      container.querySelectorAll("[data-library-folder-select]").forEach(item => {
        const active = item.dataset.libraryFolderSelect === selectedFolderId;
        item.classList.toggle("is-selected", active);
        item.setAttribute("aria-pressed", String(active));
      });
      const preferences = getPreferences();
      const folder = preferences.folders.find(item => item.id === selectedFolderId);
      const childCount = preferences.folders.filter(item => item.parentId === selectedFolderId).length;
      const panel = makeElement("div", "nexus-library-folder-selection-details");
      panel.append(
        makeElement("strong", "", folder?.name ?? "Pasta"),
        makeElement("p", "", `${childCount} subpasta(s)`),
        makeElement("p", "", "Clique duas vezes para abrir esta pasta.")
      );
      detail.replaceChildren(panel);
      container.dispatchEvent(new CustomEvent("nexus-library-folder-selected", { bubbles: true, detail: { folderId: selectedFolderId } }));
      return;
    }
    const loadMore = target?.closest("[data-library-load-more]");
    if (loadMore && container.contains(loadMore)) {
      loadMore.disabled = true;
      loadMore.textContent = "Carregando…";
      await render({ append: true });
      return;
    }
    const favorite = target?.closest("[data-library-resource-favorite]");
    if (favorite && container.contains(favorite)) {
      event.preventDefault();
      event.stopPropagation();
      const resource = currentResources.find(item =>
        item.providerId === favorite.dataset.libraryProvider && item.id === favorite.dataset.libraryResourceFavorite
      );
      if (!resource) return;
      const key = resourceKey(resource);
      try {
        await savePreferences(current => {
          const favorites = current.favorites.includes(key)
            ? current.favorites.filter(item => item !== key)
            : [key, ...current.favorites].slice(0, 500);
          return { ...current, favorites };
        });
      } catch (error) {
        globalThis.ui?.notifications?.warn?.("Não foi possível atualizar os favoritos: " + error.message);
        return;
      }
      await render();
      return;
    }
    const selected = target?.closest("[data-library-resource]");
    if (selected && container.contains(selected)) {
      event.preventDefault(); event.stopPropagation();
      const card = selected.closest("[data-library-resource-key]");
      const key = card?.dataset.libraryResourceKey;
      const resource = currentResources.find(item => item.providerId === selected.dataset.libraryProvider && item.id === selected.dataset.libraryResource);
      if (!resource || !key) return;
      const multi = event.ctrlKey || event.metaKey;
      if (event.shiftKey && selection.getAnchor()) {
        const visibleKeys = [...container.querySelectorAll("[data-library-resource]")]
          .map(item => item.closest("[data-library-resource-key]")?.dataset.libraryResourceKey)
          .filter(Boolean);
        selection.selectRange(visibleKeys, selection.getAnchor(), key);
      } else if (multi) {
        selection.toggle(key);
      } else {
        selection.select([key], { anchor: key });
      }
      notifySelectionChanged();
      container.querySelectorAll("[data-library-resource]").forEach(item => {
        const itemKey = item.closest("[data-library-resource-key]")?.dataset.libraryResourceKey;
        const active = Boolean(itemKey && selection.has(itemKey));
        item.classList.toggle("is-selected", active); item.setAttribute("aria-pressed", String(active));
      });
      if (multi || event.shiftKey) {
        detailRequestVersion++;
        detail.dataset.selectedProvider = ""; detail.dataset.selectedResource = "";
        detail.replaceChildren(makeElement("p", "nexus-library-detail-placeholder", `${selection.size} selecionado(s). Clique com o botão direito para criar uma conjunto.`));
      } else await renderDetails(resource);
    }
  });

  eventScope.listen(container, "dblclick", async event => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const folder = target?.closest("[data-library-open-folder]");
    if (!folder || !container.contains(folder)) return;
    event.preventDefault();
    event.stopPropagation();
    if (typeof onOpenFolder === "function") await onOpenFolder(folder.dataset.libraryOpenFolder);
  });

  eventScope.listen(container, "keydown", async event => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const editable = target?.closest("input, textarea, select, [contenteditable='true']");
    if (!editable && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
      event.preventDefault();
      selection.selectAll(currentResources.map(resourceKey));
      notifySelectionChanged();
      container.querySelectorAll("[data-library-resource]").forEach(item => {
        const key = item.closest("[data-library-resource-key]")?.dataset.libraryResourceKey;
        const active = Boolean(key && selection.has(key));
        item.classList.toggle("is-selected", active);
        item.setAttribute("aria-pressed", String(active));
      });
      detailRequestVersion++;
      detail.dataset.selectedProvider = "";
      detail.dataset.selectedResource = "";
      detail.replaceChildren(makeElement("p", "nexus-library-detail-placeholder",
        selection.size + " selecionado(s)."));
      return;
    }
    if (!editable && event.key === "Escape" && selection.size) {
      event.preventDefault();
      selection.clear();
      notifySelectionChanged();
      container.querySelectorAll("[data-library-resource]").forEach(item => {
        item.classList.remove("is-selected");
        item.setAttribute("aria-pressed", "false");
      });
      detailRequestVersion++;
      detail.dataset.selectedProvider = "";
      detail.dataset.selectedResource = "";
      detail.replaceChildren(makeElement("p", "nexus-library-detail-placeholder", "Nenhum recurso selecionado."));
      return;
    }
    if (event.key !== "Enter") return;
    const folder = target?.closest("[data-library-open-folder]");
    if (!folder || !container.contains(folder)) return;
    event.preventDefault();
    event.stopPropagation();
    if (typeof onOpenFolder === "function") await onOpenFolder(folder.dataset.libraryOpenFolder);
  });

  eventScope.listen(container, "contextmenu", event => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const folderCard = target?.closest("[data-library-folder-entry]");
    if (folderCard && container.contains(folderCard)) {
      event.preventDefault();
      container.dispatchEvent(new CustomEvent("nexus-library-folder-context", {
        bubbles: true,
        detail: { event, folderId: folderCard.dataset.libraryFolderEntry }
      }));
      return;
    }
    const card = target?.closest("[data-library-resource-key]");
    if (!card || !container.contains(card)) return;
    const key = card.dataset.libraryResourceKey;
    if (!selection.has(key)) {
      selection.select([key], { anchor: key });
      notifySelectionChanged();
      container.querySelectorAll("[data-library-resource]").forEach(item => {
        const itemKey = item.closest("[data-library-resource-key]")?.dataset.libraryResourceKey;
        const active = Boolean(itemKey && selection.has(itemKey));
        item.classList.toggle("is-selected", active); item.setAttribute("aria-pressed", String(active));
      });
    }
    if (selection.size > 1) {
      event.preventDefault();
      container.dispatchEvent(new CustomEvent("nexus-library-multi-selection-context", { bubbles: true, detail: { event, keys: selection.getKeys() } }));
    }
  });
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    renderRequestVersion++;
    detailRequestVersion++;
    eventScope.dispose();
    selection.clear();
    currentResources = [];
  };
  return Object.freeze({
    render,
    dispose,
    getState: () => Object.freeze({ cursor, hasMore, count: currentResources.length }),
    getSelectedResources: () => currentResources.filter(resource => selection.has(resourceKey(resource))),
    selectResourceKeys: (keys, { additive = false } = {}) => {
      const available = new Set(currentResources.map(resourceKey));
      const accepted = (Array.isArray(keys) ? keys.map(String) : []).filter(key => available.has(key));
      selection.select(additive ? [...selection.getKeys(), ...accepted] : accepted, {
        anchor: accepted.at(-1) ?? selection.getAnchor()
      });
      notifySelectionChanged();
      container.querySelectorAll("[data-library-resource]").forEach(item => {
        const itemKey = item.closest("[data-library-resource-key]")?.dataset.libraryResourceKey;
        const active = Boolean(itemKey && selection.has(itemKey));
        item.classList.toggle("is-selected", active);
        item.setAttribute("aria-pressed", String(active));
      });
      if (selection.size === 1) {
        const resource = currentResources.find(item => selection.has(resourceKey(item)));
        if (resource) void renderDetails(resource);
      } else {
        detailRequestVersion++;
        detail.dataset.selectedProvider = "";
        detail.dataset.selectedResource = "";
        detail.replaceChildren(makeElement("p", "nexus-library-detail-placeholder",
          selection.size ? selection.size + " selecionado(s)." : "Nenhum recurso selecionado."));
      }
      return selection.size;
    },
    getSelectedResourceEntries: () => currentResources.filter(resource => selection.has(resourceKey(resource))).map(resource => {
      const key = resourceKey(resource);
      const card = [...container.querySelectorAll("[data-library-resource-key]")].find(item => item.dataset.libraryResourceKey === key);
      return { resource, shortcutId: card?.dataset.libraryShortcutId ?? "" };
    }),
    selectAllVisible: () => {
      selection.selectAll(currentResources.map(resourceKey));
      notifySelectionChanged();
      container.querySelectorAll("[data-library-resource]").forEach(item => {
        const key = item.closest("[data-library-resource-key]")?.dataset.libraryResourceKey;
        const active = Boolean(key && selection.has(key));
        item.classList.toggle("is-selected", active);
        item.setAttribute("aria-pressed", String(active));
      });
      if (selection.size) {
        detailRequestVersion++;
        detail.dataset.selectedProvider = "";
        detail.dataset.selectedResource = "";
        detail.replaceChildren(makeElement("p", "nexus-library-detail-placeholder", `${selection.size} selecionado(s).`));
      }
      return selection.size;
    }
  });
}
