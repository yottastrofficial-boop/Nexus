import { getSystemUIComponent } from "./system-ui-components.js";

const ALLOWED_PROPERTIES = new Set("color background background-color border border-color border-width border-style border-radius box-shadow text-shadow outline outline-color outline-width outline-style outline-offset font-family font-size font-weight font-style letter-spacing line-height text-transform padding padding-inline padding-block margin margin-inline margin-block gap display width min-width max-width height min-height max-height flex flex-basis flex-grow flex-shrink flex-direction flex-wrap align-items align-self justify-content justify-self text-align white-space word-break overflow-wrap cursor opacity transition transition-property transition-duration transition-timing-function transition-delay".split(" "));
const BAD_VALUE = /url\s*\(|expression\s*\(|javascript\s*:|@import|@font-face|behavior\s*:|-moz-binding|<|>|\\|!important/i;

function parseDeclarations(source) {
  const declarations = [];
  for (const raw of source.split(";")) {
    const item = raw.trim();
    if (!item) continue;
    const split = item.indexOf(":");
    if (split < 1) return { valid: false, error: "Declaração inválida. Use propriedade: valor;" };
    const property = item.slice(0, split).trim().toLowerCase();
    const value = item.slice(split + 1).trim();
    if (!ALLOWED_PROPERTIES.has(property) && !/^--nexus-user-[a-z0-9-]{1,40}$/.test(property)) {
      return { valid: false, error: "Propriedade não permitida: " + property };
    }
    if (!value || value.length > 180 || BAD_VALUE.test(value) || /[{};]/.test(value)) {
      return { valid: false, error: "Valor CSS inválido em " + property };
    }
    declarations.push(property + ": " + value);
  }
  return { valid: true, declarations };
}

function parseSelector(selector, definition) {
  const expression = /^(:scope|:slot\(([a-z0-9-]+)\))(?::state\(([a-z-]+)\))?(?::variant\(([a-z-]+)\))?(?::size\((small|medium|large)\))?(?::(hover|focus-visible|active))?$/;
  const match = expression.exec(selector);
  if (!match) return null;
  if (match[2] && !definition.slots.includes(match[2])) return null;
  if (match[3] && !definition.states.includes(match[3])) return null;
  if (match[4] && !definition.variants.includes(match[4])) return null;
  if (match[5] && !definition.sizes.includes(match[5])) return null;
  return { slot: match[2] ?? null, state: match[3] ?? null, variant: match[4] ?? null, size: match[5] ?? null, pseudo: match[6] ?? null };
}

export function validateSystemUIComponentCss(type, source) {
  const definition = getSystemUIComponent(type);
  if (!definition) return { valid: false, css: "", error: "Componente de interface desconhecido." };
  const css = String(source ?? "");
  if (css.length > 12000) return { valid: false, css: "", error: "Limite de 12.000 caracteres por componente." };
  if (BAD_VALUE.test(css)) return { valid: false, css: "", error: "URLs, imports, código executável e regras globais não são permitidos." };
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "").trim();
  if (!clean) return { valid: true, css: "", error: "" };
  const blocks = [];
  const expression = /([^{}]+)\{([^{}]*)\}/g;
  let match, position = 0;
  while ((match = expression.exec(clean))) {
    if (clean.slice(position, match.index).trim()) return { valid: false, css: "", error: "Estrutura CSS inválida." };
    const selector = match[1].trim();
    if (!parseSelector(selector, definition)) return { valid: false, css: "", error: "Seletor, estado, variante, tamanho ou slot não permitido: " + selector };
    const parsed = parseDeclarations(match[2]);
    if (!parsed.valid) return { valid: false, css: "", error: parsed.error };
    if (parsed.declarations.length) blocks.push(selector + " {\n  " + parsed.declarations.join(";\n  ") + ";\n}");
    position = expression.lastIndex;
  }
  if (clean.slice(position).trim() || !blocks.length) return { valid: false, css: "", error: "CSS incompleto. Use :scope { ... } ou :slot(nome) { ... }." };
  return { valid: true, css: blocks.join("\n\n"), error: "" };
}

function compileCss(css, root, definition) {
  const output = [];
  const expression = /([^{}]+)\{([^{}]*)\}/g;
  let match;
  while ((match = expression.exec(css))) {
    const selector = parseSelector(match[1].trim(), definition);
    if (!selector) continue;
    let target = root;
    if (selector.slot) target += ' [data-nexus-ui-slot="' + selector.slot + '"]';
    if (selector.state) target += '[data-state="' + selector.state + '"]';
    if (selector.variant) target += '[data-variant="' + selector.variant + '"]';
    if (selector.size) target += '[data-size="' + selector.size + '"]';
    if (selector.pseudo) target += ":" + selector.pseudo;
    output.push(target + " { " + match[2].trim().replace(/\n/g, " ") + " }");
  }
  return output;
}

export function buildSystemUIComponentCss(componentStyles = {}) {
  const output = [];
  for (const [type, source] of Object.entries(componentStyles ?? {})) {
    const definition = getSystemUIComponent(type);
    if (!definition) continue;
    const checked = validateSystemUIComponentCss(type, source);
    if (!checked.valid || !checked.css) continue;
    const applicationRoot = 'html.nexus-design-system :is(.application.nexus-themed-application,.window-app.nexus-themed-application,.nexus-design-surface)';
    // Component CSS may style the Studio's component previews, but never the
    // Studio application root or its administrative navigation and save controls.
    const root = ':is(' + applicationRoot + '[data-nexus-system-ui="' + type + '"]:not(.nexus-design-studio), ' + applicationRoot + ' [data-nexus-system-ui="' + type + '"]:not(.nexus-design-studio))';
    output.push(...compileCss(checked.css, root, definition));
  }
  return output.join("\n");
}

/** `:scope`, `:slot()`, `:state()`, `:variant()`, `:size()` → plain selectors on the generated root. */
export function compileSystemUIScopedCss(css, rootSelector) {
  return String(css).replace(/([^{}]+)\{([^{}]*)\}/g, (_match, rawSelector, declarations) => {
    const selector = rawSelector.trim()
      .replace(/:scope/g, rootSelector)
      .replace(/:slot\(([a-z0-9-]+)\)/g, `${rootSelector} [data-nexus-ui-slot="$1"]`)
      .replace(/:state\(([a-z-]+)\)/g, '[data-state="$1"]')
      .replace(/:variant\(([a-z-]+)\)/g, '[data-variant="$1"]')
      .replace(/:size\((small|medium|large)\)/g, '[data-size="$1"]');
    return selector + " { " + declarations.trim() + " }";
  });
}
