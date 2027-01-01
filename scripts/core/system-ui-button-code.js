/**
 * Generates a portable Button example from the exact appearance cascade used by NEXUS.
 * The HTML uses the system's public data attributes; the CSS is self-contained.
 */
import { getSystemUIComponent, resolveSystemUIButtonStructure } from "./system-ui-components.js";
import { getSystemUIGlobalTokens, resolveSystemUIComponent } from "./system-ui-resolver.js";
import { compileSystemUIScopedCss, validateSystemUIComponentCss } from "./system-ui-custom-css.js";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);


const COLORS = Object.freeze({
  primary: "var(--nexus-highlight-color, #68c5d8)",
  secondary: "var(--nexus-button-color, #2b3743)",
  success: "var(--nexus-state-success, #3d9b78)",
  warning: "var(--nexus-state-warning, #c58a38)",
  error: "var(--nexus-state-danger, #c45b62)",
  inherit: "currentColor"
});

const SIZE = Object.freeze({
  small: { height: 28, padding: "0 10px", fontSize: "0.875rem" },
  medium: { height: 34, padding: "0 14px", fontSize: "1rem" },
  large: { height: 42, padding: "0 18px", fontSize: "1.075rem" }
});

function resolveButtonOptions(profile) {
  const definition = getSystemUIComponent("button");
  if (!definition) throw new Error("O componente Button não existe no catálogo NEXUS.");
  const stored = profile?.systemComponentOptions?.button ?? {};
  const legacy = Object.fromEntries(Object.entries(definition.props).map(([key, schema]) => [
    key, Object.hasOwn(stored, key) ? stored[key] : schema.default
  ]));
  const resolved = resolveSystemUIComponent(profile?.systemUI, "button", {
    variant: legacy.variant,
    globals: getSystemUIGlobalTokens(profile)
  });
  return { ...legacy, ...(resolved?.values ?? {}) };
}

const BUTTON_NOTE = "O HTML usa os atributos públicos do componente NEXUS. O CSS gerado inclui os valores visuais efetivos deste perfil.";

export function generateSystemUIButtonCode(profile) {
  const options = resolveButtonOptions(profile);
  const variant = ["text", "contained", "outlined"].includes(options.variant) ? options.variant : "contained";
  const size = SIZE[options.size] ? options.size : "medium";
  const color = Object.hasOwn(COLORS, options.color) ? options.color : "primary";
  const customColor = /^#[0-9a-f]{6}$/i.test(String(options.customColor ?? "")) ? options.customColor : null;
  const accent = options.color === "custom" && customColor ? customColor : COLORS[color];
  const radius = Number.isFinite(Number(options.borderRadius)) ? Math.max(0, Math.min(32, Number(options.borderRadius))) : 8;
  const minWidth = Number.isFinite(Number(options.minWidth)) ? Math.max(0, Math.min(600, Number(options.minWidth))) : 0;
  const minHeight = Number.isFinite(Number(options.minHeight)) ? Math.max(24, Math.min(96, Number(options.minHeight))) : SIZE[size].height;
  const structure = resolveSystemUIButtonStructure(options);
  const label = "Executar ação";
  const leading = escapeHtml(options.startIcon);
  const trailing = escapeHtml(options.endIcon);
  const disabled = options.disabled === true || options.loading === true;
  const loading = options.loading === true;

  const html = [
    '<button type="button" class="nexus-demo-button"',
    '  data-nexus-system-ui="button"',
    `  data-variant="${variant}" data-size="${size}" data-color="${options.color === "custom" && customColor ? "custom" : color}"${options.container && options.container !== "auto" ? ` data-container="${options.container}"` : ""}${options.border && options.border !== "auto" ? ` data-border="${options.border}"` : ""}`,
    `  data-state="${loading ? "loading" : disabled ? "disabled" : "default"}"`,
    `  data-disable-elevation="${options.disableElevation === true}" data-disable-ripple="${options.disableRipple === true}"`,
    `  aria-label="${escapeHtml(label)}"${disabled ? " disabled" : ""}${loading ? ' aria-busy="true"' : ""}`,
    ">",
    leading ? `  <span data-nexus-ui-slot="leading-icon" aria-hidden="true">${leading}</span>` : "",
    `  <span data-nexus-ui-slot="label">${escapeHtml(loading ? "Carregando…" : label)}</span>`,
    trailing ? `  <span data-nexus-ui-slot="trailing-icon" aria-hidden="true">${trailing}</span>` : "",
    "</button>"
  ].filter(Boolean).join("\n");

  const css = [
    ".nexus-demo-button {",
    "  display: inline-flex;",
    "  align-items: center;",
    "  justify-content: center;",
    "  gap: 8px;",
    `  min-width: ${minWidth}px;`,
    `  min-height: ${minHeight}px;`,
    `  padding: ${SIZE[size].padding};`,
    `  border: ${structure.solid ? "1px solid " + accent : "1px solid transparent"};`,
    `  border-radius: ${radius}px;`,
    `  color: ${!structure.filled ? accent : ({ secondary: "var(--nexus-panel-text, #e5ebf0)", success: "#ffffff", warning: "#1d1a14", error: "#ffffff", inherit: "currentColor" }[color] ?? "#101820")};`,
    `  background: ${structure.filled ? accent : "transparent"};`,
    `  font: 600 ${SIZE[size].fontSize}/1.2 system-ui, sans-serif;`,
    `  box-shadow: ${options.disableElevation === true ? "none" : "0 1px 3px rgb(0 0 0 / 18%)"};`,
    `  width: ${options.fullWidth === true ? "100%" : "auto"};`,
    "  transition: filter 140ms ease, transform 140ms ease;",
    "  cursor: pointer;",
    "}",
    ".nexus-demo-button:hover:not(:disabled) { filter: brightness(1.08); }",
    ".nexus-demo-button:focus-visible { outline: 2px solid " + accent + "; outline-offset: 2px; }",
    ".nexus-demo-button:active:not(:disabled) { transform: translateY(1px); }",
    ".nexus-demo-button:disabled { opacity: .55; cursor: not-allowed; }"
  ].join("\n");

  const custom = validateSystemUIComponentCss("button", profile?.systemComponentStyles?.button ?? "");
  if (custom.valid && custom.css) {
    const compiled = compileSystemUIScopedCss(custom.css, ".nexus-demo-button");
    return Object.freeze({ html, css: css + "\n\n" + compiled, note: BUTTON_NOTE, options: Object.freeze({ ...options }) });
  }
  return Object.freeze({ html, css, note: BUTTON_NOTE, options: Object.freeze({ ...options }) });
}
