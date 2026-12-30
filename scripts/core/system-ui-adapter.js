/**
 * NEXUS System UI appearance adapter (E1b).
 *
 * Writes the effective appearance of a profile onto `[data-nexus-system-ui]` nodes.
 * It does NOT resolve inheritance itself: style values come from the E1a resolver
 * (system-ui-resolver.js); behavior values (content, state, structure) come from the
 * behavior-only per-component options. Visual properties are never read from that namespace.
 * The Button pilot resolves the global radius token so the editor, live preview and exported
 * code share one effective value. Other component families keep the E1b visual baseline until E5.
 *
 * Two modes, as before: "live" (real Foundry application controls: presentation only, never
 * structure/state) and "preview" (Studio documentation previews: also state, content and structure).
 * Static comparison examples (`data-nexus-system-ui-static`) are never touched.
 */
import { getSystemUIGlobalTokens, resolveSystemUIComponent } from "./system-ui-resolver.js";

const has = (options, key) => Object.hasOwn(options, key);
const px = value => Number(value) + "px";
const isHex = value => /^#[0-9a-f]{6}$/i.test(String(value ?? ""));
const isSafeAvatarSource = value => {
  const source = String(value ?? "").trim();
  if (!source || source.includes("\\") || /[\u0000-\u001f\u007f]/.test(source) || source.startsWith("//") || /\s/.test(source)) return false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(source)) return /^https?:\/\//i.test(source);
  return /^(?:\/(?!\/)|\.{1,2}\/)?[a-z0-9][a-z0-9._/-]*(?:[?#][^\s]*)?$/i.test(source);
};
const slotOf = (node, name) => node.querySelector?.(`[data-nexus-ui-slot="${name}"]`);

/** Effective options combine behavior-only profile values with resolved visual properties. */
export function getEffectiveSystemUIOptions(profile, type) {
  const legacy = profile?.systemComponentOptions?.[type];
  if (!legacy) return null;
  const resolved = resolveSystemUIComponent(profile.systemUI, type, {
    variant: legacy.variant,
    globals: getSystemUIGlobalTokens(profile)
  });
  return resolved ? { ...legacy, ...resolved.values } : { ...legacy };
}

// ---------------------------------------------------------------------------------------------
// Rule factories. Each rule receives { node, options, type } and writes only what its option owns.
// ---------------------------------------------------------------------------------------------
const slotsHidden = pairs => ({ node, options }) => {
  for (const [slotName, optionName] of pairs) {
    const slot = slotOf(node, slotName);
    if (slot && has(options, optionName)) slot.hidden = options[optionName] !== true;
  }
};
const cssVar = (prop, name, format = px) => ({ node, options }) => {
  if (node.style && has(options, prop)) node.style.setProperty?.(name, format(options[prop]));
};
const dataValue = (prop, attr = prop) => ({ node, options }) => { if (options[prop]) node.dataset[attr] = options[prop]; };
const dataFlag = (prop, attr = prop) => ({ node, options }) => { if (node.dataset && has(options, prop)) node.dataset[attr] = String(options[prop] === true); };
const customAccent = (name, { remove = true } = {}) => ({ node, options }) => {
  if (!node.style) return;
  if (options.color === "custom" && isHex(options.customColor)) node.style.setProperty?.(name, options.customColor);
  else if (remove) node.style?.removeProperty?.(name);
};
const STRUCTURE_DEFAULTS = Object.freeze({ container: "auto", border: "auto", tabStyle: "underline" });
const run = (...rules) => context => { for (const rule of rules) rule(context); };

const ACCENT = Object.freeze({
  success: "var(--nexus-state-success)", warning: "var(--nexus-state-warning)",
  error: "var(--nexus-state-danger)", secondary: "var(--nexus-ui-muted)"
});

// ---------------------------------------------------------------------------------------------
// Rules for every mode and type
// ---------------------------------------------------------------------------------------------
function applyCommonData({ node, options }) {
  if (options.variant) node.dataset.variant = options.variant;
  if (options.size) node.dataset.size = options.size;
  if (options.color) node.dataset.color = options.color;
  node.dataset.disableElevation = String(options.disableElevation === true);
  node.dataset.disableRipple = String(options.disableRipple === true);
  node.dataset.fullWidth = String(options.fullWidth === true);
  // Structure props are written only when they differ from their default, so untouched profiles render exactly as before.
  for (const [prop, fallback] of Object.entries(STRUCTURE_DEFAULTS)) {
    if (!has(options, prop)) continue;
    if (options[prop] === fallback) delete node.dataset[prop];
    else node.dataset[prop] = options[prop];
  }
}

/** Real application controls: only presentation of native fields and accent colors. */
const LIVE_NATIVE = {
  field({ node, options }) {
    if (node.style && has(options, "borderRadius")) node.style.borderRadius = px(options.borderRadius);
    if (node.style && has(options, "fullWidth")) {
      if (!Object.hasOwn(node.dataset, "nexusSystemUiOriginalWidth")) node.dataset.nexusSystemUiOriginalWidth = node.style.width ?? "";
      node.style.width = options.fullWidth === true ? "100%" : node.dataset.nexusSystemUiOriginalWidth;
    }
  },
  toggle({ node, options }) {
    if (!node.style) return;
    node.style.accentColor = ACCENT[options.color] ?? (options.color === "custom" && isHex(options.customColor) ? options.customColor : "var(--nexus-ui-accent)");
  }
};
const LIVE_NATIVE_TYPES = Object.freeze({
  "text-field": LIVE_NATIVE.field, textarea: LIVE_NATIVE.field, select: LIVE_NATIVE.field,
  checkbox: LIVE_NATIVE.toggle, radio: LIVE_NATIVE.toggle, switch: LIVE_NATIVE.toggle
});

/** Preview-only: generic control/content/state handling shared by every component. */
function applyPreviewControls({ node, options, type }) {
  const controls = node.matches?.("input,select,textarea,button") ? [node] : [...(node.querySelectorAll?.("input,select,textarea,button") ?? [])];
  const control = controls[0] ?? null;
  if (has(options, "disabled")) {
    const targets = type === "button-group" ? controls : [control].filter(Boolean);
    for (const target of targets) target.disabled = options.disabled === true || options.loading === true;
  }
  if (control && has(options, "checked") && "checked" in control) control.checked = options.checked === true;
  if (control && has(options, "placeholder")) control.placeholder = String(options.placeholder ?? "");
  if (control && has(options, "rows") && "rows" in control) control.rows = Number(options.rows);
  if (control && has(options, "resize") && control.style) control.style.resize = options.resize;
  if (control && has(options, "fullWidth") && node.style) node.style.width = options.fullWidth ? "100%" : "";
  // The native field is the painted element; without this the radius control had no effect in the preview.
  if (control?.style && has(options, "borderRadius") && ["text-field", "textarea", "select"].includes(type)) control.style.borderRadius = px(options.borderRadius);
  if (has(options, "clearable")) {
    node.dataset.clearable = String(options.clearable === true);
    if (type === "select" && control?.options?.[0]) control.options[0].textContent = options.clearable ? "Limpar seleção" : "Selecione uma opção";
  }
  const labelSlot = slotOf(node, "label");
  if (labelSlot && has(options, "label")) labelSlot.textContent = String(options.label ?? "");
  const helperSlot = slotOf(node, "helper");
  if (helperSlot && has(options, "helperText") && options.error !== true) {
    helperSlot.textContent = String(options.helperText ?? "");
    helperSlot.hidden = !options.helperText;
  }
  if (control && has(options, "ariaLabel")) control.setAttribute("aria-label", String(options.ariaLabel ?? "").trim() || "Ação");
  if (control && has(options, "tooltip")) control.title = String(options.tooltip ?? "");
  if (control && has(options, "icon")) {
    const iconSlot = slotOf(node, "icon");
    if (iconSlot) iconSlot.textContent = String(options.icon ?? "");
  }
  for (const [key, slotName] of [["startIcon", "leading-icon"], ["endIcon", "trailing-icon"]]) {
    const slot = slotOf(node, slotName);
    if (slot && has(options, key)) {
      slot.textContent = String(options[key] ?? "");
      slot.hidden = !options[key];
    }
  }
  if (options.error === true) node.dataset.state = "error";
  else if (options.loading === true) node.dataset.state = "loading";
  else if (options.disabled === true) node.dataset.state = "disabled";
  else if (has(options, "checked")) node.dataset.state = options.checked ? "checked" : "default";
  else node.dataset.state = "default";
  if (control?.dataset) control.dataset.state = node.dataset.state;
  if (options.error === true) control?.setAttribute?.("aria-invalid", "true");
  else control?.removeAttribute?.("aria-invalid");
}

/** Buttons (live and preview): presentation always; state only in the preview. */
function applyButton({ node, options, type }) {
  if (node.style) {
    if (options.color === "custom" && isHex(options.customColor)) node.style.setProperty?.("--nexus-system-button-accent", options.customColor);
    else node.style.removeProperty?.("--nexus-system-button-accent");
    if (Number.isFinite(Number(options.borderRadius))) node.style.borderRadius = px(options.borderRadius);
    node.style.minWidth = Number(options.minWidth) > 0 ? px(options.minWidth) : "";
    node.style.minHeight = Number.isFinite(Number(options.minHeight)) ? px(options.minHeight) : "";
    node.style.width = options.fullWidth === true ? "100%" : "";
  }
  if (type === "icon-button" && node.style) {
    node.style.width = Number(options.minWidth) > 0 ? px(options.minWidth) : "";
    node.style.height = Number(options.minHeight) > 0 ? px(options.minHeight) : "";
  }
  node.dataset.disableElevation = String(options.disableElevation === true);
  node.dataset.disableRipple = String(options.disableRipple === true);
  if (node.dataset.nexusSystemUiPreview === "true") {
    node.disabled = options.disabled === true || options.loading === true;
    if (options.loading === true) {
      node.dataset.state = "loading";
      node.setAttribute("aria-busy", "true");
    } else {
      node.dataset.state = options.disabled === true ? "disabled" : "default";
      node.removeAttribute("aria-busy");
    }
  }
}

const sizeBox = ({ node, options }) => {
  if (!node.style) return;
  if (has(options, "width")) node.style.width = px(options.width);
  if (has(options, "height")) node.style.minHeight = px(options.height);
};

/** panel and card share the same preview rules (same catalog surface family). */
const previewSurface = ({ node, options, type }) => {
  dataValue("elevation")({ node, options });
  cssVar("padding", "--nexus-surface-padding")({ node, options });
  cssVar("borderRadius", "--nexus-system-ui-radius")({ node, options });
  if (type === "panel" && node.style && has(options, "fullWidth")) node.style.width = options.fullWidth ? "100%" : "";
  if (type === "card") dataFlag("clickable")({ node, options });
  slotsHidden(type === "panel" ? [["header", "showHeader"], ["footer", "showFooter"]] : [["media", "showMedia"], ["actions", "showActions"]])({ node, options });
};
/** Preview-only structure/content rules per type (declarative; custom functions only where logic is real). */
const PREVIEW_RULES = Object.freeze({
  slider: ({ node, options }) => {
    const control = slotOf(node, "control");
    const label = slotOf(node, "label");
    const output = slotOf(node, "value");
    const min = Math.min(999, Math.max(0, Number.isFinite(Number(options.min)) ? Number(options.min) : 0));
    const max = Math.min(1000, Math.max(min + 1, Number.isFinite(Number(options.max)) ? Number(options.max) : 100));
    const step = Math.min(100, Math.max(1, Number.isFinite(Number(options.step)) ? Number(options.step) : 1));
    const raw = Number.isFinite(Number(options.value)) ? Number(options.value) : min;
    const value = Math.min(max, Math.max(min, raw));
    if (control) {
      control.min = String(min);
      control.max = String(max);
      control.step = String(step);
      control.value = String(value);
      control.disabled = options.disabled === true;
      control.setAttribute?.("aria-label", String(options.label ?? "Valor"));
    }
    if (label) {
      label.textContent = String(options.label ?? "");
      label.hidden = !String(options.label ?? "").trim();
    }
    if (output) {
      output.textContent = String(value);
      output.hidden = options.showValue !== true;
    }
    if (node.dataset) {
      node.dataset.size = ["small", "medium", "large"].includes(options.size) ? options.size : "medium";
      node.dataset.color = options.color ?? "primary";
      node.dataset.disabled = String(options.disabled === true);
      node.dataset.value = String(value);
    }
    if (node.style) {
      cssVar("thickness", "--nexus-system-ui-slider-thickness")({ node, options });
      if (options.color === "custom" && isHex(options.customColor)) node.style.setProperty?.("--nexus-system-ui-slider-accent", options.customColor);
      else node.style.removeProperty?.("--nexus-system-ui-slider-accent");
    }
  },
  accordion: ({ node, options }) => {
    if (node.dataset) node.dataset.allowMultiple = String(options.allowMultiple === true);
    const items = [...(node.querySelectorAll?.("details") ?? [])];
    for (const [index, item] of items.entries()) {
      if (options.allowMultiple === true) item.removeAttribute?.("name");
      else item.setAttribute?.("name", "nexus-system-ui-accordion-preview");
      if (index === 0 && has(options, "defaultExpanded")) item.open = options.defaultExpanded === true;
    }
    if (node.style) {
      cssVar("padding", "--nexus-system-ui-accordion-padding")({ node, options });
      cssVar("spacing", "--nexus-system-ui-accordion-spacing")({ node, options });
      cssVar("cornerRadius", "--nexus-system-ui-accordion-radius")({ node, options });
    }
  },
  avatar: ({ node, options }) => {
    const image = slotOf(node, "image");
    const fallback = slotOf(node, "fallback");
    const source = isSafeAvatarSource(options.src) ? String(options.src).trim() : "";
    const alt = String(options.alt ?? "").trim() || "Avatar";
    if (node.dataset) {
      node.dataset.shape = ["circle", "rounded", "square"].includes(options.shape) ? options.shape : "circle";
      node.dataset.state = source ? "image" : "fallback";
    }
    node.setAttribute?.("role", "img");
    node.setAttribute?.("aria-label", alt);
    if (image) {
      image.alt = "";
      image.setAttribute?.("aria-hidden", "true");
      if (source) {
        image.setAttribute?.("src", source);
        image.hidden = false;
      } else {
        image.removeAttribute?.("src");
        image.hidden = true;
      }
    }
    if (fallback) {
      fallback.textContent = String(options.initials ?? "").trim() || "?";
      fallback.hidden = Boolean(source);
      fallback.setAttribute?.("aria-hidden", "true");
    }
    if (node.style) {
      if (options.color === "custom" && isHex(options.customColor)) node.style.setProperty?.("--nexus-system-ui-avatar-accent", options.customColor);
      else node.style.removeProperty?.("--nexus-system-ui-avatar-accent");
    }
  },
  chip: ({ node, options }) => {
    const control = slotOf(node, "control");
    const remove = slotOf(node, "remove");
    const label = slotOf(node, "label");
    if (node.dataset) {
      node.dataset.selectable = String(options.selectable === true);
      node.dataset.removable = String(options.removable === true);
      node.dataset.selected = String(options.selectable === true && options.selected === true);
      node.dataset.disabled = String(options.disabled === true);
    }
    if (control) {
      control.hidden = options.selectable !== true;
      control.checked = options.selected === true;
      control.disabled = options.disabled === true;
    }
    if (remove) {
      remove.hidden = options.removable !== true;
      remove.disabled = options.disabled === true;
    }
    if (label) label.textContent = String(options.label ?? "");
    if (node.style) {
      cssVar("padding", "--nexus-system-ui-chip-padding")({ node, options });
      cssVar("borderRadius", "--nexus-system-ui-chip-radius")({ node, options });
      if (options.color === "custom" && isHex(options.customColor)) node.style.setProperty?.("--nexus-system-ui-chip-accent", options.customColor);
      else node.style.removeProperty?.("--nexus-system-ui-chip-accent");
    }
  },
  panel: previewSurface,
  card: previewSurface,
  "button-group": ({ node, options }) => {
    if (options.orientation) node.dataset.orientation = options.orientation;
    dataFlag("attached")({ node, options });
    if (options.size) node.dataset.size = options.size;
    if (!node.style) return;
    const spacing = Number(options.spacing);
    node.style.gap = options.attached === true ? "0px" : (Number.isFinite(spacing) ? spacing : 8) + "px";
    node.style.setProperty?.("--nexus-system-ui-radius", Number.isFinite(Number(options.borderRadius)) ? px(options.borderRadius) : "8px");
    node.style.width = options.fullWidth === true ? "100%" : "";
  },
  alert: ({ node, options }) => {
    if (options.severity) node.dataset.severity = options.severity;
    slotsHidden([["icon", "showIcon"], ["action", "showAction"], ["close", "showClose"]])({ node, options });
    node.setAttribute?.("role", options.severity === "error" ? "alert" : "status");
  },
  badge: ({ node, options }) => {
    const content = slotOf(node, "content");
    if (content && has(options, "label")) content.textContent = String(options.label ?? "");
    if (node.style && options.color === "custom" && isHex(options.customColor)) node.style.setProperty?.("--nexus-badge-accent", options.customColor);
    else node.style?.removeProperty?.("--nexus-badge-accent");
    if (content) content.hidden = options.variant === "dot";
  },
  progress: ({ node, options }) => {
    const value = Math.max(0, Math.min(100, Number(options.value) || 0));
    node.dataset.state = options.indeterminate === true ? "indeterminate" : "determinate";
    if (node.style) {
      node.style.setProperty?.("--nexus-progress-value", String(value));
      cssVar("thickness", "--nexus-progress-thickness")({ node, options });
      if (options.color === "custom" && isHex(options.customColor)) node.style.setProperty?.("--nexus-progress-color", options.customColor);
      else node.style.removeProperty?.("--nexus-progress-color");
    }
    const label = slotOf(node, "label");
    if (label) {
      label.textContent = options.indeterminate === true ? "Carregando" : value + "%";
      if (has(options, "showLabel")) label.hidden = options.showLabel !== true;
    }
  },
  window: run(
    ({ node, options }) => { if (node.dataset) node.dataset.resizable = String(options.resizable === true); },
    ({ node, options }) => { sizeBox({ node, options }); cssVar("borderRadius", "--nexus-system-ui-radius")({ node, options }); },
    slotsHidden([["header", "showHeader"], ["controls", "showControls"], ["footer", "showFooter"]])
  ),
  "floating-panel": run(
    dataValue("placement"), dataValue("elevation"),
    ({ node, options }) => { if (node.dataset) node.dataset.resizable = String(options.resizable === true); },
    ({ node, options }) => { sizeBox({ node, options }); cssVar("borderRadius", "--nexus-system-ui-radius")({ node, options }); },
    slotsHidden([["header", "showHeader"], ["close", "showCloseButton"]]),
    ({ node, options }) => { const handle = slotOf(node, "resize-handle"); if (handle && has(options, "resizable")) handle.hidden = options.resizable !== true; }
  ),
  divider: ({ node, options }) => {
    if (options.orientation) node.dataset.orientation = options.orientation;
    node.setAttribute?.("aria-orientation", options.orientation === "vertical" ? "vertical" : "horizontal");
    cssVar("thickness", "--nexus-divider-thickness")({ node, options });
  },
  dialog: run(
    dataValue("width"), dataValue("elevation"),
    slotsHidden([["backdrop", "showBackdrop"], ["close", "showCloseButton"], ["actions", "showActions"]])
  ),
  popover: run(
    dataValue("placement"), dataValue("elevation"), cssVar("borderRadius", "--nexus-system-ui-radius"),
    slotsHidden([["arrow", "showArrow"]])
  ),
  tooltip: run(
    dataValue("placement"),
    ({ node, options }) => { if (has(options, "delay")) node.dataset.delay = String(options.delay); },
    cssVar("maxWidth", "--nexus-tooltip-max-width"),
    slotsHidden([["arrow", "showArrow"]])
  ),
  menu: ({ node, options }) => {
    cssVar("minWidth", "--nexus-menu-min-width")({ node, options });
    cssVar("itemHeight", "--nexus-menu-item-height")({ node, options });
    const icons = node.querySelectorAll?.('[data-nexus-ui-slot="leading"]') ?? [];
    if (has(options, "showIcons")) icons.forEach(slot => { slot.hidden = options.showIcons !== true; });
    const dividers = node.querySelectorAll?.('[data-nexus-ui-slot="separator"]') ?? [];
    if (has(options, "showDividers")) dividers.forEach(slot => { slot.hidden = options.showDividers !== true; });
  },
  tabs: ({ node, options }) => {
    const orientation = options.orientation === "vertical" ? "vertical" : "horizontal";
    if (node.dataset) {
      node.dataset.orientation = orientation;
      if (has(options, "selectedIndex")) node.dataset.selectedIndex = String(Math.max(0, Math.min(3, Number(options.selectedIndex) || 0)));
      dataFlag("showIndicator", "indicator")({ node, options });
      dataFlag("fullWidth")({ node, options });
    }
    node.setAttribute?.("aria-orientation", orientation);
    const selectedIndex = Number(node.dataset.selectedIndex) || 0;
    node.querySelectorAll?.('[role="tab"]').forEach((tab, index) => {
      const selected = index === selectedIndex;
      tab.setAttribute?.("aria-selected", String(selected));
      tab.setAttribute?.("tabindex", selected ? "0" : "-1");
    });
  }
});


/** Live (real application) presentation rules per type: CSS variables and data attributes only. */
const radiusVars = names => ({ node, options }) => { for (const name of names) cssVar("borderRadius", name)({ node, options }); };
const LIVE_RULES = Object.freeze({
  accordion: run(dataFlag("allowMultiple"), cssVar("padding", "--nexus-system-ui-accordion-padding"), cssVar("spacing", "--nexus-system-ui-accordion-spacing"), cssVar("cornerRadius", "--nexus-system-ui-accordion-radius")),
  panel: run(dataValue("elevation"), radiusVars(["--nexus-system-ui-radius"]), cssVar("padding", "--nexus-system-ui-padding")),
  card: run(dataValue("elevation"), radiusVars(["--nexus-system-ui-radius"]), cssVar("padding", "--nexus-system-ui-padding"), dataFlag("clickable")),
  menu: run(
    cssVar("minWidth", "--nexus-popup-min-width"), cssVar("itemHeight", "--nexus-popup-item-height"),
    dataFlag("showIcons"), dataFlag("showDividers")
  ),
  tabs: run(dataValue("orientation"), dataFlag("showIndicator", "indicator"), dataFlag("fullWidth")),
  popover: run(radiusVars(["--nexus-system-ui-radius", "--nexus-popup-radius"]), dataValue("elevation")),
  dialog: dataValue("elevation"),
  window: run(radiusVars(["--nexus-system-ui-radius"]), dataValue("elevation")),
  "floating-panel": run(radiusVars(["--nexus-system-ui-radius"]), dataValue("elevation")),
  badge: run(dataValue("color"), customAccent("--nexus-badge-accent", { remove: false })),
  divider: run(dataValue("orientation"), cssVar("thickness", "--nexus-divider-thickness"))
});

function applySlotInheritance({ node, options }) {
  node.querySelectorAll?.("[data-nexus-ui-slot]").forEach(slot => {
    if (options.variant) slot.dataset.variant = options.variant;
    if (options.size) slot.dataset.size = options.size;
    if (node.dataset?.state) slot.dataset.state = node.dataset.state;
  });
}

/** Applies the effective appearance of `profile` to every non-static system UI node under `scope`. */
export function applySystemUIAppearance(scope, profile) {
  if (!scope?.querySelectorAll) return;
  const nodes = [...(scope.matches?.("[data-nexus-system-ui]") ? [scope] : []), ...scope.querySelectorAll("[data-nexus-system-ui]")];
  for (const node of nodes) {
    if (node.dataset?.nexusSystemUiStatic === "true") continue;
    const type = node.dataset?.nexusSystemUi;
    const options = getEffectiveSystemUIOptions(profile, type);
    if (!options) continue;
    const context = { node, options, type };
    const preview = node.dataset.nexusSystemUiPreview === "true";
    applyCommonData(context);
    if (preview) applyPreviewControls(context);
    else LIVE_NATIVE_TYPES[type]?.(context);
    if (type === "button" || type === "icon-button") applyButton(context);
    if (preview) PREVIEW_RULES[type]?.(context);
    else LIVE_RULES[type]?.(context);
    applySlotInheritance(context);
  }
}
