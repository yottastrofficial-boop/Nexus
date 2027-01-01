import { DEFAULT_DESIGN_THEME, DESIGN_THEME_CHOICES } from "./design-constants.js";
import { THEME_TOKENS, LEGACY_NEXUS_DARK_PALETTE } from "./theme.js";
import { validateDesignCss, validateSheetUIComponentCss } from "./design-custom-css.js";
import { SHEET_UI_COMPONENTS, SHEET_UI_COMPONENT_RUNTIME_TYPES } from "./sheet-ui-components.js";
import { SYSTEM_UI_COMPONENTS } from "./system-ui-components.js";
import { validateSystemUIComponentCss } from "./system-ui-custom-css.js";
import { createEmptySystemUI, getSystemUIThemeTokens } from "./system-ui-resolver.js";
import { normalizeSystemUI } from "./system-ui-profile.js";

export const DESIGN_PROFILE_SCHEMA_VERSION = 8;
export const DESIGN_PROFILE_FORMAT = "NEXUS-DESIGN/8";
export const DESIGN_THEME_ENGINE_VERSION = 2;
export const DESIGN_THEME_PACKAGE_FORMAT = "NEXUS-THEME/1";
export const DESIGN_COMPONENT_CATEGORIES = Object.freeze({
  buttons: { label: "Botões e controles", description: "Ações, comandos e controles interativos." },
  panels: { label: "Painéis", description: "Painéis laterais, janelas e áreas de ferramentas." },
  containers: { label: "Containers e cartões", description: "Superfícies que agrupam informações e componentes." },
  highlights: { label: "Destaques e estados", description: "Seleção, foco, estados ativos e realces." },
  fields: { label: "Campos e entradas", description: "Campos de texto, seletores e áreas de edição." }
});
export const DESIGN_BORDER_STYLE_CHOICES = Object.freeze({
  solid: "Sólida", dashed: "Tracejada", dotted: "Pontilhada", none: "Sem borda"
});

export const DESIGN_PROFILE_PALETTE_KEYS = Object.freeze([
  "panel", "surface", "input", "border", "text", "muted", "hover",
  "scroll", "windowHeader", "windowContent", "menu", "placeholder",
  "resourceButton", "canvas", "card", "accent", "highlight", "button"
]);

export const DESIGN_FONT_CHOICES = Object.freeze({
  Inter: "Inter — padrão NEXUS",
  "system-ui": "Padrão do sistema",
  serif: "Serifada do sistema",
  monospace: "Monoespaçada do sistema"
});

export const DESIGN_DENSITY_CHOICES = Object.freeze({
  compact: "Compacta",
  comfortable: "Confortável",
  spacious: "Espaçosa"
});

export const DESIGN_RADIUS_CHOICES = Object.freeze({
  sharp: "Angular",
  soft: "Suave",
  rounded: "Arredondada"
});

export const DESIGN_CONTRAST_CHOICES = Object.freeze({
  normal: "Padrão",
  high: "Alto contraste"
});

const COLOR_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const clamp = (value, min, max, fallback) => {
  if (value === null || value === undefined || value === "") return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
};
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const normalizeColor = (value, fallback) => {
  const color = String(value ?? "").toLowerCase();
  if (!COLOR_PATTERN.test(color)) return fallback;
  return color.length === 4 ? "#" + [...color.slice(1)].map(channel => channel + channel).join("") : color;
};

// True when every stored field of a component category equals the given defaults (missing fields count as default).
function matchesComponentStyle(current, defaults) {
  return Object.entries(defaults).every(([field, value]) => {
    const stored = current[field];
    if (stored === undefined) return true;
    return typeof value === "string" ? String(stored).toLowerCase() === value : Number(stored) === value;
  });
}

function createDefaultComponentStyles(theme) {
  return {
    buttons: { background: theme.button, text: theme.text, border: theme.border, borderStyle: "solid", borderWidth: 1, radius: 6 },
    panels: { background: theme.surface, text: theme.text, border: theme.border, borderStyle: "solid", borderWidth: 1, radius: 8 },
    containers: { background: theme.card, text: theme.text, border: theme.border, borderStyle: "solid", borderWidth: 1, radius: 6 },
    highlights: { background: theme.highlight, text: theme.panel, border: theme.highlight, borderStyle: "solid", borderWidth: 1, radius: 6 },
    fields: { background: theme.input, text: theme.text, border: theme.border, borderStyle: "solid", borderWidth: 1, radius: 6 }
  };
}
export function createDefaultDesignProfile(themeId = DEFAULT_DESIGN_THEME) {
  const theme = THEME_TOKENS[themeId] ?? THEME_TOKENS[DEFAULT_DESIGN_THEME];
  const safeThemeId = Object.hasOwn(DESIGN_THEME_CHOICES, themeId) ? themeId : DEFAULT_DESIGN_THEME;
  return {
    schemaVersion: DESIGN_PROFILE_SCHEMA_VERSION,
    id: "active",
    name: DESIGN_THEME_CHOICES[safeThemeId],
    preset: safeThemeId,
    palette: Object.fromEntries(DESIGN_PROFILE_PALETTE_KEYS.map(key => [key, theme[key]])),
    components: createDefaultComponentStyles(theme),
    customCss: Object.fromEntries(Object.keys(DESIGN_COMPONENT_CATEGORIES).map(key => [key, ""])),
    componentStyles: Object.fromEntries(SHEET_UI_COMPONENT_RUNTIME_TYPES.map(type => [type, ""])),
    componentOptions: Object.fromEntries(SHEET_UI_COMPONENT_RUNTIME_TYPES.map(type => [type, { variant: "standard", size: "medium" }])),
    systemComponentStyles: Object.fromEntries(Object.keys(SYSTEM_UI_COMPONENTS).map(type => [type, ""])),
    systemComponentOptions: Object.fromEntries(Object.entries(SYSTEM_UI_COMPONENTS).map(([type, definition]) => [type, Object.fromEntries(Object.entries(definition.props ?? {}).filter(([, schema]) => schema.role === "behavior").map(([key, schema]) => [key, schema.default]))])), 
    systemUI: createEmptySystemUI(),
    typography: {
      family: theme.fontFamily ?? "Inter",
      baseSize: 13,
      secondarySize: 11,
      valueSize: 20,
      lineHeight: 1.45
    },
    layout: {
      density: theme.density ?? "comfortable",
      radius: theme.radius ?? "rounded",
      spacing: 1,
      controlHeight: 34
    },
    accessibility: {
      contrast: "normal",
      reducedMotion: false
    }
  };
}

/**
 * Applies a preset to the whole appearance profile.
 * Component-specific variants and CSS are explicit exceptions and can be preserved.
 */
export function applyDesignPreset(raw, themeId, { preserveComponentOverrides = true } = {}) {
  const current = normalizeDesignProfile(raw);
  const next = createDefaultDesignProfile(themeId);
  next.id = current.id;
  next.name = current.name;
  if (preserveComponentOverrides) {
    next.componentOptions = current.componentOptions;
    next.componentStyles = current.componentStyles;
    next.systemComponentOptions = current.systemComponentOptions;
    next.systemComponentStyles = current.systemComponentStyles;
    next.systemUI = current.systemUI;
  }
  return normalizeDesignProfile(next);
}

/** Restores only the global palette to the selected preset, preserving all other profile edits. */
export function restoreDesignPalette(raw) {
  const current = normalizeDesignProfile(raw);
  const defaults = createDefaultDesignProfile(current.preset);
  return normalizeDesignProfile({ ...current, palette: defaults.palette });
}

export function normalizeDesignProfile(raw, { fallbackPreset = DEFAULT_DESIGN_THEME } = {}) {
  const source = isRecord(raw) ? raw : {};
  const preset = Object.hasOwn(DESIGN_THEME_CHOICES, source.preset) ? source.preset : fallbackPreset;
  const defaults = createDefaultDesignProfile(preset);
  const sourceVersion = Number(source.schemaVersion ?? DESIGN_PROFILE_SCHEMA_VERSION);
  const legacyProfile = sourceVersion < 4;
  const paletteSource = !legacyProfile && isRecord(source.palette) ? source.palette : {};
  const typographySource = !legacyProfile && isRecord(source.typography) ? source.typography : {};
  const layoutSource = !legacyProfile && isRecord(source.layout) ? source.layout : {};
  const accessibilitySource = isRecord(source.accessibility) ? source.accessibility : {};
  const componentsSource = !legacyProfile && isRecord(source.components) ? source.components : {};
  const sourcePalette = Object.fromEntries(DESIGN_PROFILE_PALETTE_KEYS.map(key => [
    key, normalizeColor(paletteSource[key], defaults.palette[key])
  ]));
  // Perfil salvo com exatamente o padrão antigo do nexus-dark = nunca personalizado: recebe a identidade atual.
  // Qualquer cor diferente conta como personalização e o perfil é preservado como está.
  const usesLegacyDefault = preset === "nexus-dark" && !legacyProfile && isRecord(source.palette)
    && DESIGN_PROFILE_PALETTE_KEYS.every(key => sourcePalette[key] === LEGACY_NEXUS_DARK_PALETTE[key]);
  const palette = usesLegacyDefault ? { ...defaults.palette } : sourcePalette;
  const legacyComponents = usesLegacyDefault ? createDefaultComponentStyles(LEGACY_NEXUS_DARK_PALETTE) : null;
  const components = Object.fromEntries(Object.entries(DESIGN_COMPONENT_CATEGORIES).map(([key]) => {
    const fallback = defaults.components[key];
    let current = isRecord(componentsSource[key]) ? componentsSource[key] : {};
    if (legacyComponents && matchesComponentStyle(current, legacyComponents[key])) current = {};
    return [key, {
      background: normalizeColor(current.background, fallback.background),
      text: normalizeColor(current.text, fallback.text),
      border: normalizeColor(current.border, fallback.border),
      borderStyle: Object.hasOwn(DESIGN_BORDER_STYLE_CHOICES, current.borderStyle) ? current.borderStyle : fallback.borderStyle,
      borderWidth: clamp(current.borderWidth, 0, 4, fallback.borderWidth),
      radius: clamp(current.radius, 0, 18, fallback.radius)
    }];
  }));
  const cssSource = !legacyProfile && isRecord(source.customCss) ? source.customCss : {};
  const customCss = Object.fromEntries(Object.keys(DESIGN_COMPONENT_CATEGORIES).map(key => { const v = validateDesignCss(typeof cssSource[key] === "string" ? cssSource[key] : ""); return [key, v.valid ? v.css : ""]; }));
  const family = Object.hasOwn(DESIGN_FONT_CHOICES, typographySource.family)
    ? typographySource.family
    : defaults.typography.family;

  const profile = {
    schemaVersion: DESIGN_PROFILE_SCHEMA_VERSION,
    id: typeof source.id === "string" && /^[a-z0-9][a-z0-9_-]{0,47}$/i.test(source.id) ? source.id : "active",
    name: typeof source.name === "string" && source.name.trim()
      ? source.name.trim().slice(0, 64)
      : defaults.name,
    preset,
    palette,
    components,
    customCss,
    componentStyles: Object.fromEntries(SHEET_UI_COMPONENT_RUNTIME_TYPES.map(type => {
      const rawCss = sourceVersion >= 5 && isRecord(source.componentStyles) ? source.componentStyles[type] : "";
      const checked = validateSheetUIComponentCss(type, typeof rawCss === "string" ? rawCss : "");
      return [type, checked.valid ? checked.css : ""];
    })),
    componentOptions: Object.fromEntries(SHEET_UI_COMPONENT_RUNTIME_TYPES.map(type => {
      const rawOptions = sourceVersion >= 5 && isRecord(source.componentOptions) && isRecord(source.componentOptions[type])
        ? source.componentOptions[type] : {};
      return [type, {
        variant: ["standard", "outlined", "filled", "soft", "ghost"].includes(rawOptions.variant) ? rawOptions.variant : "standard",
        size: ["small", "medium", "large"].includes(rawOptions.size) ? rawOptions.size : "medium"
      }];
    })),
    systemComponentStyles: Object.fromEntries(Object.keys(SYSTEM_UI_COMPONENTS).map(type => {
      const rawCss = sourceVersion >= 6 && isRecord(source.systemComponentStyles) ? source.systemComponentStyles[type] : "";
      const checked = validateSystemUIComponentCss(type, typeof rawCss === "string" ? rawCss : "");
      return [type, checked.valid ? checked.css : ""];
    })),
    systemComponentOptions: Object.fromEntries(Object.entries(SYSTEM_UI_COMPONENTS).map(([type, definition]) => {
      const rawOptions = sourceVersion >= 6 && isRecord(source.systemComponentOptions) && isRecord(source.systemComponentOptions[type])
        ? source.systemComponentOptions[type] : {};
      const normalized = {};
      for (const [key, schema] of Object.entries(definition.props ?? {})) {
        if (schema.role !== "behavior") continue;
        const value = rawOptions[key];
        if (schema.type === "enum") normalized[key] = schema.values.includes(value) ? value : schema.default;
        else if (schema.type === "boolean") normalized[key] = typeof value === "boolean" ? value : schema.default;
        else if (schema.type === "number") normalized[key] = clamp(value, schema.min, schema.max, schema.default);
        else if (schema.type === "color") normalized[key] = normalizeColor(value, schema.default);
        else normalized[key] = typeof value === "string" ? value.slice(0, 160) : schema.default;
      }
      return [type, normalized];
    })),
    typography: {
      family,
      baseSize: clamp(typographySource.baseSize, 11, 18, defaults.typography.baseSize),
      secondarySize: clamp(typographySource.secondarySize, 9, 16, defaults.typography.secondarySize),
      valueSize: clamp(typographySource.valueSize, 14, 28, defaults.typography.valueSize),
      lineHeight: clamp(typographySource.lineHeight, 1.2, 1.8, defaults.typography.lineHeight)
    },
    layout: {
      density: Object.hasOwn(DESIGN_DENSITY_CHOICES, layoutSource.density) ? layoutSource.density : defaults.layout.density,
      radius: Object.hasOwn(DESIGN_RADIUS_CHOICES, layoutSource.radius) ? layoutSource.radius : defaults.layout.radius,
      spacing: clamp(layoutSource.spacing, 0.75, 1.5, defaults.layout.spacing),
      controlHeight: clamp(layoutSource.controlHeight, 28, 44, defaults.layout.controlHeight)
    },
    accessibility: {
      contrast: Object.hasOwn(DESIGN_CONTRAST_CHOICES, accessibilitySource.contrast) ? accessibilitySource.contrast : "normal",
      reducedMotion: accessibilitySource.reducedMotion === true
    }
  };
  profile.systemUI = normalizeSystemUI(source, { version: sourceVersion, options: source.systemComponentOptions }).systemUI;
  return profile;
}

/**
 * Pure migration report: normalizes any supported profile to schema 8 without touching the input.
 * Returns the migrated profile, the schema it came from and diagnostics about preserved/invalid data.
 */
export function migrateDesignProfile(raw, options = {}) {
  const source = isRecord(raw) ? raw : {};
  const fromVersion = Number(source.schemaVersion ?? DESIGN_PROFILE_SCHEMA_VERSION);
  const profile = normalizeDesignProfile(source, options);
  const { diagnostics } = normalizeSystemUI(source, { version: fromVersion, options: source.systemComponentOptions });
  return { profile, fromVersion, migrated: fromVersion < DESIGN_PROFILE_SCHEMA_VERSION, diagnostics };
}


function hexToRgb(color) {
  const hex = color.slice(1);
  const normalized = hex.length === 3 ? [...hex].map(char => char + char).join("") : hex;
  const value = Number.parseInt(normalized, 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

function luminance(color) {
  const rgb = hexToRgb(color);
  const channels = [rgb.r, rgb.g, rgb.b].map(value => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

export function getDesignProfileDiagnostics(raw) {
  const profile = normalizeDesignProfile(raw);
  const pairs = [
    ["Texto principal / painel", profile.palette.text, profile.palette.panel],
    ["Texto principal / superfície", profile.palette.text, profile.palette.surface],
    ["Texto secundário / painel", profile.palette.muted, profile.palette.panel],
    ["Texto / campo", profile.palette.text, profile.palette.input]
  ];
  const checks = pairs.map(([label, foreground, background]) => {
    const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
    const ratio = (values[0] + 0.05) / (values[1] + 0.05);
    return { label, ratio: Number(ratio.toFixed(2)), passes: ratio >= (profile.accessibility.contrast === "high" ? 7 : 4.5) };
  });
  return {
    checks,
    warnings: checks.filter(check => !check.passes).map(check => check.label + ": contraste " + check.ratio + ":1")
  };
}

export function exportDesignProfile(raw) {
  const profile = normalizeDesignProfile(raw);
  return JSON.stringify({ format: DESIGN_PROFILE_FORMAT, profile }, null, 2);
}

export function exportDesignTheme(raw) {
  const profile = normalizeDesignProfile(raw);
  return JSON.stringify({
    format: DESIGN_THEME_PACKAGE_FORMAT,
    engine: "NEXUS-UI",
    engineVersion: DESIGN_THEME_ENGINE_VERSION,
    name: profile.name,
    profile
  }, null, 2);
}

export function importDesignTheme(payload) {
  const source = typeof payload === "string" ? payload : JSON.stringify(payload);
  if (source.length > 640 * 1024) throw new RangeError("O tema externo excede o limite de 640 KB.");
  let parsed;
  try { parsed = JSON.parse(source); }
  catch { throw new TypeError("O pacote externo não contém JSON válido."); }
  if (!isRecord(parsed) || parsed.format !== DESIGN_THEME_PACKAGE_FORMAT || !isRecord(parsed.profile)) {
    throw new TypeError("Pacote de tema externo NEXUS inválido. Esperado NEXUS-THEME/1.");
  }
  const engineVersion = Number(parsed.engineVersion ?? 1);
  if (!Number.isInteger(engineVersion) || engineVersion < 1) throw new TypeError("Versão do motor visual NEXUS inválida.");
  if (engineVersion > DESIGN_THEME_ENGINE_VERSION) throw new RangeError("O tema exige uma versão mais recente do motor visual NEXUS.");
  const profile = normalizeDesignProfile({ ...parsed.profile, name: parsed.name ?? parsed.profile.name });
  const cssErrors = [];
  for (const [type, css] of Object.entries(parsed.profile.componentStyles ?? {})) {
    if (!Object.hasOwn(SHEET_UI_COMPONENTS, type)) {
      cssErrors.push("Componente desconhecido no tema: " + type);
      continue;
    }
    if (SHEET_UI_COMPONENTS[type].renderer !== "catalog") continue;
    const result = validateSheetUIComponentCss(type, css);
    if (!result.valid) cssErrors.push(type + ": " + result.error);
  }
  for (const [type, css] of Object.entries(parsed.profile.systemComponentStyles ?? {})) {
    if (!Object.hasOwn(SYSTEM_UI_COMPONENTS, type)) {
      cssErrors.push("Componente de interface desconhecido no tema: " + type);
      continue;
    }
    const result = validateSystemUIComponentCss(type, css);
    if (!result.valid) cssErrors.push("Interface " + type + ": " + result.error);
  }
  if (cssErrors.length) throw new TypeError("O tema contém estilos recusados: " + cssErrors.join("; "));
  return profile;
}

export function exportDesignThemeCss(raw) {
  const profile = normalizeDesignProfile(raw);
  const sheetBlocks = Object.entries(profile.componentStyles)
    .filter(([, css]) => css.trim())
    .map(([type, css]) => "@component " + type + " {\n" + css + "\n}");
  const systemBlocks = Object.entries(profile.systemComponentStyles)
    .filter(([, css]) => css.trim())
    .map(([type, css]) => "@system-component " + type + " {\n" + css + "\n}");
  return [...sheetBlocks, ...systemBlocks].join("\n\n") + "\n";
}

export function importDesignThemeCss(source, baseRaw = null) {
  const input = String(source ?? "");
  if (input.length > 640 * 1024) throw new RangeError("O CSS externo excede o limite de 640 KB.");
  const clean = input.replace(/\/\*[\s\S]*?\*\//g, "").trim();
  if (!clean) throw new TypeError("O arquivo CSS não contém blocos @component ou @system-component.");
  const profile = normalizeDesignProfile(baseRaw ?? createDefaultDesignProfile());
  const sheetStyles = { ...profile.componentStyles };
  const systemStyles = { ...profile.systemComponentStyles };
  const seen = new Set();
  let position = 0;
  while (position < clean.length) {
    while (/\s/.test(clean[position] ?? "")) position++;
    if (position >= clean.length) break;
    const header = /^@(component|system-component)\s+([a-z0-9-]+)\s*\{/i.exec(clean.slice(position));
    if (!header) throw new TypeError("Use somente blocos @component nome { ... } ou @system-component nome { ... } no CSS externo.");
    const domain = header[1].toLowerCase();
    const type = header[2].toLowerCase();
    const identity = domain + ":" + type;
    if (domain === "component" && !Object.hasOwn(SHEET_UI_COMPONENTS, type)) throw new TypeError("Componente desconhecido no CSS externo: " + type);
    if (domain === "system-component" && !Object.hasOwn(SYSTEM_UI_COMPONENTS, type)) throw new TypeError("Componente de interface desconhecido no CSS externo: " + type);
    if (seen.has(identity)) throw new TypeError("Bloco duplicado para o componente: " + type);
    seen.add(identity);
    const bodyStart = position + header[0].length;
    let depth = 1, cursor = bodyStart;
    while (cursor < clean.length && depth > 0) {
      if (clean[cursor] === "{") depth++;
      else if (clean[cursor] === "}") depth--;
      cursor++;
    }
    if (depth !== 0) throw new TypeError("Bloco @" + domain + " incompleto: " + type);
    const body = clean.slice(bodyStart, cursor - 1).trim();
    if (domain === "component") {
      const result = validateSheetUIComponentCss(type, body);
      if (!result.valid) throw new TypeError("CSS recusado para " + type + ": " + result.error);
      sheetStyles[type] = result.css;
    } else {
      const result = validateSystemUIComponentCss(type, body);
      if (!result.valid) throw new TypeError("CSS recusado para interface " + type + ": " + result.error);
      systemStyles[type] = result.css;
    }
    position = cursor;
  }
  return normalizeDesignProfile({
    ...profile,
    schemaVersion: DESIGN_PROFILE_SCHEMA_VERSION,
    componentStyles: sheetStyles,
    systemComponentStyles: systemStyles
  });
}

export function importDesignProfile(payload) {
  const source = typeof payload === "string" ? payload : JSON.stringify(payload);
  if (source.length > 64 * 1024) throw new RangeError("O perfil excede o limite de 64 KB.");
  let parsed;
  try { parsed = JSON.parse(source); }
  catch { throw new TypeError("O arquivo não contém JSON válido."); }
  if (!isRecord(parsed) || !["NEXUS-DESIGN/1", "NEXUS-DESIGN/2", "NEXUS-DESIGN/3", "NEXUS-DESIGN/4", "NEXUS-DESIGN/5", "NEXUS-DESIGN/6", "NEXUS-DESIGN/7", DESIGN_PROFILE_FORMAT].includes(parsed.format) || !isRecord(parsed.profile)) {
    throw new TypeError("Formato de perfil NEXUS inválido ou incompatível.");
  }
  if (Number(parsed.profile.schemaVersion ?? 1) > DESIGN_PROFILE_SCHEMA_VERSION) {
    throw new RangeError("O perfil foi criado por uma versão mais recente do NEXUS.");
  }
  return normalizeDesignProfile(parsed.profile);
}

export function profileToThemeLayout(raw) {
  const profile = normalizeDesignProfile(raw);
  const { palette, typography, layout, accessibility } = profile;
  return {
    theme: profile.preset,
    canvasColor: palette.canvas,
    cardColor: palette.card,
    accentColor: palette.accent,
    highlightColor: palette.highlight,
    buttonColor: palette.button,
    scrollColor: palette.scroll,
    windowHeaderColor: palette.windowHeader,
    windowContentColor: palette.windowContent,
    menuColor: palette.menu,
    placeholderColor: palette.placeholder,
    fontFamily: typography.family,
    fontSize: typography.baseSize,
    secondaryFontSize: typography.secondarySize,
    valueFontSize: typography.valueSize,
    lineHeight: typography.lineHeight,
    density: layout.density,
    radius: layout.radius,
    spacing: layout.spacing,
    controlHeight: layout.controlHeight,
    contrast: accessibility.contrast,
    reducedMotion: accessibility.reducedMotion,
    palette,
    components: profile.components,
    systemUITokens: getSystemUIThemeTokens(profile)
  };
}
