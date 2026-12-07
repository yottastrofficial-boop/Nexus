export const DEFAULT_LAYOUT = {
  id: "principal", name: "Principal", width: 800, height: 800,
  gridSize: 20, gridEnabled: true, snapEnabled: true, guidesEnabled: true, fontSize: 13, secondaryFontSize: 11, valueFontSize: 20,
  canvasColor: "#171f2a", cardColor: "#273443", accentColor: "#52647b", highlightColor: "#78b7e8", buttonColor: "#315b7d", theme: "nexus-dark", fontFamily: "Inter",
  components: [], links: []
};

const createColorTheme = ({ panel, surface, input, border, text, muted, hover, scroll, windowHeader, windowContent, menu, placeholder, resourceButton, canvas, card, accent, highlight, button }) => ({
  panel, surface, input, border, text, muted, hover, scroll, windowHeader, windowContent,
  menu, placeholder, resourceButton, canvas, card, accent, highlight, button
});

export const THEME_TOKENS = {
  "nexus-dark": createColorTheme({
    panel: "#182330", surface: "#202e3e", input: "#111b27", border: "#3c5067",
    text: "#e7edf5", muted: "#9aadc2", hover: "#2a3d52", scroll: "#111923",
    windowHeader: "#223246", windowContent: "#192431", menu: "#202f40",
    placeholder: "#91a6bd", resourceButton: "#315b7d", canvas: "#171f2a",
    card: "#273443", accent: "#52647b", highlight: "#78b7e8", button: "#315b7d"
  }),
  "color-red": createColorTheme({
    panel: "#251a21", surface: "#33232d", input: "#19131a", border: "#60404e",
    text: "#f4e9ed", muted: "#c1a5ae", hover: "#432b37", scroll: "#181219",
    windowHeader: "#3a2530", windowContent: "#251b23", menu: "#30212b",
    placeholder: "#b999a5", resourceButton: "#873f50", canvas: "#1b141b",
    card: "#35232e", accent: "#b85b6d", highlight: "#ef8995", button: "#873f50"
  }),
  "color-orange": createColorTheme({
    panel: "#271e18", surface: "#38291f", input: "#1b1511", border: "#68503c",
    text: "#f5ede5", muted: "#c9b19b", hover: "#493528", scroll: "#1a140f",
    windowHeader: "#403022", windowContent: "#281f19", menu: "#35271e",
    placeholder: "#bea58d", resourceButton: "#956039", canvas: "#1c1611",
    card: "#3a2a20", accent: "#c27b43", highlight: "#f0ad68", button: "#956039"
  }),
  "color-yellow": createColorTheme({
    panel: "#272416", surface: "#39331f", input: "#1b1910", border: "#655b37",
    text: "#f5f0df", muted: "#c8bd94", hover: "#494329", scroll: "#19170e",
    windowHeader: "#40391f", windowContent: "#282516", menu: "#35301e",
    placeholder: "#b9ad82", resourceButton: "#88722f", canvas: "#1d1b11",
    card: "#3b3420", accent: "#b59a43", highlight: "#e8cf78", button: "#88722f"
  }),
  "color-green": createColorTheme({
    panel: "#18231f", surface: "#22332c", input: "#111a16", border: "#3d5c4e",
    text: "#e7f2eb", muted: "#9eb9a9", hover: "#2d463a", scroll: "#101914",
    windowHeader: "#263a30", windowContent: "#19251f", menu: "#223229",
    placeholder: "#91ad9c", resourceButton: "#356c50", canvas: "#141e19",
    card: "#26392f", accent: "#4c936d", highlight: "#8acba2", button: "#356c50"
  }),
  "color-blue": createColorTheme({
    panel: "#18212b", surface: "#223143", input: "#111923", border: "#3d5873",
    text: "#e8f0f8", muted: "#a2b7cc", hover: "#2d4259", scroll: "#101722",
    windowHeader: "#26394e", windowContent: "#19232e", menu: "#223144",
    placeholder: "#94abc2", resourceButton: "#356b9b", canvas: "#141d28",
    card: "#26374a", accent: "#4b86bd", highlight: "#85bff0", button: "#356b9b"
  }),
  "color-indigo": createColorTheme({
    panel: "#1d1c2b", surface: "#2b2940", input: "#141321", border: "#4b496e",
    text: "#eeedfa", muted: "#b0aed0", hover: "#393653", scroll: "#12111e",
    windowHeader: "#302d49", windowContent: "#1e1d2e", menu: "#29273d",
    placeholder: "#a5a2c8", resourceButton: "#514b91", canvas: "#171624",
    card: "#2d2b43", accent: "#7770c5", highlight: "#aaa5f0", button: "#514b91"
  }),
  "color-violet": createColorTheme({
    panel: "#231b2a", surface: "#33263d", input: "#19131f", border: "#60476e",
    text: "#f2eaf7", muted: "#c1a8cd", hover: "#44304f", scroll: "#17111c",
    windowHeader: "#392944", windowContent: "#241c2c", menu: "#30243a",
    placeholder: "#b69bc2", resourceButton: "#764b91", canvas: "#1a1420",
    card: "#35283f", accent: "#9867b4", highlight: "#c69be0", button: "#764b91"
  }),
  "style-medieval": {
    panel: "#2b2118", surface: "#3c2e20", input: "#201811", border: "#80613a",
    text: "#f4e6c9", muted: "#c5b18a", hover: "#4b3927", scroll: "#1a140e",
    windowHeader: "#45311f", windowContent: "#2b2118", menu: "#38291d",
    placeholder: "#b59a70", resourceButton: "#80572d", canvas: "#20180f",
    card: "#3b2c1e", accent: "#9a7440", highlight: "#d8b36a", button: "#80572d",
    fontFamily: "serif", radius: "soft"
  },
  "style-cosmic-horror": {
    panel: "#17211f", surface: "#202e2a", input: "#0f1715", border: "#3d5a4e",
    text: "#dce9df", muted: "#91aa9a", hover: "#2b4038", scroll: "#0d1412",
    windowHeader: "#263a32", windowContent: "#182320", menu: "#202f29",
    placeholder: "#8da697", resourceButton: "#315e49", canvas: "#111a17",
    card: "#24352d", accent: "#527d62", highlight: "#91b89a", button: "#315e49",
    fontFamily: "Inter", radius: "soft"
  },
  "style-hero": {
    panel: "#281b20", surface: "#38242b", input: "#1b1318", border: "#69404b",
    text: "#f7ecee", muted: "#c9a7ad", hover: "#4b2d37", scroll: "#191116",
    windowHeader: "#40262e", windowContent: "#291c22", menu: "#35232b",
    placeholder: "#c09ba3", resourceButton: "#a83f4e", canvas: "#1c1419",
    card: "#3b252e", accent: "#d34f5e", highlight: "#f17b83", button: "#a83f4e",
    fontFamily: "Inter", radius: "rounded"
  },
  "style-cyberpunk": {
    panel: "#101d2b", surface: "#172b3d", input: "#0a1520", border: "#28566d",
    text: "#e4f5fb", muted: "#8fb9c9", hover: "#203e54", scroll: "#09131d",
    windowHeader: "#173247", windowContent: "#101f2d", menu: "#172d40",
    placeholder: "#83adbf", resourceButton: "#126b91", canvas: "#0b1722",
    card: "#1a3043", accent: "#16a0c7", highlight: "#57d8f2", button: "#126b91",
    fontFamily: "Inter", radius: "sharp"
  }
};

export const THEME_PALETTES = Object.fromEntries(Object.entries(THEME_TOKENS).map(([id, theme]) => [id, {
  canvasColor: theme.canvas, cardColor: theme.card, accentColor: theme.accent,
  highlightColor: theme.highlight, buttonColor: theme.button, scrollColor: theme.scroll,
  windowHeaderColor: theme.windowHeader, windowContentColor: theme.windowContent,
  menuColor: theme.menu, placeholderColor: theme.placeholder
}]));

export const applyThemeTokens = (element, layout = {}, beforeApply = null) => {
  if (!element?.style) return;
  const theme = THEME_TOKENS[layout.theme] ?? THEME_TOKENS["nexus-dark"];
  const allowedFonts = new Set(["Inter", "system-ui", "serif", "monospace"]);
  const fallbackFont = theme.fontFamily ?? "Inter";
  const requestedFont = String(layout.fontFamily ?? fallbackFont);
  const fontFamily = allowedFonts.has(requestedFont) ? requestedFont : fallbackFont;
  const safeNumber = (value, min, max, fallback) => {
    if (value === null || value === undefined || value === "") return fallback;
    const number = Number(value);
    return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
  };
  const fontFamilyToken = ["monospace", "serif", "sans-serif", "system-ui", "cursive", "fantasy"].includes(fontFamily) ? fontFamily : `"${fontFamily}"`;
  const palette = layout.palette && typeof layout.palette === "object" ? layout.palette : {};
  const safeColor = (value, fallback) => {
    const candidate = String(value ?? "").toLowerCase();
    if (!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/.test(candidate)) return fallback;
    return candidate.length === 4 ? "#" + [...candidate.slice(1)].map(channel => channel + channel).join("") : candidate;
  };
  const color = (key, fallback) => safeColor(palette[key], fallback);
  const layoutColors = {
    card: safeColor(layout.cardColor, color("card", theme.card)),
    accent: safeColor(layout.accentColor, color("accent", theme.accent)),
    highlight: safeColor(layout.highlightColor, color("highlight", theme.highlight)),
    button: safeColor(layout.buttonColor, color("button", theme.button)),
    scroll: safeColor(layout.scrollColor, color("scroll", theme.scroll)),
    windowHeader: safeColor(layout.windowHeaderColor, color("windowHeader", theme.windowHeader)),
    windowContent: safeColor(layout.windowContentColor, color("windowContent", theme.windowContent)),
    menu: safeColor(layout.menuColor, color("menu", theme.menu)),
    placeholder: safeColor(layout.placeholderColor, color("placeholder", theme.placeholder))
  };
  const containerStyle = layout.components?.containers && typeof layout.components.containers === "object"
    ? layout.components.containers
    : {};
  const fallbackCard = `color-mix(in srgb, ${layoutColors.card} 68%, ${theme.panel} 32%)`;
  const componentCardBackground = safeColor(containerStyle.background, theme.surface ?? fallbackCard);
  const componentCardText = safeColor(containerStyle.text, theme.text);
  const componentCardBorder = safeColor(containerStyle.border, `color-mix(in srgb, ${theme.border} 72%, ${theme.surface} 28%)`);
  const componentCardRadius = safeNumber(containerStyle.radius, 0, 18, 7);
  const componentCardBorderWidth = safeNumber(containerStyle.borderWidth, 0, 4, 1);
  const componentCardBorderStyle = ["solid", "dashed", "dotted", "none"].includes(containerStyle.borderStyle)
    ? containerStyle.borderStyle
    : "solid";
  const values = {
    "--nexus-panel-bg": theme.panel,
    "--nexus-panel-card": layoutColors.card,
    "--nexus-component-card-bg": componentCardBackground,
    "--nexus-component-card-text": componentCardText,
    "--nexus-component-card-border": componentCardBorder,
    "--nexus-component-card-border-width": `${componentCardBorderWidth}px`,
    "--nexus-component-card-border-style": componentCardBorderStyle,
    "--nexus-component-card-radius": `${componentCardRadius}px`,
    "--nexus-component-card-shadow": "0 2px 7px rgba(0, 0, 0, .22)",
    "--nexus-component-heading-bg": `color-mix(in srgb, ${componentCardBackground} 90%, ${layoutColors.accent} 10%)`,
    "--nexus-component-heading-text": componentCardText,
    "--nexus-component-heading-border": `color-mix(in srgb, ${componentCardBorder} 72%, ${layoutColors.accent} 28%)`,
    "--nexus-component-card-hover": `color-mix(in srgb, ${componentCardBackground} 92%, ${layoutColors.highlight} 8%)`,
    "--nexus-panel-accent": layoutColors.accent,
    "--nexus-canvas-scroll-bg": layoutColors.scroll,
    "--nexus-window-header-bg": layoutColors.windowHeader,
    "--nexus-window-content-bg": layoutColors.windowContent,
    "--nexus-button-bg": layoutColors.button,
    "--nexus-button-hover-bg": `color-mix(in srgb, ${color("button", layoutColors.button)} 82%, ${color("text", theme.text)})`,
    "--nexus-button-active-bg": `color-mix(in srgb, ${color("button", layoutColors.button)} 72%, ${color("highlight", layoutColors.highlight)})`,
    "--nexus-button-active-border": color("highlight", layoutColors.highlight),
    "--nexus-button-active-text": color("text", theme.text),
    "--nexus-button-active": color("highlight", layoutColors.highlight),
    "--nexus-panel-surface": theme.surface,
    "--nexus-panel-input": theme.input,
    "--nexus-panel-border": theme.border,
    "--nexus-panel-text": theme.text,
    "--nexus-panel-muted": theme.muted,
    "--nexus-panel-hover": theme.hover,
    "--nexus-scroll-bg": layoutColors.scroll,
    "--nexus-scroll-thumb": layoutColors.accent,
    "--nexus-scrollbar-track": layoutColors.scroll,
    "--nexus-scrollbar-thumb": layoutColors.accent,
    "--nexus-scrollbar-thumb-hover": layoutColors.highlight,
    "--nexus-surface-raised": layoutColors.card,
    "--nexus-surface-sunken": theme.input,
    "--nexus-border-subtle": `color-mix(in srgb, ${color("border", theme.border)} 58%, transparent)`,
    "--nexus-border-strong": layoutColors.accent,
    "--nexus-text-primary": theme.text,
    "--nexus-text-secondary": theme.muted,
    "--nexus-text-disabled": `color-mix(in srgb, ${color("muted", theme.muted)} 58%, transparent)`,
    "--nexus-focus-ring": color("highlight", layoutColors.highlight),
    "--nexus-field-bg": theme.input,
    "--nexus-field-text": theme.text,
    "--nexus-field-border": theme.border,
    "--nexus-field-focus": color("highlight", layoutColors.highlight),
    "--nexus-button-primary": layoutColors.button,
    "--nexus-button-secondary-bg": theme.surface,
    "--nexus-button-secondary-border": theme.border,
    "--nexus-button-secondary-text": theme.text,
    "--nexus-button-primary-hover": `color-mix(in srgb, ${color("button", layoutColors.button)} 82%, ${color("text", theme.text)})`,
    "--nexus-button-primary-text": color("text", theme.text),
    "--nexus-state-success": "#79c99a",
    "--nexus-state-warning": "#e6bd68",
    "--nexus-state-danger": "#e58a8a",
    "--nexus-state-info": "#83bce8",
    "--nexus-resource-button": theme.resourceButton,
    "--nexus-window-header": layoutColors.windowHeader,
    "--nexus-window-content": layoutColors.windowContent,
    "--nexus-menu-bg": layoutColors.menu,
    "--nexus-placeholder-color": layoutColors.placeholder,
    "--nexus-canvas-color": safeColor(layout.canvasColor, color("canvas", theme.canvas)),
    "--nexus-card-color": layoutColors.card,
    "--nexus-accent-color": layoutColors.accent,
    "--nexus-highlight-color": layoutColors.highlight,
    "--nexus-button-color": layoutColors.button,
    "--nexus-font-family": `${fontFamilyToken}, sans-serif`,
    "--nexus-control-bg": theme.input, "--nexus-control-text": theme.text,
    "--nexus-control-border": theme.border, "--nexus-control-hover": theme.hover,
    "--nexus-tab-bg": color("panel", theme.panel), "--nexus-tab-active": color("accent", theme.accent),
    "--nexus-header-text": color("text", theme.text), "--nexus-card-border": theme.border,
    "--nexus-card-shadow": layout.theme === "style-cyberpunk" ? "0 0 14px #16a0c733" : "0 2px 8px #0003",
    "--nexus-nav-bg": theme.panel, "--nexus-nav-hover": theme.hover,
    "--nexus-menu-border": theme.border,
    "--nexus-button-hover": color("hover", theme.hover),
    "--nexus-radius-small": layout.theme === "style-cyberpunk" ? "2px" : layout.theme === "style-medieval" || layout.theme === "style-cosmic-horror" ? "5px" : "6px",
    "--nexus-radius-panel": layout.theme === "style-cyberpunk" ? "3px" : "8px",
    "--nexus-spacing-unit": layout.theme === "style-cyberpunk" ? "7px" : "8px",
    "--nexus-font-ui": `${fontFamilyToken}, sans-serif`,
    "--nexus-font-data": "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
    "--nexus-font-code": "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
    "--nexus-button-border": color("accent", layout.accentColor ?? theme.border),
    "--nexus-button-text": color("text", theme.text),
    "--nexus-navigation-bg": color("panel", theme.panel),
    "--nexus-navigation-active": color("accent", theme.accent),
    "--nexus-input-focus": color("highlight", theme.highlight),
    "--nexus-scroll-track": theme.scroll,
    "--nexus-scroll-handle": theme.accent,
    "--nexus-font-size": `${safeNumber(layout.fontSize, 11, 18, 13)}px`,
    "--nexus-secondary-font-size": `${safeNumber(layout.secondaryFontSize, 9, 16, 11)}px`,
    "--nexus-value-font-size": `${safeNumber(layout.valueFontSize, 14, 28, 20)}px`,
    "--nexus-space-1": "4px",
    "--nexus-space-2": "8px",
    "--nexus-space-3": "12px",
    "--nexus-space-4": "16px",
    "--nexus-control-height": "34px",
    "--nexus-line-height": "1.45",
    "--nexus-foundry-sidebar-bg": theme.panel,
    "--nexus-foundry-sidebar-surface": theme.surface,
    "--nexus-foundry-sidebar-input": theme.input,
    "--nexus-foundry-sidebar-border": theme.border,
    "--nexus-foundry-sidebar-text": theme.text,
    "--nexus-foundry-sidebar-muted": theme.muted,
    "--nexus-foundry-sidebar-hover": theme.hover,
    "--nexus-foundry-sidebar-active": theme.accent,
    "--nexus-foundry-directory-bg": theme.panel,
    "--nexus-foundry-directory-item-bg": theme.surface,
    "--nexus-foundry-directory-item-border": theme.border,
    "--nexus-foundry-directory-item-hover": theme.hover,
    "--nexus-foundry-directory-folder-bg": theme.panel,
    "--nexus-foundry-directory-search-bg": theme.input,
    "--nexus-foundry-navigation-bg": theme.panel,
    "--nexus-foundry-navigation-active": theme.accent,
    "--nexus-foundry-application-bg": theme.windowContent,
    "--nexus-foundry-application-header": theme.windowHeader,
    "--nexus-foundry-application-border": theme.border,
    "--nexus-foundry-control-bg": theme.input,
    "--nexus-foundry-control-border": theme.border,
    "--nexus-foundry-control-hover": theme.hover
  };
  const paletteTokens = {
    "--nexus-panel-bg": "panel",
    "--nexus-panel-card": "card",
    "--nexus-panel-accent": "accent",
    "--nexus-canvas-scroll-bg": "scroll",
    "--nexus-window-header-bg": "windowHeader",
    "--nexus-window-content-bg": "windowContent",
    "--nexus-button-bg": "button",
    "--nexus-panel-surface": "surface",
    "--nexus-panel-input": "input",
    "--nexus-panel-border": "border",
    "--nexus-panel-text": "text",
    "--nexus-panel-muted": "muted",
    "--nexus-panel-hover": "hover",
    "--nexus-scroll-bg": "scroll",
    "--nexus-scroll-thumb": "accent",
    "--nexus-scrollbar-track": "scroll",
    "--nexus-scrollbar-thumb": "accent",
    "--nexus-scrollbar-thumb-hover": "highlight",
    "--nexus-surface-raised": "card",
    "--nexus-surface-sunken": "input",
    "--nexus-border-strong": "border",
    "--nexus-text-primary": "text",
    "--nexus-text-secondary": "muted",
    "--nexus-field-bg": "input",
    "--nexus-field-text": "text",
    "--nexus-field-border": "border",
    "--nexus-field-focus": "highlight",
    "--nexus-resource-button": "resourceButton",
    "--nexus-window-header": "windowHeader",
    "--nexus-window-content": "windowContent",
    "--nexus-menu-bg": "menu",
    "--nexus-placeholder-color": "placeholder",
    "--nexus-canvas-color": "canvas",
    "--nexus-card-color": "card",
    "--nexus-accent-color": "accent",
    "--nexus-highlight-color": "highlight",
    "--nexus-button-color": "button",
    "--nexus-control-bg": "input",
    "--nexus-control-text": "text",
    "--nexus-control-border": "border",
    "--nexus-control-hover": "hover",
    "--nexus-tab-bg": "panel",
    "--nexus-tab-active": "accent",
    "--nexus-header-text": "text",
    "--nexus-card-border": "border",
    "--nexus-nav-bg": "panel",
    "--nexus-nav-hover": "hover",
    "--nexus-menu-border": "border",
    "--nexus-button-text": "text",
    "--nexus-button-secondary-bg": "surface",
    "--nexus-button-secondary-border": "border",
    "--nexus-button-secondary-text": "text",
    "--nexus-button-hover": "hover",
    "--nexus-navigation-bg": "panel",
    "--nexus-navigation-active": "accent",
    "--nexus-input-focus": "highlight",
    "--nexus-scroll-track": "scroll",
    "--nexus-scroll-handle": "accent",
    "--nexus-foundry-sidebar-bg": "panel",
    "--nexus-foundry-sidebar-surface": "surface",
    "--nexus-foundry-sidebar-input": "input",
    "--nexus-foundry-sidebar-border": "border",
    "--nexus-foundry-sidebar-text": "text",
    "--nexus-foundry-sidebar-muted": "muted",
    "--nexus-foundry-sidebar-hover": "hover",
    "--nexus-foundry-sidebar-active": "accent",
    "--nexus-foundry-directory-bg": "panel",
    "--nexus-foundry-directory-item-bg": "surface",
    "--nexus-foundry-directory-item-border": "border",
    "--nexus-foundry-directory-item-hover": "hover",
    "--nexus-foundry-directory-folder-bg": "panel",
    "--nexus-foundry-directory-search-bg": "input",
    "--nexus-foundry-navigation-bg": "panel",
    "--nexus-foundry-navigation-active": "accent",
    "--nexus-foundry-application-bg": "windowContent",
    "--nexus-foundry-application-header": "windowHeader",
    "--nexus-foundry-application-border": "border",
    "--nexus-foundry-control-bg": "input",
    "--nexus-foundry-control-border": "border",
    "--nexus-foundry-control-hover": "hover"
  };
  for (const [token, key] of Object.entries(paletteTokens)) {
    const value = color(key, null);
    if (value) values[token] = value;
  }

  const componentDefaults = {
    buttons: { background: layoutColors.button, text: theme.text, border: theme.border, borderStyle: "solid", borderWidth: 1, radius: 6 },
    panels: { background: theme.surface, text: theme.text, border: theme.border, borderStyle: "solid", borderWidth: 1, radius: 8 },
    containers: { background: layoutColors.card, text: theme.text, border: theme.border, borderStyle: "solid", borderWidth: 1, radius: 6 },
    highlights: { background: layoutColors.highlight, text: theme.panel, border: layoutColors.highlight, borderStyle: "solid", borderWidth: 1, radius: 6 },
    fields: { background: theme.input, text: theme.text, border: theme.border, borderStyle: "solid", borderWidth: 1, radius: 6 }
  };
  const componentStyles = layout.components && typeof layout.components === "object" ? layout.components : {};
  for (const [category, fallback] of Object.entries(componentDefaults)) {
    const current = componentStyles[category] && typeof componentStyles[category] === "object" ? componentStyles[category] : {};
    const borderStyle = ["solid", "dashed", "dotted", "none"].includes(current.borderStyle) ? current.borderStyle : fallback.borderStyle;
    values[`--nexus-component-${category}-background`] = safeColor(current.background, fallback.background);
    values[`--nexus-component-${category}-text`] = safeColor(current.text, fallback.text);
    values[`--nexus-component-${category}-border`] = safeColor(current.border, fallback.border);
    values[`--nexus-component-${category}-border-style`] = borderStyle;
    values[`--nexus-component-${category}-border-width`] = `${safeNumber(current.borderWidth, 0, 4, fallback.borderWidth)}px`;
    values[`--nexus-component-${category}-radius`] = `${safeNumber(current.radius, 0, 18, fallback.radius)}px`;
  }
  const density = layout.density === "compact" ? 0.88 : layout.density === "spacious" ? 1.14 : 1;
  const spacing = safeNumber(layout.spacing, 0.75, 1.5, 1) * density;
  const radius = layout.radius === "sharp" ? 0 : layout.radius === "soft" ? 5 : 9;
  const controlHeight = safeNumber(layout.controlHeight, 28, 44, 34);
  values["--nexus-density-scale"] = String(density);
  values["--nexus-radius-small"] = `${radius}px`;
  values["--nexus-radius-panel"] = `${Math.max(0, radius - 1)}px`;
  values["--nexus-spacing-unit"] = `${8 * spacing}px`;
  values["--nexus-space-1"] = `${4 * spacing}px`;
  values["--nexus-space-2"] = `${8 * spacing}px`;
  values["--nexus-space-3"] = `${12 * spacing}px`;
  values["--nexus-space-4"] = `${16 * spacing}px`;
  values["--nexus-control-height"] = `${controlHeight}px`;
  values["--nexus-line-height"] = String(safeNumber(layout.lineHeight, 1.2, 1.8, 1.45));
  values["--nexus-contrast-border-width"] = layout.contrast === "high" ? "2px" : "1px";
  values["--nexus-contrast-outline-width"] = layout.contrast === "high" ? "3px" : "2px";
  values["--nexus-motion-duration"] = layout.reducedMotion ? "0ms" : "140ms";
  values["--nexus-theme-id"] = layout.theme ?? "nexus-dark";
  if (typeof beforeApply === "function") beforeApply(values);
  for (const [key, value] of Object.entries(values)) element.style.setProperty(key, value);
  element.dataset.theme = layout.theme ?? "nexus-dark";
  return Object.keys(values);
};

// ---------------------------------------------------------------------------
// Sheet-local theme scope
//
// The global Design System writes its tokens on <html>. A sheet layout also
// stores a theme and palette, and used to write them inline on the sheet
// elements, which silently shadowed the global profile. The helpers below make
// the precedence explicit: a sheet writes its own tokens only when its layout
// was deliberately customized AND the campaign policy allows local overrides.
// Otherwise it writes nothing and inherits the global profile live.
// ---------------------------------------------------------------------------
const LOCAL_COLOR_TOKENS = [
  ["--nexus-canvas-color", "canvasColor", "#171f2a"],
  ["--nexus-card-color", "cardColor", "#273443"],
  ["--nexus-accent-color", "accentColor", "#52647b"],
  ["--nexus-highlight-color", "highlightColor", "#78b7e8"],
  ["--nexus-button-color", "buttonColor", "#315b7d"]
];
const LOCAL_WINDOW_TOKENS = ["--nexus-window-accent", "--nexus-font-family"];
const scopedTokenKeys = new WeakMap();
const sameColor = (left, right) => String(left ?? "").toLowerCase() === String(right ?? "").toLowerCase();

/** True when a layout carries a deliberate local appearance (not just the saved defaults). */
export const isLayoutThemeCustomized = (layout = {}) => {
  if (layout.customThemeId) return true;
  const themeId = layout.theme ?? "nexus-dark";
  // Unknown IDs belong to the retired preset catalog (for example "linux" and
  // "pixel-art"). Keep their stored values for migration, but do not let stale
  // palette overrides mask the active Design System profile.
  if (!Object.hasOwn(THEME_TOKENS, themeId)) return false;
  if (themeId !== "nexus-dark") return true;
  const palette = THEME_PALETTES[themeId] ?? {};
  if (Object.entries(palette).some(([key, value]) => layout[key] != null && !sameColor(layout[key], value))) return true;
  const defaultFont = THEME_TOKENS[themeId]?.fontFamily ?? "Inter";
  return layout.fontFamily != null && layout.fontFamily !== defaultFont;
};

const resolveGlobalDesign = ({ design = globalThis.game?.nexus?.design, root = globalThis.document?.documentElement } = {}) => {
  if (!root?.classList?.contains?.("nexus-design-system")) return null;
  try { return design?.getEffectiveTheme?.() ?? null; } catch { return null; }
};

/** Whether a sheet should write its own theme tokens instead of inheriting the global profile. */
export const shouldUseLocalTheme = (layout = {}, environment = {}) => {
  const effective = resolveGlobalDesign(environment);
  if (!effective) return true; // Design System inactive: keep the legacy per-sheet behavior.
  if (effective.allowPlayerOverrides === false) return false; // Campaign policy forces the global theme.
  return isLayoutThemeCustomized(layout);
};

/**
 * Applies (or clears) the sheet-local theme on one element.
 * options.base: write the full token set; colors: legacy color shortcuts;
 * windowTokens: window accent and font family for the application element.
 */
export const applyScopedTheme = (element, layout = {}, options = {}, environment = {}) => {
  if (!element?.style) return [];
  const { base = true, colors = false, windowTokens = false } = options;
  const previous = scopedTokenKeys.get(element) ?? [];
  if (shouldUseLocalTheme(layout, environment)) {
    const keys = new Set(base ? (applyThemeTokens(element, layout) ?? []) : []);
    if (colors) for (const [token, key, fallback] of LOCAL_COLOR_TOKENS) {
      element.style.setProperty(token, layout[key] ?? fallback);
      keys.add(token);
    }
    if (windowTokens) {
      element.style.setProperty("--nexus-window-accent", layout.accentColor ?? "#52647b");
      element.style.setProperty("--nexus-font-family", `"${layout.fontFamily ?? "Inter"}", sans-serif`);
      LOCAL_WINDOW_TOKENS.forEach(token => keys.add(token));
    }
    // Calls with different options share one element; remember every token we ever wrote
    // so a later switch to the global profile can clear all of them.
    scopedTokenKeys.set(element, [...new Set([...previous, ...keys])]);
    return [...keys];
  }
  const tokens = new Set([...previous, ...LOCAL_COLOR_TOKENS.map(([token]) => token), ...LOCAL_WINDOW_TOKENS]);
  for (const token of tokens) element.style.removeProperty(token);
  scopedTokenKeys.delete(element);
  const effective = resolveGlobalDesign(environment);
  // The window frame derives its accent from this token; point it at the global profile.
  if (windowTokens) element.style.setProperty("--nexus-window-accent", "var(--nexus-panel-accent)");
  // Legacy [data-theme] selectors (light canvas text) must follow the global preset.
  if (element.dataset && effective?.theme) element.dataset.theme = effective.theme;
  return [];
};
