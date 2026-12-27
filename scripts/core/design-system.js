import { DEFAULT_DESIGN_THEME, DESIGN_THEME_CHOICES, DESIGN_MODE_CHOICES } from "./design-constants.js";
import { normalizeDesignProfile, createDefaultDesignProfile, profileToThemeLayout } from "./design-profile.js";
import { buildDesignCustomCss, buildSheetUIComponentCss } from "./design-custom-css.js";
import { buildSystemUIComponentCss } from "./system-ui-custom-css.js";
import { isValidLegacySnapshot, resolveLegacySnapshot } from "./design-profile-snapshot.js";
export { DEFAULT_DESIGN_THEME, DESIGN_THEME_CHOICES, DESIGN_MODE_CHOICES } from "./design-constants.js";

const SYSTEM_ID = "nexus";
const WORLD_THEME_SETTING = "designWorldTheme";
const WORLD_OVERRIDE_SETTING = "designAllowPlayerOverrides";
const USER_MODE_SETTING = "designUserMode";
const USER_THEME_SETTING = "designUserTheme";
const WORLD_PROFILE_SETTING = "designWorldProfile";
const USER_PROFILE_SETTING = "designUserProfile";
const WORLD_PROFILE_SNAPSHOT_SETTING = "designWorldProfileSnapshot";
const USER_PROFILE_SNAPSHOT_SETTING = "designUserProfileSnapshot";
const CORE_DIRECTORY_NAMES = new Set([
  "ActorDirectory", "CardsDirectory", "CompendiumDirectory", "ItemDirectory",
  "JournalDirectory", "MacroDirectory", "PlaylistDirectory", "RollTableDirectory",
  "SceneDirectory"
]);
const CORE_TAB_NAMES = new Set([
  "actors", "cards", "compendium", "items", "journal", "macros",
  "playlists", "rolltables", "scenes", "combat", "chat", "settings"
]);
const CORE_CONFIGURATION_NAMES = new Set(["SettingsConfig", "UIConfig"]);

const COMPONENT_VARIANTS = new Set(["standard", "outlined", "filled", "soft", "ghost"]);
const COMPONENT_SIZES = new Set(["small", "medium", "large"]);

/**
 * Resolves the appearance cascade for one component instance:
 * instance override > profile default for its type > system fallback.
 */
export function resolveSheetUIComponentAppearance(profile, type, instance = {}) {
  const defaults = profile?.componentOptions?.[type] ?? {};
  const variant = COMPONENT_VARIANTS.has(instance.variant)
    ? instance.variant
    : COMPONENT_VARIANTS.has(defaults.variant) ? defaults.variant : "standard";
  const size = COMPONENT_SIZES.has(instance.size)
    ? instance.size
    : COMPONENT_SIZES.has(defaults.size) ? defaults.size : "medium";
  return { variant, size };
}

export const SHEET_UI_VARIANT_LABELS = Object.freeze({ standard: "Padrão", outlined: "Contornado", filled: "Preenchido", soft: "Suave", ghost: "Discreto" });
export const SHEET_UI_SIZE_LABELS = Object.freeze({ small: "Pequeno", medium: "Médio", large: "Grande" });

/** Rótulos do valor que uma instância herda do perfil quando não tem sobrescrita local. */
export function describeInheritedSheetUIAppearance(profile, type) {
  const { variant, size } = resolveSheetUIComponentAppearance(profile, type, {});
  return { variant: SHEET_UI_VARIANT_LABELS[variant], size: SHEET_UI_SIZE_LABELS[size] };
}

/** Escreve nas opções "Herdar" do Inspetor o valor efetivo atual do perfil para o tipo. */
export function applyInheritedSheetUIAppearanceLabels(section, profile, type) {
  if (typeof section?.querySelector !== "function") return;
  const inherited = describeInheritedSheetUIAppearance(profile, type);
  for (const [setting, label] of [["uiVariant", inherited.variant], ["uiSize", inherited.size]]) {
    const option = section.querySelector(`[data-component-setting="${setting}"] option[value="inherit"]`);
    if (option) option.textContent = `Herdar do perfil (${label})`;
  }
}

const knownTheme = (value, themeIds) => {
  const id = String(value ?? "");
  return themeIds.has(id) ? id : DEFAULT_DESIGN_THEME;
};

export function normalizeDesignWorldSettings(raw = {}, themeIds = new Set(Object.keys(DESIGN_THEME_CHOICES))) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  return {
    schemaVersion: 1,
    theme: knownTheme(source.theme, themeIds),
    allowPlayerOverrides: source.allowPlayerOverrides !== false
  };
}

export function normalizeDesignUserSettings(raw = {}, themeIds = new Set(Object.keys(DESIGN_THEME_CHOICES))) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const mode = Object.hasOwn(DESIGN_MODE_CHOICES, source.mode) ? source.mode : "world";
  return {
    mode,
    theme: knownTheme(source.theme, themeIds)
  };
}

export function resolveDesignTheme(worldRaw = {}, userRaw = {}, themeIds = new Set(Object.keys(DESIGN_THEME_CHOICES))) {
  const world = normalizeDesignWorldSettings(worldRaw, themeIds);
  const user = normalizeDesignUserSettings(userRaw, themeIds);
  if (!world.allowPlayerOverrides) {
    return { theme: world.theme, source: "world", mode: "world", allowPlayerOverrides: false };
  }
  if (user.mode === "system") {
    return { theme: DEFAULT_DESIGN_THEME, source: "system", mode: user.mode, allowPlayerOverrides: true };
  }
  if (user.mode === "personal") {
    return { theme: user.theme, source: "user", mode: user.mode, allowPlayerOverrides: true };
  }
  return { theme: world.theme, source: "world", mode: "world", allowPlayerOverrides: true };
}

function readSetting(gameRef, key, fallback) {
  try {
    const value = gameRef?.settings?.get?.(SYSTEM_ID, key);
    return value === undefined || value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

function registerSetting(gameRef, key, config) {
  const settings = gameRef?.settings;
  if (typeof settings?.register !== "function") return false;
  const fullKey = `${SYSTEM_ID}.${key}`;
  const registry = settings.settings;
  if (registry?.has?.(fullKey)) return false;
  settings.register(SYSTEM_ID, key, config);
  return true;
}

export function installNexusDesignSystem({
  gameRef = globalThis.game,
  documentRef = globalThis.document,
  hooks = globalThis.Hooks,
  themeTokens = {},
  applyThemeTokens = () => {}
} = {}) {
  const themeIds = new Set(Object.keys(themeTokens).length ? Object.keys(themeTokens) : Object.keys(DESIGN_THEME_CHOICES));
  const themeChoices = Object.fromEntries(Object.entries(DESIGN_THEME_CHOICES).filter(([id]) => themeIds.has(id)));
  const hookIds = [];
  let installed = false;

  let previewProfile = null;
  let originalInlineTokens = null;
  let originalDatasetTheme;
  let hasOriginalDatasetTheme = false;

  const getProfile = (scope = "world") => {
    const isUser = scope === "user";
    const fallbackPreset = readSetting(gameRef, isUser ? USER_THEME_SETTING : WORLD_THEME_SETTING, DEFAULT_DESIGN_THEME);
    const raw = readSetting(gameRef, isUser ? USER_PROFILE_SETTING : WORLD_PROFILE_SETTING, {});
    return normalizeDesignProfile(raw, { fallbackPreset: knownTheme(fallbackPreset, themeIds) });
  };

  const getEffectiveTheme = () => {
    const resolved = resolveDesignTheme(
      {
        theme: readSetting(gameRef, WORLD_THEME_SETTING, DEFAULT_DESIGN_THEME),
        allowPlayerOverrides: readSetting(gameRef, WORLD_OVERRIDE_SETTING, true)
      },
      {
        mode: readSetting(gameRef, USER_MODE_SETTING, "world"),
        theme: readSetting(gameRef, USER_THEME_SETTING, DEFAULT_DESIGN_THEME)
      },
      themeIds
    );
    const profile = previewProfile
      ? normalizeDesignProfile(previewProfile)
      : resolved.source === "user"
        ? getProfile("user")
        : resolved.source === "system"
          ? createDefaultDesignProfile(DEFAULT_DESIGN_THEME)
          : getProfile("world");
    return { ...resolved, theme: profile.preset, profile };
  };

  const applyComponentOptions = (scope, profile) => {
    if (!scope?.querySelectorAll) return;
    const nodes = [...(scope.matches?.(".nexus-ui-component[data-nexus-ui-type]") ? [scope] : []),
      ...scope.querySelectorAll(".nexus-ui-component[data-nexus-ui-type]")];
    for (const node of nodes) {
      const appearance = resolveSheetUIComponentAppearance(profile, node.dataset?.nexusUiType, {
        variant: node.dataset?.nexusInstanceVariant,
        size: node.dataset?.nexusInstanceSize
      });
      node.dataset.variant = appearance.variant;
      node.dataset.size = appearance.size;
      node.querySelectorAll?.("[data-nexus-ui-slot]").forEach(slot => {
        slot.dataset.variant = appearance.variant;
        slot.dataset.size = appearance.size;
      });
    }
  };

  const applySystemUIOptions = (scope, profile) => {
    if (!scope?.querySelectorAll) return;
    const nodes = [...(scope.matches?.("[data-nexus-system-ui]") ? [scope] : []), ...scope.querySelectorAll("[data-nexus-system-ui]")];
    for (const node of nodes) {
      if (node.dataset?.nexusSystemUiStatic === "true") continue;
      const type = node.dataset?.nexusSystemUi;
      const options = profile?.systemComponentOptions?.[type];
      if (!options) continue;
      if (options.variant) node.dataset.variant = options.variant;
      if (options.size) node.dataset.size = options.size;
      if (options.color) node.dataset.color = options.color;
      node.dataset.disableElevation = String(options.disableElevation === true);
      node.dataset.disableRipple = String(options.disableRipple === true);
      node.dataset.fullWidth = String(options.fullWidth === true);
      if (node.dataset.nexusSystemUiPreview !== "true") {
        if (["text-field", "textarea", "select"].includes(type)) {
          if (node.style && Object.hasOwn(options, "borderRadius")) node.style.borderRadius = Number(options.borderRadius) + "px";
          if (node.style && Object.hasOwn(options, "fullWidth")) {
            if (!Object.hasOwn(node.dataset, "nexusSystemUiOriginalWidth")) node.dataset.nexusSystemUiOriginalWidth = node.style.width ?? "";
            node.style.width = options.fullWidth === true ? "100%" : node.dataset.nexusSystemUiOriginalWidth;
          }
        }
        if (["checkbox", "radio", "switch"].includes(type) && node.style) {
          const accent = options.color === "success" ? "var(--nexus-state-success)"
            : options.color === "warning" ? "var(--nexus-state-warning)"
              : options.color === "error" ? "var(--nexus-state-danger)"
                : options.color === "secondary" ? "var(--nexus-ui-muted)"
                  : options.color === "custom" && /^#[0-9a-f]{6}$/i.test(String(options.customColor ?? "")) ? options.customColor
                    : "var(--nexus-ui-accent)";
          node.style.accentColor = accent;
        }
      }
      if (node.dataset.nexusSystemUiPreview === "true") {
        const controls = node.matches?.("input,select,textarea,button") ? [node] : [...(node.querySelectorAll?.("input,select,textarea,button") ?? [])];
        const control = controls[0] ?? null;
        if (Object.hasOwn(options, "disabled")) {
          const targets = type === "button-group" ? controls : [control].filter(Boolean);
          for (const target of targets) target.disabled = options.disabled === true || options.loading === true;
        }
        if (control && Object.hasOwn(options, "checked") && "checked" in control) control.checked = options.checked === true;
        if (control && Object.hasOwn(options, "placeholder")) control.placeholder = String(options.placeholder ?? "");
        if (control && Object.hasOwn(options, "rows") && "rows" in control) control.rows = Number(options.rows);
        if (control && Object.hasOwn(options, "resize") && control.style) control.style.resize = options.resize;
        if (control && Object.hasOwn(options, "fullWidth") && node.style) node.style.width = options.fullWidth ? "100%" : "";
        if (Object.hasOwn(options, "clearable")) {
          node.dataset.clearable = String(options.clearable === true);
          if (type === "select" && control?.options?.[0]) control.options[0].textContent = options.clearable ? "Limpar seleção" : "Selecione uma opção";
        }
        const labelSlot = node.querySelector?.('[data-nexus-ui-slot="label"]');
        if (labelSlot && Object.hasOwn(options, "label")) labelSlot.textContent = String(options.label ?? "");
        const helperSlot = node.querySelector?.('[data-nexus-ui-slot="helper"]');
        if (helperSlot && Object.hasOwn(options, "helperText") && options.error !== true) {
          helperSlot.textContent = String(options.helperText ?? "");
          helperSlot.hidden = !options.helperText;
        }
        if (control && Object.hasOwn(options, "ariaLabel")) control.setAttribute("aria-label", String(options.ariaLabel ?? "").trim() || "Ação");
        if (control && Object.hasOwn(options, "tooltip")) control.title = String(options.tooltip ?? "");
        if (control && Object.hasOwn(options, "icon")) {
          const iconSlot = node.querySelector?.('[data-nexus-ui-slot="icon"]');
          if (iconSlot) iconSlot.textContent = String(options.icon ?? "");
        }
        for (const [key, slotName] of [["startIcon", "leading-icon"], ["endIcon", "trailing-icon"]]) {
          const slot = node.querySelector?.('[data-nexus-ui-slot="' + slotName + '"]');
          if (slot && Object.hasOwn(options, key)) {
            slot.textContent = String(options[key] ?? "");
            slot.hidden = !options[key];
          }
        }
        if (options.error === true) node.dataset.state = "error";
        else if (options.loading === true) node.dataset.state = "loading";
        else if (options.disabled === true) node.dataset.state = "disabled";
        else if (Object.hasOwn(options, "checked")) node.dataset.state = options.checked ? "checked" : "default";
        else node.dataset.state = "default";
        if (control?.dataset) control.dataset.state = node.dataset.state;
        if (options.error === true) control?.setAttribute?.("aria-invalid", "true");
        else control?.removeAttribute?.("aria-invalid");
      }
      if (type === "button" || type === "icon-button") {
        if (node.style) {
          if (options.color === "custom" && /^#[0-9a-f]{6}$/i.test(String(options.customColor ?? ""))) node.style.setProperty?.("--nexus-system-button-accent", options.customColor);
          else node.style.removeProperty?.("--nexus-system-button-accent");
          if (Number.isFinite(Number(options.borderRadius))) node.style.borderRadius = Number(options.borderRadius) + "px";
          node.style.minWidth = Number(options.minWidth) > 0 ? Number(options.minWidth) + "px" : "";
          node.style.minHeight = Number.isFinite(Number(options.minHeight)) ? Number(options.minHeight) + "px" : "";
          node.style.width = options.fullWidth === true ? "100%" : "";
        }
        if (type === "icon-button" && node.style) {
          node.style.width = Number(options.minWidth) > 0 ? Number(options.minWidth) + "px" : "";
          node.style.height = Number(options.minHeight) > 0 ? Number(options.minHeight) + "px" : "";
        }
        node.dataset.disableElevation = String(options.disableElevation === true);
        node.dataset.disableRipple = String(options.disableRipple === true);
        // Stateful props belong to the live documentation preview, never to every
        // real application button in Foundry.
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
      if (type === "button-group" && node.dataset.nexusSystemUiPreview === "true") {
        if (node.dataset) {
          if (options.orientation) node.dataset.orientation = options.orientation;
          if (Object.hasOwn(options, "attached")) node.dataset.attached = String(options.attached === true);
          if (options.size) node.dataset.size = options.size;
        }
        if (node.style) {
          const spacing = Number(options.spacing);
          node.style.gap = options.attached === true ? "0px" : (Number.isFinite(spacing) ? spacing : 8) + "px";
          node.style.setProperty?.("--nexus-system-ui-radius", Number.isFinite(Number(options.borderRadius)) ? Number(options.borderRadius) + "px" : "8px");
          node.style.width = options.fullWidth === true ? "100%" : "";
        }
      }
      if (type === "alert" && node.dataset.nexusSystemUiPreview === "true") {
        if (options.severity) node.dataset.severity = options.severity;
        const optionalSlots = [["icon", "showIcon"], ["action", "showAction"], ["close", "showClose"]];
        for (const [slotName, optionName] of optionalSlots) {
          const slot = node.querySelector?.('[data-nexus-ui-slot="' + slotName + '"]');
          if (slot && Object.hasOwn(options, optionName)) slot.hidden = options[optionName] !== true;
        }
        node.setAttribute?.("role", options.severity === "error" ? "alert" : "status");
      }
      if (type === "badge" && node.dataset.nexusSystemUiPreview === "true") {
        const content = node.querySelector?.('[data-nexus-ui-slot="content"]');
        if (content && Object.hasOwn(options, "label")) content.textContent = String(options.label ?? "");
        if (node.style && options.color === "custom" && /^#[0-9a-f]{6}$/i.test(String(options.customColor ?? ""))) node.style.setProperty?.("--nexus-badge-accent", options.customColor);
        else node.style?.removeProperty?.("--nexus-badge-accent");
        if (content) content.hidden = options.variant === "dot";
      }
      if (type === "progress" && node.dataset.nexusSystemUiPreview === "true") {
        const value = Math.max(0, Math.min(100, Number(options.value) || 0));
        node.dataset.state = options.indeterminate === true ? "indeterminate" : "determinate";
        if (node.style) {
          node.style.setProperty?.("--nexus-progress-value", String(value));
          if (Object.hasOwn(options, "thickness")) node.style.setProperty?.("--nexus-progress-thickness", Number(options.thickness) + "px");
          if (options.color === "custom" && /^#[0-9a-f]{6}$/i.test(String(options.customColor ?? ""))) node.style.setProperty?.("--nexus-progress-color", options.customColor);
          else node.style.removeProperty?.("--nexus-progress-color");
        }
        const label = node.querySelector?.('[data-nexus-ui-slot="label"]');
        if (label) {
          label.textContent = options.indeterminate === true ? "Carregando" : value + "%";
          if (Object.hasOwn(options, "showLabel")) label.hidden = options.showLabel !== true;
        }
      }
      if (type === "window" && node.dataset.nexusSystemUiPreview === "true") {
        if (node.dataset) node.dataset.resizable = String(options.resizable === true);
        if (node.style) {
          if (Object.hasOwn(options, "width")) node.style.width = Number(options.width) + "px";
          if (Object.hasOwn(options, "height")) node.style.minHeight = Number(options.height) + "px";
          if (Object.hasOwn(options, "borderRadius")) node.style.setProperty?.("--nexus-system-ui-radius", Number(options.borderRadius) + "px");
        }
        const optionalSlots = [["header", "showHeader"], ["controls", "showControls"], ["footer", "showFooter"]];
        for (const [slotName, optionName] of optionalSlots) {
          const slot = node.querySelector?.('[data-nexus-ui-slot="' + slotName + '"]');
          if (slot && Object.hasOwn(options, optionName)) slot.hidden = options[optionName] !== true;
        }
      }
      if (type === "floating-panel" && node.dataset.nexusSystemUiPreview === "true") {
        if (options.placement) node.dataset.placement = options.placement;
        if (options.elevation) node.dataset.elevation = options.elevation;
        if (node.dataset) node.dataset.resizable = String(options.resizable === true);
        if (node.style) {
          if (Object.hasOwn(options, "width")) node.style.width = Number(options.width) + "px";
          if (Object.hasOwn(options, "height")) node.style.minHeight = Number(options.height) + "px";
          if (Object.hasOwn(options, "borderRadius")) node.style.setProperty?.("--nexus-system-ui-radius", Number(options.borderRadius) + "px");
        }
        const header = node.querySelector?.('[data-nexus-ui-slot="header"]');
        if (header && Object.hasOwn(options, "showHeader")) header.hidden = options.showHeader !== true;
        const close = node.querySelector?.('[data-nexus-ui-slot="close"]');
        if (close && Object.hasOwn(options, "showCloseButton")) close.hidden = options.showCloseButton !== true;
        const resize = node.querySelector?.('[data-nexus-ui-slot="resize-handle"]');
        if (resize && Object.hasOwn(options, "resizable")) resize.hidden = options.resizable !== true;
      }
      if (type === "divider" && node.dataset.nexusSystemUiPreview === "true") {
        if (options.orientation) node.dataset.orientation = options.orientation;
        node.setAttribute?.("aria-orientation", options.orientation === "vertical" ? "vertical" : "horizontal");
        if (node.style && Object.hasOwn(options, "thickness")) node.style.setProperty?.("--nexus-divider-thickness", Number(options.thickness) + "px");
      }
      if (type === "dialog" && node.dataset.nexusSystemUiPreview === "true") {
        if (options.width) node.dataset.width = options.width;
        if (options.elevation) node.dataset.elevation = options.elevation;
        const optionalSlots = [["backdrop", "showBackdrop"], ["close", "showCloseButton"], ["actions", "showActions"]];
        for (const [slotName, optionName] of optionalSlots) {
          const slot = node.querySelector?.('[data-nexus-ui-slot="' + slotName + '"]');
          if (slot && Object.hasOwn(options, optionName)) slot.hidden = options[optionName] !== true;
        }
      }
      if (type === "popover" && node.dataset.nexusSystemUiPreview === "true") {
        if (options.placement) node.dataset.placement = options.placement;
        if (options.elevation) node.dataset.elevation = options.elevation;
        if (node.style && Object.hasOwn(options, "borderRadius")) node.style.setProperty?.("--nexus-system-ui-radius", Number(options.borderRadius) + "px");
        const arrow = node.querySelector?.('[data-nexus-ui-slot="arrow"]');
        if (arrow && Object.hasOwn(options, "showArrow")) arrow.hidden = options.showArrow !== true;
      }
      if (type === "tooltip" && node.dataset.nexusSystemUiPreview === "true") {
        if (options.placement) node.dataset.placement = options.placement;
        if (Object.hasOwn(options, "delay")) node.dataset.delay = String(options.delay);
        if (node.style && Object.hasOwn(options, "maxWidth")) node.style.setProperty?.("--nexus-tooltip-max-width", Number(options.maxWidth) + "px");
        const arrow = node.querySelector?.('[data-nexus-ui-slot="arrow"]');
        if (arrow && Object.hasOwn(options, "showArrow")) arrow.hidden = options.showArrow !== true;
      }
      if (type === "menu" && node.dataset.nexusSystemUiPreview === "true") {
        if (node.style) {
          if (Object.hasOwn(options, "minWidth")) node.style.setProperty?.("--nexus-menu-min-width", Number(options.minWidth) + "px");
          if (Object.hasOwn(options, "itemHeight")) node.style.setProperty?.("--nexus-menu-item-height", Number(options.itemHeight) + "px");
        }
        const icons = node.querySelectorAll?.('[data-nexus-ui-slot="leading"]') ?? [];
        if (Object.hasOwn(options, "showIcons")) icons.forEach(slot => { slot.hidden = options.showIcons !== true; });
        const dividers = node.querySelectorAll?.('[data-nexus-ui-slot="separator"]') ?? [];
        if (Object.hasOwn(options, "showDividers")) dividers.forEach(slot => { slot.hidden = options.showDividers !== true; });
      }
      if (type === "tabs" && node.dataset.nexusSystemUiPreview === "true") {
        const orientation = options.orientation === "vertical" ? "vertical" : "horizontal";
        if (node.dataset) {
          node.dataset.orientation = orientation;
          if (Object.hasOwn(options, "selectedIndex")) node.dataset.selectedIndex = String(Math.max(0, Math.min(3, Number(options.selectedIndex) || 0)));
          if (Object.hasOwn(options, "showIndicator")) node.dataset.indicator = String(options.showIndicator === true);
          if (Object.hasOwn(options, "fullWidth")) node.dataset.fullWidth = String(options.fullWidth === true);
        }
        node.setAttribute?.("aria-orientation", orientation);
        const selectedIndex = Number(node.dataset.selectedIndex) || 0;
        node.querySelectorAll?.('[role="tab"]').forEach((tab, index) => {
          const selected = index === selectedIndex;
          tab.setAttribute?.("aria-selected", String(selected));
          tab.setAttribute?.("tabindex", selected ? "0" : "-1");
        });
      }
      if ((type === "panel" || type === "card") && node.dataset.nexusSystemUiPreview === "true") {
        if (options.elevation) node.dataset.elevation = options.elevation;
        if (node.style) {
          if (Object.hasOwn(options, "padding")) node.style.setProperty?.("--nexus-surface-padding", Number(options.padding) + "px");
          if (Object.hasOwn(options, "borderRadius")) node.style.setProperty?.("--nexus-system-ui-radius", Number(options.borderRadius) + "px");
          if (type === "panel" && Object.hasOwn(options, "fullWidth")) node.style.width = options.fullWidth ? "100%" : "";
        }
        if (type === "card" && Object.hasOwn(options, "clickable")) node.dataset.clickable = String(options.clickable === true);
        const optionalSlots = type === "panel"
          ? [["header", "showHeader"], ["footer", "showFooter"]]
          : [["media", "showMedia"], ["actions", "showActions"]];
        for (const [slotName, optionName] of optionalSlots) {
          const slot = node.querySelector?.('[data-nexus-ui-slot="' + slotName + '"]');
          if (slot && Object.hasOwn(options, optionName)) slot.hidden = options[optionName] !== true;
        }
      }

      // Live application adapters are intentionally presentation-only. They do
      // not hide native controls, change selected values, or alter Foundry window
      // geometry; structural options remain confined to the documentation preview.
      if (node.dataset.nexusSystemUiPreview !== "true") {
        const setVariable = (name, value) => {
          if (node.style?.setProperty && value !== undefined && value !== null) node.style.setProperty(name, String(value));
        };
        if (type === "panel" || type === "card") {
          if (options.elevation) node.dataset.elevation = options.elevation;
          if (Object.hasOwn(options, "borderRadius")) setVariable("--nexus-system-ui-radius", Number(options.borderRadius) + "px");
          if (Object.hasOwn(options, "padding")) setVariable("--nexus-system-ui-padding", Number(options.padding) + "px");
          if (type === "card" && Object.hasOwn(options, "clickable")) node.dataset.clickable = String(options.clickable === true);
        }
        if (type === "menu") {
          if (Object.hasOwn(options, "minWidth")) setVariable("--nexus-popup-min-width", Number(options.minWidth) + "px");
          if (Object.hasOwn(options, "itemHeight")) setVariable("--nexus-popup-item-height", Number(options.itemHeight) + "px");
          if (Object.hasOwn(options, "showIcons")) node.dataset.showIcons = String(options.showIcons === true);
          if (Object.hasOwn(options, "showDividers")) node.dataset.showDividers = String(options.showDividers === true);
        }
        if (type === "tabs") {
          if (options.orientation) node.dataset.orientation = options.orientation;
          if (Object.hasOwn(options, "showIndicator")) node.dataset.indicator = String(options.showIndicator === true);
          if (Object.hasOwn(options, "fullWidth")) node.dataset.fullWidth = String(options.fullWidth === true);
        }
        if (type === "popover") {
          if (Object.hasOwn(options, "borderRadius")) {
            setVariable("--nexus-system-ui-radius", Number(options.borderRadius) + "px");
            setVariable("--nexus-popup-radius", Number(options.borderRadius) + "px");
          }
          if (options.elevation) node.dataset.elevation = options.elevation;
        }
        if (type === "dialog" && options.elevation) node.dataset.elevation = options.elevation;
        if (type === "window" || type === "floating-panel") {
          if (Object.hasOwn(options, "borderRadius")) setVariable("--nexus-system-ui-radius", Number(options.borderRadius) + "px");
          if (options.elevation) node.dataset.elevation = options.elevation;
        }
        if (type === "badge") {
          if (options.color) node.dataset.color = options.color;
          if (options.color === "custom" && /^#[0-9a-f]{6}$/i.test(String(options.customColor ?? ""))) setVariable("--nexus-badge-accent", options.customColor);
        }
        if (type === "divider") {
          if (options.orientation) node.dataset.orientation = options.orientation;
          if (Object.hasOwn(options, "thickness")) setVariable("--nexus-divider-thickness", Number(options.thickness) + "px");
        }
      }
      node.querySelectorAll?.("[data-nexus-ui-slot]").forEach(slot => {
        if (options.variant) slot.dataset.variant = options.variant;
        if (options.size) slot.dataset.size = options.size;
        if (node.dataset?.state) slot.dataset.state = node.dataset.state;
      });
    }
  };

  const apply = () => {
    const root = documentRef?.documentElement;
    const resolved = getEffectiveTheme();
    if (!root?.style || !themeTokens[resolved.theme]) return resolved;
    if (!hasOriginalDatasetTheme) {
      originalDatasetTheme = root.dataset?.theme;
      hasOriginalDatasetTheme = true;
    }
    applyThemeTokens(root, profileToThemeLayout(resolved.profile), values => {
      if (originalInlineTokens) return;
      originalInlineTokens = new Map();
      for (const key of Object.keys(values)) {
        originalInlineTokens.set(key, {
          value: root.style.getPropertyValue?.(key) ?? "",
          priority: root.style.getPropertyPriority?.(key) ?? ""
        });
      }
    });
    const customCss = [buildDesignCustomCss(resolved.profile.customCss), buildSheetUIComponentCss(resolved.profile.componentStyles), buildSystemUIComponentCss(resolved.profile.systemComponentStyles)].filter(Boolean).join("\n");
    applyComponentOptions(documentRef, resolved.profile);
    applySystemUIOptions(documentRef, resolved.profile);
    let style = documentRef?.getElementById?.("nexus-design-custom-css");
    if (customCss) { if (!style) { style = documentRef?.createElement?.("style"); if (style) { style.id = "nexus-design-custom-css"; (documentRef?.head ?? root).append?.(style); } } if (style) style.textContent = customCss; } else style?.remove?.();
    root.classList?.add("nexus-design-system");
    if (root.dataset) {
      root.dataset.nexusDesignSystem = "true";
      root.dataset.nexusTheme = resolved.theme;
      root.dataset.nexusThemeSource = previewProfile ? "preview" : resolved.source;
      root.dataset.nexusThemeAppearance = resolved.theme === "light" ? "light" : "dark";
      root.dataset.nexusContrast = resolved.profile.accessibility.contrast;
      root.dataset.nexusReducedMotion = String(resolved.profile.accessibility.reducedMotion);
    }
    return resolved;
  };

  const canEditScope = scope => scope === "world"
    ? gameRef?.user?.isGM === true
    : scope === "user" && readSetting(gameRef, WORLD_OVERRIDE_SETTING, true) !== false;

  const saveProfile = async (raw, scope = "world") => {
    if (!canEditScope(scope)) throw new Error(scope === "world"
      ? "Somente o Mestre pode alterar a aparência da campanha."
      : "A campanha não permite temas individuais.");
    const profile = normalizeDesignProfile(raw);
    const isUser = scope === "user";
    const profileKey = isUser ? USER_PROFILE_SETTING : WORLD_PROFILE_SETTING;
    const themeKey = isUser ? USER_THEME_SETTING : WORLD_THEME_SETTING;
    // Recovery snapshot: raw stored profile of an older schema, taken once and never overwritten.
    const snapshotKey = isUser ? USER_PROFILE_SNAPSHOT_SETTING : WORLD_PROFILE_SNAPSHOT_SETTING;
    const storedSnapshot = readSetting(gameRef, snapshotKey, null);
    const snapshot = resolveLegacySnapshot(storedSnapshot, readSetting(gameRef, profileKey, null));
    if (snapshot && snapshot !== storedSnapshot) await gameRef.settings.set(SYSTEM_ID, snapshotKey, snapshot);
    await gameRef.settings.set(SYSTEM_ID, profileKey, profile);
    await gameRef.settings.set(SYSTEM_ID, themeKey, profile.preset);
    if (isUser) await gameRef.settings.set(SYSTEM_ID, USER_MODE_SETTING, "personal");
    previewProfile = null;
    refresh();
    return profile;
  };

  /** Returns the recovery snapshot of a scope, or null when none was taken. */
  const getProfileSnapshot = (scope = "world") => {
    const snapshot = readSetting(gameRef, scope === "user" ? USER_PROFILE_SNAPSHOT_SETTING : WORLD_PROFILE_SNAPSHOT_SETTING, null);
    return isValidLegacySnapshot(snapshot) ? JSON.parse(JSON.stringify(snapshot)) : null;
  };

  /** Explicit recovery: writes the raw pre-conversion profile back. The snapshot itself is kept. */
  const restoreProfileSnapshot = async (scope = "world") => {
    if (!canEditScope(scope)) throw new Error("Sem permissão para restaurar a aparência deste escopo.");
    const snapshot = getProfileSnapshot(scope);
    if (!snapshot) throw new Error("Não há cópia de segurança para restaurar.");
    await gameRef.settings.set(SYSTEM_ID, scope === "user" ? USER_PROFILE_SETTING : WORLD_PROFILE_SETTING, snapshot.profile);
    previewProfile = null;
    refresh();
    return snapshot;
  };

  const preview = raw => {
    previewProfile = normalizeDesignProfile(raw);
    return apply();
  };

  const clearPreview = () => {
    previewProfile = null;
    return apply();
  };

  const refresh = () => {
    try {
      apply();
      // Open NEXUS sheets re-scope their local theme when the effective profile or policy changes.
      hooks?.callAll?.("nexusDesignApplied");
    }
    catch (error) { console.error("NEXUS | Não foi possível aplicar o Design System.", error); }
  };

  const onRenderApplication = (application, element) => {
    const name = application?.constructor?.name ?? "";
    const tabName = String(application?.tabName ?? "").toLowerCase();
    const isNexusApplication = element?.classList?.contains?.("nexus")
      || element?.classList?.contains?.("nexus-window")
      || element?.classList?.contains?.("nexus-panel-window")
      || element?.classList?.contains?.("nexus-system-dialog")
      || name.startsWith("Nexus");
    const isCoreConfiguration = CORE_CONFIGURATION_NAMES.has(name);

    if (isCoreConfiguration) {
      element?.classList?.add("nexus-themed-application");
      element?.classList?.add("nexus-themed-configuration");
      return;
    }
    if (!isNexusApplication && !CORE_DIRECTORY_NAMES.has(name) && !CORE_TAB_NAMES.has(tabName)) return;
    element?.classList?.add("nexus-themed-application");
    if (CORE_DIRECTORY_NAMES.has(name) || ["actors", "cards", "items", "journal", "macros", "playlists", "rolltables", "scenes", "compendium"].includes(tabName)) {
      element?.classList?.add("nexus-themed-directory");
    }
    if (isNexusApplication) element?.classList?.add("nexus-design-surface");
    if (isNexusApplication) {
      // Mark only unbound controls owned by NEXUS applications. Actor sheets,
      // Canvas and registered sheet widgets remain a separate customization domain.
      const markSystemControls = (selector, type) => {
        element?.querySelectorAll?.(selector).forEach(control => {
          if (!control?.dataset || control.closest?.(".nexus-sheet, .nexus-canvas, .nexus-component, .nexus-ui-component")) return;
          if (control.dataset.nexusUiType || control.dataset.nexusSystemUi || control.hasAttribute?.("data-nexus-ui-slot")) return;
          control.dataset.nexusSystemUi = type;
        });
      };
      markSystemControls('button:not([data-nexus-ui-type]):not([data-nexus-system-ui]):not([data-nexus-ui-slot])', "button");
      markSystemControls('input:not([type]):not([data-nexus-ui-type]):not([data-nexus-system-ui]),input[type="text"]:not([data-nexus-ui-type]):not([data-nexus-system-ui]),input[type="search"]:not([data-nexus-ui-type]):not([data-nexus-system-ui]),input[type="email"]:not([data-nexus-ui-type]):not([data-nexus-system-ui]),input[type="number"]:not([data-nexus-ui-type]):not([data-nexus-system-ui]),input[type="url"]:not([data-nexus-ui-type]):not([data-nexus-system-ui]),input[type="password"]:not([data-nexus-ui-type]):not([data-nexus-system-ui]),input[type="date"]:not([data-nexus-ui-type]):not([data-nexus-system-ui]),input[type="time"]:not([data-nexus-ui-type]):not([data-nexus-system-ui]),input[type="datetime-local"]:not([data-nexus-ui-type]):not([data-nexus-system-ui])', "text-field");
      markSystemControls('textarea:not([data-nexus-ui-type]):not([data-nexus-system-ui])', "textarea");
      markSystemControls('select:not([data-nexus-ui-type]):not([data-nexus-system-ui])', "select");
      markSystemControls('input[type="checkbox"][role="switch"]:not([data-nexus-ui-type]):not([data-nexus-system-ui]),.switch input[type="checkbox"]:not([data-nexus-ui-type]):not([data-nexus-system-ui])', "switch");
      markSystemControls('input[type="checkbox"]:not([role="switch"]):not([data-nexus-ui-type]):not([data-nexus-system-ui])', "checkbox");
      markSystemControls('input[type="radio"]:not([data-nexus-ui-type]):not([data-nexus-system-ui])', "radio");

      // Map only known NEXUS-owned interface surfaces. These selectors deliberately
      // avoid generic Foundry containers and sheet/canvas content.
      const markSystemSurfaces = (selector, type) => {
        const nodes = [
          ...(element?.matches?.(selector) ? [element] : []),
          ...(element?.querySelectorAll?.(selector) ?? [])
        ];
        for (const surface of nodes) {
          if (!surface?.dataset || surface.closest?.(".nexus-sheet, .nexus-canvas, .nexus-component, .nexus-ui-component")) continue;
          if (surface.dataset.nexusUiType || surface.dataset.nexusSystemUi || surface.hasAttribute?.("data-nexus-ui-slot")) continue;
          surface.dataset.nexusSystemUi = type;
        }
      };
      markSystemSurfaces(".nexus-component-inspector, .nexus-settings-panel, .nexus-library-section-panel, .nexus-library-details", "panel");
      markSystemSurfaces(".nexus-library-generic-card, .nexus-library-resource-preview-summary", "card");
      markSystemSurfaces(".nexus-menu-panel, .nexus-library-new-menu, .nexus-library-actions-popover", "menu");
      markSystemSurfaces(".nexus-library-tabs, .nexus-library-inspector-tabs", "tabs");
      markSystemSurfaces(".nexus-library-list-filter-popover", "popover");
      markSystemSurfaces(".nexus-system-dialog", "dialog");
      markSystemSurfaces(".nexus-panel-window, .nexus-library-application", "window");
      markSystemSurfaces(".nexus-tool-panel", "floating-panel");
      markSystemSurfaces(".nexus-library-shortcut-badge", "badge");
      markSystemSurfaces(".nexus-library-commandbar-separator", "divider");

      const profile = getEffectiveTheme().profile;
      applyComponentOptions(element, profile);
      applySystemUIOptions(element, profile);
    }
  };

  const register = () => {
    if (installed) return;
    installed = true;
    registerSetting(gameRef, WORLD_THEME_SETTING, {
      name: "Tema padrão da campanha",
      hint: "Define a aparência compartilhada do NEXUS para este mundo.",
      scope: "world",
      config: false,
      type: String,
      choices: themeChoices,
      default: DEFAULT_DESIGN_THEME,
      requiresReload: false,
      onChange: refresh
    });
    registerSetting(gameRef, WORLD_OVERRIDE_SETTING, {
      name: "Permitir temas individuais",
      hint: "Quando desativado, todos seguem o tema definido para a campanha.",
      scope: "world",
      config: false,
      type: Boolean,
      default: true,
      requiresReload: false,
      onChange: refresh
    });
    registerSetting(gameRef, USER_MODE_SETTING, {
      name: "Minha preferência de aparência",
      hint: "Escolha seguir a campanha, usar o padrão NEXUS ou aplicar um tema individual, se permitido pelo mestre.",
      scope: "user",
      config: false,
      type: String,
      choices: DESIGN_MODE_CHOICES,
      default: "world",
      requiresReload: false,
      onChange: refresh
    });
    registerSetting(gameRef, USER_THEME_SETTING, {
      name: "Meu tema pessoal",
      hint: "Tema utilizado quando sua preferência estiver definida como Minha aparência.",
      scope: "user",
      config: false,
      type: String,
      choices: themeChoices,
      default: DEFAULT_DESIGN_THEME,
      requiresReload: false,
      onChange: refresh
    });
    registerSetting(gameRef, WORLD_PROFILE_SETTING, {
      name: "Perfil visual da campanha",
      hint: "Perfil visual avançado editado pelo Estúdio de Aparência.",
      scope: "world",
      config: false,
      type: Object,
      default: {},
      onChange: refresh
    });
    for (const [key, scope] of [[WORLD_PROFILE_SNAPSHOT_SETTING, "world"], [USER_PROFILE_SNAPSHOT_SETTING, "user"]]) {
      registerSetting(gameRef, key, {
        name: "Cópia de segurança do perfil visual",
        hint: "Cópia única do perfil anterior à conversão de schema; usada apenas para recuperação.",
        scope,
        config: false,
        type: Object,
        default: {}
      });
    }
    registerSetting(gameRef, USER_PROFILE_SETTING, {
      name: "Perfil visual pessoal",
      hint: "Perfil visual avançado deste usuário.",
      scope: "user",
      config: false,
      type: Object,
      default: {},
      onChange: refresh
    });
    if (typeof hooks?.once === "function") {
      hooks.once("ready", refresh);
    } else {
      refresh();
    }
    if (typeof hooks?.on === "function") {
      const renderHookId = hooks.on("renderApplicationV2", onRenderApplication);
      if (renderHookId) hookIds.push(renderHookId);
      const settingHookId = hooks.on("updateSetting", refresh);
      if (settingHookId) hookIds.push(settingHookId);
    }
  };

  const uninstall = () => {
    if (typeof hooks?.off === "function") for (const id of hookIds) hooks.off(id);
    hookIds.length = 0;
    const root = documentRef?.documentElement;
    root?.classList?.remove("nexus-design-system");
    if (root?.style && originalInlineTokens) {
      for (const [key, original] of originalInlineTokens) {
        if (original.value) root.style.setProperty(key, original.value, original.priority);
        else root.style.removeProperty?.(key);
      }
    }
    originalInlineTokens = null;
    if (root?.dataset) {
      delete root.dataset.nexusDesignSystem;
      delete root.dataset.nexusTheme;
      delete root.dataset.nexusThemeSource;
      delete root.dataset.nexusThemeAppearance;
      delete root.dataset.nexusContrast;
      delete root.dataset.nexusReducedMotion;
      if (originalDatasetTheme === undefined) delete root.dataset.theme;
      else root.dataset.theme = originalDatasetTheme;
    }
    originalDatasetTheme = undefined;
    hasOriginalDatasetTheme = false;
    installed = false;
  };

  register();
  const registerStudio = ApplicationClass => {
    if (typeof ApplicationClass !== "function" || typeof gameRef?.settings?.registerMenu !== "function") return false;
    const menuKey = "designStudio";
    if (gameRef.settings.menus?.has?.(`${SYSTEM_ID}.${menuKey}`)) return false;
    gameRef.settings.registerMenu(SYSTEM_ID, menuKey, {
      name: "Estúdio de Aparência",
      label: "Abrir Estúdio",
      hint: "Personalize paleta, tipografia, densidade, acessibilidade e perfis visuais.",
      icon: "fa-solid fa-palette",
      type: ApplicationClass,
      restricted: false
    });
    return true;
  };

  return {
    apply,
    getEffectiveTheme,
    getProfile,
    canEditScope,
    saveProfile,
    getProfileSnapshot,
    restoreProfileSnapshot,
    preview,
    clearPreview,
    applySystemUIOptionsTo(scope) {
      applySystemUIOptions(scope, getEffectiveTheme().profile);
    },
    registerStudio,
    uninstall
  };
}
