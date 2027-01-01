import {
  createDefaultDesignProfile,
  applyDesignPreset,
  restoreDesignPalette,
  normalizeDesignProfile,
  getDesignProfileDiagnostics,
  exportDesignProfile,
  importDesignProfile,
  exportDesignTheme,
  importDesignTheme,
  exportDesignThemeCss,
  importDesignThemeCss,
  DESIGN_PROFILE_PALETTE_KEYS,
  DESIGN_COMPONENT_CATEGORIES,
  DESIGN_FONT_CHOICES,
  DESIGN_DENSITY_CHOICES,
  DESIGN_RADIUS_CHOICES,
  DESIGN_BORDER_STYLE_CHOICES,
  DESIGN_CONTRAST_CHOICES,
} from "../core/design-profile.js";
import { DESIGN_THEME_CHOICES, DESIGN_MODE_CHOICES } from "../core/design-constants.js";
import { validateDesignCss } from "../core/design-custom-css.js";
import { validateSystemUIComponentCss } from "../core/system-ui-custom-css.js";
import { generateSystemUIComponentCode } from "../core/system-ui-component-code.js";
import { SYSTEM_UI_COMPONENT_CATEGORIES, SYSTEM_UI_NAV_GROUPS, SYSTEM_UI_CASCADE_COMPONENT_IDS, listSystemUIComponents, getSystemUIComponent, getSystemUIPropLabel, SYSTEM_UI_STRUCTURE_CONTROLS, getSystemUIChoiceLabel } from "../core/system-ui-components.js";
import { getSystemUIGlobalTokens, resolveSystemUIProp, setSystemUIOverride, clearSystemUIOverride, resetSystemUILevel } from "../core/system-ui-resolver.js";

// Foundry's deepClone may preserve non-extensible descriptors on frozen
// submenu options. ApplicationV2 mutates its merged position object, so clone
// plain configuration trees into fresh writable objects before passing them on.
const clone = value => {
  if (Array.isArray(value)) return value.map(clone);
  if (value && typeof value === "object") {
    // Application options may be frozen objects with custom prototypes. Foundry's
    // deepClone can preserve those descriptors, so copy enumerable configuration
    // data into fresh plain objects instead of delegating to deepClone.
    const mutable = {};
    // Foundry submenu option bags can inherit their position object from a
    // frozen prototype. Flatten enumerable inherited settings as well.
    for (const key in value) {
      if (key === "__proto__" || key === "prototype" || key === "constructor") continue;
      mutable[key] = clone(value[key]);
    }
    return mutable;
  }
  return value;
};

function setPath(target, path, value) {
  const parts = String(path).split(".");
  if (parts.length === 1 && parts[0] === "name") { target.name = String(value).slice(0, 64); return true; }
  if (parts.length === 2 && ["palette", "typography", "layout", "accessibility"].includes(parts[0])) {
    target[parts[0]] ??= {};
    target[parts[0]][parts[1]] = value;
    return true;
  }
  if (parts.length === 3 && parts[0] === "components" && Object.hasOwn(DESIGN_COMPONENT_CATEGORIES, parts[1])
    && ["background", "text", "border", "borderStyle", "borderWidth", "radius"].includes(parts[2])) {
    target.components ??= {};
    target.components[parts[1]] ??= {};
    target.components[parts[1]][parts[2]] = value;
    return true;
  }
  return false;
}

const DESIGN_STUDIO_PREVIEW_TEMPLATES = Object.freeze({
  actions: "systems/nexus/templates/apps/design-studio/previews/actions.hbs",
  inputs: "systems/nexus/templates/apps/design-studio/previews/inputs.hbs",
  selection: "systems/nexus/templates/apps/design-studio/previews/selection.hbs",
  surfaces: "systems/nexus/templates/apps/design-studio/previews/surfaces.hbs",
  navigation: "systems/nexus/templates/apps/design-studio/previews/navigation.hbs",
  overlays: "systems/nexus/templates/apps/design-studio/previews/overlays.hbs",
  feedback: "systems/nexus/templates/apps/design-studio/previews/feedback.hbs",
  structure: "systems/nexus/templates/apps/design-studio/previews/structure.hbs"
});

const DESIGN_STUDIO_CUSTOMIZATION_IDS = Object.freeze([
  "palette", "styles", "structure", "typography", "layout", "accessibility", "advanced", "preferences"
]);

// Opções cujo valor muda a MARCAÇÃO da prévia (não só atributos que o adapter reescreve). Editá-las exige
// renderizar o partial de novo; tests/design-studio-preview-behavior.test.mjs deriva esta lista do comportamento real.
export const PREVIEW_STRUCTURAL_OPTIONS = Object.freeze({
  "text-field": ["error"], textarea: ["error"], select: ["clearable", "error"],
  chip: ["selectable", "selected", "label"], accordion: ["defaultExpanded"],
  dialog: ["showCloseButton"], "floating-panel": ["placement", "showCloseButton"]
});

/**
 * Human-readable origin of a resolved visual value, naming the exact level it comes from.
 * `names` = { family, component, variant } labels of the current selection.
 */
function describeSystemUIOrigin(origin, names = {}) {
  switch (origin) {
    case "variant": return `Personalizado na variante ${names.variant ?? ""}`.trim();
    case "component": return `Personalizado em ${names.component ?? "este componente"}`;
    case "family": return `Herdado da família ${names.family ?? ""}`.trim();
    case "global": return "Herdado das configurações globais";
    default: return "Padrão do catálogo";
  }
}

export function createDesignStudioApplicationClass({
  ApplicationV2,
  HandlebarsApplicationMixin,
  design,
  library = null,
  renderTemplate = globalThis.renderTemplate
} = {}) {
  if (typeof ApplicationV2 !== "function" || typeof HandlebarsApplicationMixin !== "function") {
    throw new TypeError("ApplicationV2 e HandlebarsApplicationMixin são obrigatórios.");
  }
  if (!design || typeof design.getProfile !== "function" || typeof design.saveProfile !== "function") {
    throw new TypeError("O serviço de aparência NEXUS é obrigatório.");
  }

  const BaseApplication = HandlebarsApplicationMixin(ApplicationV2);
  // Keep this application's defaults independent from Foundry's frozen
  // Settings submenu option bags. V14 merges nested position settings during
  // ApplicationV2 construction; minWidth/minHeight can trigger mutation of a
  // non-extensible position object in the native Settings flow.
  // The Studio owns its geometry (three columns need more room than the Library).
  // The initial size is capped to the viewport; the window stays freely resizable.
  const DESIGN_STUDIO_WINDOW = Object.freeze({ width: 1200, height: 760, margin: 32 });
  const defaultOptions = {
    id: "nexus-design-studio",
    classes: ["nexus", "nexus-design-studio"],
    position: { width: 1200, height: 760 },
    window: {
      title: "Estúdio de Aparência NEXUS",
      icon: "fa-solid fa-palette",
      frame: true,
      positioned: true,
      resizable: true
    }
  };

  const DESIGN_EDIT_STATE_LABELS = Object.freeze({
    saved: "Salvo",
    applied: "Prévia aplicada · não salvo",
    draft: "Rascunho · CSS inválido não aplicado"
  });

  const getDesignStudioInitialSize = () => {
    const viewport = globalThis.window ?? globalThis;
    const fit = (wanted, available) => Number.isFinite(available) && available > 0
      ? Math.max(1, Math.min(wanted, Math.floor(available - DESIGN_STUDIO_WINDOW.margin))) : wanted;
    return { width: fit(DESIGN_STUDIO_WINDOW.width, viewport.innerWidth), height: fit(DESIGN_STUDIO_WINDOW.height, viewport.innerHeight) };
  };

  return class NexusDesignStudio extends BaseApplication {
    // UI selection is session state, not profile data or a Foundry setting.
    // Reopening the Studio in the same page session restores the last workspace.
    static lastSelectedComponentType = "button";
    static lastSelectedCustomization = "palette";
    static lastSelectedWorkTab = "appearance";
    static lastSystemUILevel = "component";
    static lastSystemUIVariant = "contained";

    static get DEFAULT_OPTIONS() {
      // Foundry may normalize nested ApplicationV2 options in-place. Return a
      // fresh mutable tree for every access instead of sharing freeze-prone state.
      return clone(defaultOptions);
    }
    static PARTS = { main: { template: "systems/nexus/templates/apps/design-studio.hbs" } };

    constructor(_submenuOptions = {}) {
      // Foundry V14 Settings submenu passes its own frozen position options to
      // the registered ApplicationV2 class. This studio owns its window
      // geometry, so intentionally discard those injected options rather than
      // forwarding a non-extensible position object into ApplicationV2.
      super({ position: getDesignStudioInitialSize() });
      design.application = this;
      this._target = globalThis.game?.user?.isGM ? "world" : "user";
      this._library = library;
      this._draft = null;
      this._dirty = false;
      this._previewing = false;
      this._busy = false;
      this._selectedComponentType = getSystemUIComponent(this.constructor.lastSelectedComponentType)
        ? this.constructor.lastSelectedComponentType : "button";
      this._selectedCustomization = DESIGN_STUDIO_CUSTOMIZATION_IDS.includes(this.constructor.lastSelectedCustomization)
        ? this.constructor.lastSelectedCustomization : "palette";
      this._restoreComponentFocus = false;
      this._componentSearchQuery = "";
      this._componentTreeScrollTop = 0;
      this._customizationScrollTop = 0;
      this._editorScrollTop = 0;
      this._preserveComponentOverrides = true;
      this._systemUILevel = ["family", "component", "variant"].includes(this.constructor.lastSystemUILevel) ? this.constructor.lastSystemUILevel : "component";
      this._systemUIVariant = this.constructor.lastSystemUIVariant || "contained";
      // Variante de PRÉVIA por componente: escolha temporária de sessão, nunca persistida (o perfil guarda a variante configurada).
      this._previewVariants = {};
    }

    // Variante exibida na prévia: a temporária, se válida; senão a configurada no perfil; senão a primeira do catálogo.
    _effectiveVariant(type) {
      const definition = getSystemUIComponent(type);
      if (!definition) return null;
      const preview = this._previewVariants?.[type];
      const configured = this._draft?.systemComponentOptions?.[type]?.variant;
      return [preview, configured].find(value => definition.variants.includes(value)) ?? definition.variants[0];
    }

    // Perfil usado SÓ para prévia e código: o rascunho com as variantes temporárias aplicadas. O rascunho nunca é alterado.
    _viewProfile() {
      const draft = this._draft;
      const entries = Object.entries(this._previewVariants ?? {}).filter(([type, value]) => getSystemUIComponent(type)?.variants.includes(value) && draft?.systemComponentOptions?.[type]?.variant !== value);
      if (!draft || !entries.length) return draft;
      const options = { ...(draft.systemComponentOptions ?? {}) };
      for (const [type, value] of entries) options[type] = { ...(options[type] ?? {}), variant: value };
      return { ...draft, systemComponentOptions: options };
    }

    _setSelectedComponentType(value) {
      if (!getSystemUIComponent(value)) return false;
      this._selectedComponentType = value;
      this.constructor.lastSelectedComponentType = value;
      return true;
    }

    // Abas da bancada: só existem as que o componente selecionado suporta.
    _availableWorkTabs(prepared) {
      const tabs = [];
      if (prepared.selectedSystemUIEnabled) tabs.push({ id: "appearance", label: "Aparência" });
      tabs.push({ id: "behavior", label: "Comportamento" });
      if (prepared.selectedSystemComponent?.id === "button") tabs.push({ id: "compare", label: "Comparar" });
      if (prepared.selectedSystemComponentCode) tabs.push({ id: "code", label: "Código" });
      if (prepared.selectedSystemComponent?.examples?.length) tabs.push({ id: "examples", label: "Exemplos" });
      return tabs;
    }

    _setSelectedWorkTab(value, tabs) {
      if (!tabs.some(tab => tab.id === value)) return false;
      this._selectedWorkTab = value;
      this.constructor.lastSelectedWorkTab = value;
      return true;
    }

    // "Estrutura": controles de família (contêiner/borda dos botões, estilo das abas) sobre o nível família do cascade.
    _structureGroups() {
      const systemUI = this._draft?.systemUI;
      const groups = new Map();
      for (const [familyId, prop] of SYSTEM_UI_STRUCTURE_CONTROLS) {
        const schema = this._structureSchema(familyId, prop);
        if (!schema) continue;
        const stored = systemUI?.families?.[familyId]?.[prop];
        const group = groups.get(familyId) ?? { familyId, label: SYSTEM_UI_COMPONENT_CATEGORIES[familyId].label, controls: [] };
        group.controls.push({
          prop, familyId, label: getSystemUIPropLabel(prop), overridden: stored !== undefined,
          choices: schema.values.map(value => ({ value, label: getSystemUIChoiceLabel(value), selected: value === (stored ?? schema.default) }))
        });
        groups.set(familyId, group);
      }
      return [...groups.values()];
    }

    _structureSchema(familyId, prop) {
      return listSystemUIComponents({ category: familyId }).map(item => getSystemUIComponent(item.id)).find(def => def.props[prop])?.props[prop] ?? null;
    }

    _setStructure(familyId, prop, value) {
      const pair = SYSTEM_UI_STRUCTURE_CONTROLS.find(([family, name]) => family === familyId && name === prop);
      if (!pair || !this._draft) return false;
      const schema = this._structureSchema(familyId, prop);
      if (!schema?.values.includes(value)) return false;
      const target = { level: "family", familyId };
      this._draft.systemUI = value === schema.default
        ? clearSystemUIOverride(this._draft.systemUI, target, prop)
        : setSystemUIOverride(this._draft.systemUI, target, prop, value);
      this._draft = normalizeDesignProfile(this._draft);
      this._dirty = true;
      return true;
    }

    // Escopo de edição dirigido pela árvore: família, componente ou variante.
    _selectScope({ level, familyId, componentId, variant }) {
      const previous = [this._selectedComponentType, this._systemUILevel, this._effectiveVariant(this._selectedComponentType)].join("|");
      const type = componentId ?? (familyId && getSystemUIComponent(this._selectedComponentType)?.category !== familyId
        ? listSystemUIComponents({ category: familyId })[0]?.id : this._selectedComponentType);
      // Valida tudo antes de mudar qualquer estado: uma seleção inválida não altera o contexto parcialmente.
      const definition = type ? getSystemUIComponent(type) : null;
      if (!definition || !["family", "component", "variant"].includes(level)) return false;
      if (level === "variant" && !(variant && definition.variants.includes(variant))) return false;
      this._setSelectedComponentType(type);
      this._systemUILevel = level;
      this.constructor.lastSystemUILevel = level;
      if (level === "variant") {
        // Escolher a variante é só uma escolha de visualização: o perfil e o estado "modificado" não mudam.
        (this._previewVariants ??= {})[type] = variant;
      }
      this._systemUIVariant = this._effectiveVariant(type);
      this.constructor.lastSystemUIVariant = this._systemUIVariant;
      return previous !== [this._selectedComponentType, this._systemUILevel, this._systemUIVariant].join("|");
    }

    _setSelectedCustomization(value) {
      if (!DESIGN_STUDIO_CUSTOMIZATION_IDS.includes(value)) return false;
      this._selectedCustomization = value;
      this.constructor.lastSelectedCustomization = value;
      return true;
    }

    // Estados de edição: "saved" (persistido), "applied" (prévia reflete o rascunho,
    // ainda não salvo) e "draft" (há texto de CSS inválido que a prévia não reflete).
    get _dirty() { return this._dirtyFlag === true; }
    set _dirty(value) { this._dirtyFlag = Boolean(value); this._syncEditState(); }

    get _editState() {
      if (this._invalidCss?.size) return "draft";
      return this._dirty ? "applied" : "saved";
    }

    _setCssValidity(key, valid) {
      this._invalidCss ??= new Set();
      if (valid) this._invalidCss.delete(key); else this._invalidCss.add(key);
      this._syncEditState();
    }

    _clearInvalidCss() {
      this._invalidCss?.clear();
      this._syncEditState();
    }

    _syncEditState() {
      const root = this.element;
      if (typeof root?.querySelectorAll !== "function") return;
      const state = this._editState;
      root.querySelectorAll("[data-design-edit-state]").forEach(node => {
        node.dataset.state = state;
        node.textContent = DESIGN_EDIT_STATE_LABELS[state];
      });
      const saveButton = root.querySelector('[data-design-action="save"]');
      if (saveButton) saveButton.disabled = state === "saved";
      const discardButton = root.querySelector('[data-design-action="discard"]');
      if (discardButton) discardButton.disabled = state === "saved";
    }

    async close(options = {}) {
      if (!options?.nexusForce && this._editState !== "saved") {
        const confirm = globalThis.foundry?.applications?.api?.DialogV2?.confirm;
        if (typeof confirm === "function") {
          const accepted = await confirm({
            window: { title: "Fechar sem salvar?" },
            content: "<p>Há alterações de aparência que ainda não foram salvas. Ao fechar, a prévia será desfeita.</p>",
            yes: { label: "Fechar e descartar" },
            no: { label: "Continuar editando" },
            rejectClose: false
          });
          if (!accepted) return this;
        }
      }
      return super.close(options);
    }

    _canRender(options) {
      if (!design.canEditScope("world") && !design.canEditScope("user")) {
        globalThis.ui?.notifications?.warn?.("O Mestre desativou a personalização visual para esta campanha.");
        return false;
      }
      return super._canRender?.(options);
    }

    async _prepareContext(options = {}) {
      const context = await super._prepareContext(options);
      this._draft ??= clone(design.getProfile(this._target));
      if (!["family", "component", "variant"].includes(this._systemUILevel)) this._systemUILevel = "component";
      if (!this._systemUIVariant) this._systemUIVariant = "contained";
      const diagnostics = getDesignProfileDiagnostics(this._draft);
      let worldAllowPlayerOverrides = true;
      let userAppearanceMode = "world";
      try { worldAllowPlayerOverrides = globalThis.game?.settings?.get?.("nexus", "designAllowPlayerOverrides") !== false; } catch {}
      try { userAppearanceMode = String(globalThis.game?.settings?.get?.("nexus", "designUserMode") ?? "world"); } catch {}
      let libraryProfiles = [];
      let libraryUnavailable = false;
      try { libraryProfiles = this._library?.list?.() ?? []; }
      catch (error) {
        libraryUnavailable = true;
        globalThis.console?.warn?.("NEXUS | Biblioteca de Aparências indisponível.", error);
      }
      const selectedDefinition = getSystemUIComponent(this._selectedComponentType) ?? getSystemUIComponent("button");
      if (this._systemUILevel === "variant" && selectedDefinition.variants.length <= 1) this._systemUILevel = "component";
      const variant = this._effectiveVariant(selectedDefinition.id);
      this._systemUIVariant = variant;
      const systemUI = this._draft.systemUI ?? { families: {}, components: {}, orphans: {}, unknown: {} };
      const globalTokens = getSystemUIGlobalTokens(this._draft);
      const selectedFamilyId = selectedDefinition.category;
      const resolvedColor = resolveSystemUIProp(systemUI, selectedDefinition.id, "color", { variant, globals: globalTokens })?.value;
      const selectedSystemUIProperties = Object.entries(selectedDefinition.props)
        .filter(([key, schema]) => schema.role === "style" && (key !== "customColor" || resolvedColor === "custom"))
        .map(([key, schema]) => {
            const resolved = resolveSystemUIProp(systemUI, selectedDefinition.id, key, { variant, globals: globalTokens });
            const bag = this._systemUILevel === "family" ? systemUI.families?.[selectedFamilyId]
              : this._systemUILevel === "variant" ? systemUI.components?.[selectedDefinition.id]?.variants?.[variant]?.props
              : systemUI.components?.[selectedDefinition.id]?.props;
            const choices = (schema.values ?? []).map(value => ({ value, label: getSystemUIChoiceLabel(value), selected: value === resolved?.value }));
            return {
              key, label: getSystemUIPropLabel(key), type: schema.type, value: resolved?.value ?? schema.default,
              min: schema.min, max: schema.max, choices,
              origin: resolved?.origin ?? "default",
              originLabel: describeSystemUIOrigin(resolved?.origin, { family: SYSTEM_UI_COMPONENT_CATEGORIES[selectedFamilyId]?.label, component: selectedDefinition.label, variant: getSystemUIChoiceLabel(variant) }),
              hasOverride: Boolean(bag && Object.hasOwn(bag, key))
            };
          });
      const prepared = {
        ...context,
        profile: this._draft,
        target: this._target,
        selectedCustomization: this._selectedCustomization,
        structureGroups: this._structureGroups(),
        componentSearchQuery: this._componentSearchQuery,
        preserveComponentOverrides: this._preserveComponentOverrides,
        libraryProfiles,
        hasDesignLibrary: Boolean(this._library),
        libraryUnavailable,
        canEditWorld: globalThis.game?.user?.isGM === true,
        canEditUser: design.canEditScope("user"),
        worldAllowPlayerOverrides,
        userAppearanceMode,
        userModeChoices: Object.entries(DESIGN_MODE_CHOICES).map(([value, label]) => ({ value, label, selected: value === userAppearanceMode })),
        profileName: this._draft.name,
        presetLabel: DESIGN_THEME_CHOICES[this._draft.preset] && DESIGN_THEME_CHOICES[this._draft.preset] !== this._draft.name ? DESIGN_THEME_CHOICES[this._draft.preset] : "",
        targetOptions: [
          ...(design.canEditScope("world") ? [{ value: "world", label: "Campanha", selected: this._target === "world" }] : []),
          ...(design.canEditScope("user") ? [{ value: "user", label: "Meu usuário", selected: this._target === "user" }] : [])
        ],
        presetChoices: Object.entries(DESIGN_THEME_CHOICES).map(([value, label]) => ({ value, label, selected: value === this._draft.preset })),
        paletteFields: DESIGN_PROFILE_PALETTE_KEYS.map(key => ({ key, value: this._draft.palette[key], label: ({
          panel: "Painel", surface: "Superfície", input: "Campos", border: "Bordas",
          text: "Texto principal", muted: "Texto secundário", hover: "Realce ao passar",
          scroll: "Trilho de rolagem", windowHeader: "Cabeçalho de janela", windowContent: "Conteúdo de janela",
          menu: "Menus", placeholder: "Texto auxiliar", resourceButton: "Botões de recursos",
          canvas: "Fundo do Canvas", card: "Cartões", accent: "Cor de destaque",
          highlight: "Destaque forte", button: "Botões"
        })[key] ?? key })),
        fontChoices: Object.entries(DESIGN_FONT_CHOICES).map(([value, label]) => ({ value, label, selected: value === this._draft.typography.family })),
        densityChoices: Object.entries(DESIGN_DENSITY_CHOICES).map(([value, label]) => ({ value, label, selected: value === this._draft.layout.density })),
        radiusChoices: Object.entries(DESIGN_RADIUS_CHOICES).map(([value, label]) => ({ value, label, selected: value === this._draft.layout.radius })),
        contrastChoices: Object.entries(DESIGN_CONTRAST_CHOICES).map(([value, label]) => ({ value, label, selected: value === this._draft.accessibility.contrast })),
        borderStyleChoices: Object.entries(DESIGN_BORDER_STYLE_CHOICES).map(([value, label]) => ({ value, label })),
        componentStyleCategories: Object.entries(DESIGN_COMPONENT_CATEGORIES).map(([key, category]) => ({
          key,
          label: category.label,
          description: category.description,
          ...(this._draft.components?.[key] ?? {}),
          customCss: this._draft.customCss?.[key] ?? ""
        })),
        diagnostics,
        warnings: diagnostics.warnings,
        dirty: this._dirty,
        editState: this._editState,
        editStateLabel: DESIGN_EDIT_STATE_LABELS[this._editState],
        systemComponentCategories: Object.entries(SYSTEM_UI_COMPONENT_CATEGORIES).map(([value, category]) => ({ value, label: category.label, description: category.description })),
        systemComponentGroups: SYSTEM_UI_NAV_GROUPS.map(group => ({
          id: group.id, label: group.label, count: group.components.length, expanded: this._groups().has(group.id),
          components: group.components.map(id => {
            const item = getSystemUIComponent(id);
            const isSelected = id === this._selectedComponentType;
            const hasVariants = isSelected && selectedDefinition.variants.length > 1;
            return {
              id, label: item.label,
              selected: isSelected,
              scopeActive: isSelected && this._systemUILevel === "component",
              // Escopos filhos só aparecem sob o componente selecionado, para a árvore não crescer sem necessidade.
              family: isSelected ? { value: selectedFamilyId, label: SYSTEM_UI_COMPONENT_CATEGORIES[selectedFamilyId]?.label, scopeActive: this._systemUILevel === "family" } : null,
              hasVariants,
              variants: hasVariants
                ? selectedDefinition.variants.map(name => ({ value: name, label: getSystemUIChoiceLabel(name), active: this._systemUILevel === "variant" && name === variant, previewing: name === variant }))
                : []
            };
          })
        })),
        scopeBar: {
          family: {
            value: selectedFamilyId, label: SYSTEM_UI_COMPONENT_CATEGORIES[selectedFamilyId]?.label, active: this._systemUILevel === "family",
            // Texto do botão descreve o efeito (todos os componentes da família); a dica lista quais são.
            buttonLabel: `Todos em ${SYSTEM_UI_COMPONENT_CATEGORIES[selectedFamilyId]?.label}`,
            members: listSystemUIComponents({ category: selectedFamilyId }).map(entry => entry.label).join(", ")
          },
          componentActive: this._systemUILevel === "component",
          variants: selectedDefinition.variants.length > 1
            ? selectedDefinition.variants.map(name => ({ value: name, label: getSystemUIChoiceLabel(name), active: this._systemUILevel === "variant" && name === variant, previewing: name === variant }))
            : []
        },
        selectedSystemComponent: selectedDefinition,
        selectedSystemUILevel: this._systemUILevel,
        selectedSystemUILevelLabel: ({ family: "Família", component: "Componente", variant: "Variante" })[this._systemUILevel],
        selectedSystemUIVariant: variant,
        selectedSystemUIScopePath: [SYSTEM_UI_COMPONENT_CATEGORIES[selectedFamilyId]?.label, ...(this._systemUILevel === "family" ? [] : [selectedDefinition.label]), ...(this._systemUILevel === "variant" ? [getSystemUIChoiceLabel(variant)] : [])].filter(Boolean).join(" › "),
        selectedSystemUIEnabled: SYSTEM_UI_CASCADE_COMPONENT_IDS.includes(selectedDefinition.id),
        selectedSystemUIProperties,
        selectedSystemUIResetLabel: ({ family: "Restaurar família", component: "Restaurar componente", variant: "Restaurar variante" })[this._systemUILevel],
        selectedSystemComponentOptions: (this._draft.systemComponentOptions ?? {})[this._selectedComponentType] ?? {},
        selectedSystemComponentCss: (this._draft.systemComponentStyles ?? {})[this._selectedComponentType] ?? "",
        selectedSystemComponentProperties: Object.entries(selectedDefinition.props).filter(([key, schema]) => SYSTEM_UI_CASCADE_COMPONENT_IDS.includes(this._selectedComponentType) ? schema.role === "behavior" : (key !== "customColor" || (this._draft.systemComponentOptions ?? {})[this._selectedComponentType]?.color === "custom")).map(([key, schema]) => ({
          key,
          label: getSystemUIPropLabel(key),
          type: schema.type,
          value: (this._draft.systemComponentOptions ?? {})[this._selectedComponentType]?.[key] ?? schema.default,
          min: schema.min,
          max: schema.max,
          choices: (schema.values ?? []).map(value => ({ value, label: getSystemUIChoiceLabel(value), selected: value === ((this._draft.systemComponentOptions ?? {})[this._selectedComponentType]?.[key] ?? schema.default) }))
        })),
      }
      // A prévia é renderizada primeiro: o código exportado parte dessa mesma estrutura (fonte única).
      const previewTemplate = DESIGN_STUDIO_PREVIEW_TEMPLATES[prepared.selectedSystemComponent?.category];
      try {
        if (typeof renderTemplate !== "function") {
          throw new Error("A API de renderização de templates do Foundry não está disponível.");
        }
        if (!previewTemplate) {
          throw new Error("Não existe uma prévia registrada para esta família de componentes.");
        }
        prepared.selectedSystemComponentPreview = await renderTemplate(previewTemplate, prepared);
        prepared.previewError = "";
      } catch (error) {
        prepared.selectedSystemComponentPreview = "";
        prepared.previewError = "Não foi possível carregar a prévia deste componente. Verifique a instalação dos templates e o console do Foundry.";
        globalThis.console?.error?.("NEXUS | Falha ao renderizar a prévia do Estúdio de Aparência.", error);
      }
      this._previewMarkup = { id: this._selectedComponentType, html: prepared.selectedSystemComponentPreview };
      prepared.selectedSystemComponentCode = this._generateCode();
      this._componentCode = prepared.selectedSystemComponentCode;
      const workTabs = this._availableWorkTabs(prepared);
      const wanted = this._selectedWorkTab ?? this.constructor.lastSelectedWorkTab;
      this._selectedWorkTab = workTabs.some(tab => tab.id === wanted) ? wanted : workTabs[0].id;
      prepared.workTabs = workTabs.map(tab => ({ ...tab, current: tab.id === this._selectedWorkTab }));
      prepared.selectedWorkTab = this._selectedWorkTab;
      try {
        // Segunda passada: painéis de bancada (Comparar/Código) de componentes que os têm.
        prepared.selectedSystemComponentPanels = previewTemplate && workTabs.some(tab => tab.id === "compare")
          ? await renderTemplate(previewTemplate, { ...prepared, previewPanels: true }) : "";
      } catch (error) {
        prepared.selectedSystemComponentPanels = "";
        globalThis.console?.error?.("NEXUS | Falha ao renderizar os painéis de bancada do Estúdio.", error);
      }
      return prepared;
    }

    /** Garante que o grupo de navegação do componente esteja aberto (seleção nunca fica escondida). */
    _revealGroupOf(componentId) {
      const group = SYSTEM_UI_NAV_GROUPS.find(entry => entry.components.includes(componentId));
      if (group) this._groups().add(group.id);
    }

    /** Grupos abertos na árvore; criado no primeiro uso, já com o grupo do componente selecionado aberto. */
    _groups() {
      if (!this._expandedGroups) {
        this._expandedGroups = new Set();
        this._revealGroupOf(this._selectedComponentType);
      }
      return this._expandedGroups;
    }

    _setGroupState(family, open) {
      const toggle = family.querySelector("[data-design-group-toggle]");
      const items = family.querySelector(".nexus-design-component-group-items");
      toggle?.setAttribute("aria-expanded", String(open));
      if (items) items.hidden = !open;
    }

    _applyComponentSearch(root = this.element) {
      const search = root?.querySelector?.("[data-design-component-search]");
      const query = String(search?.value ?? "").trim().toLocaleLowerCase("pt-BR");
      root?.querySelectorAll?.(".nexus-design-component-family").forEach(family => {
        let visible = false;
        family.querySelectorAll("[data-design-component-item]").forEach(item => {
          const label = String(item.dataset.label ?? "");
          const id = String(item.dataset.designComponentItem ?? "");
          const matches = !query || (label + " " + id).toLocaleLowerCase("pt-BR").includes(query);
          item.hidden = !matches;
          visible ||= matches;
        });
        family.hidden = !visible;
        // Com busca, grupos com resultado abrem sem alterar o estado salvo; sem busca, volta ao estado do usuário.
        this._setGroupState(family, query ? visible : this._groups().has(family.dataset.designNavGroup));
      });
    }

    async _onRender(context, options) {
      await super._onRender(context, options);
      const root = this.element;
      // Os campos são reconstruídos a partir do rascunho válido; texto inválido não sobrevive.
      this._clearInvalidCss();
      this._listeners?.abort();
      this._listeners = new AbortController();
      const listenerOptions = { signal: this._listeners.signal };
      root?.addEventListener("change", event => {
        const component = event.target?.closest?.(".nexus-ui-component");
        if (!component || !root.contains(component)) return;
        const state = event.target?.type === "checkbox"
          ? (event.target.checked ? "checked" : "unchecked")
          : (event.target?.value ? "selected" : "empty");
        component.dataset.state = state;
        if (event.target?.dataset?.nexusUiSlot) event.target.dataset.state = state;
      }, listenerOptions);
      root?.addEventListener("toggle", event => {
        const component = event.target?.closest?.(".nexus-ui-component");
        if (component && root.contains(component) && component.matches("details")) {
          const state = component.open ? "open" : "closed";
          component.dataset.state = state;
          component.querySelectorAll('[data-nexus-ui-slot="trigger"],[data-nexus-ui-slot="icon"]').forEach(slot => { slot.dataset.state = state; });
        }
      }, { ...listenerOptions, capture: true });
      root?.addEventListener("input", event => this._onProfileInput(event), listenerOptions);
      root?.addEventListener("change", event => this._onProfileChange(event), listenerOptions);
      root?.addEventListener("change", async event => {
        const control = event.target?.closest?.("[data-design-setting]");
        if (!control || !root.contains(control)) return;
        const key = control.dataset.designSetting;
        const value = control.type === "checkbox" ? control.checked : String(control.value ?? "");
        if (key === "designAllowPlayerOverrides" && !globalThis.game?.user?.isGM) return;
        try {
          await globalThis.game?.settings?.set?.("nexus", key, value);
          globalThis.ui?.notifications?.info?.("Preferência de aparência atualizada.");
          await this.render({ force: true });
        } catch (error) {
          globalThis.ui?.notifications?.warn?.("Não foi possível salvar a preferência: " + String(error?.message ?? error));
        }
      }, listenerOptions);
      root?.addEventListener("change", event => {
        const filter = event.target?.closest?.("[data-design-category-filter]");
        if (!filter || !root.contains(filter)) return;
        const selected = filter.value;
        root.querySelectorAll("[data-design-category]").forEach(section => {
          section.hidden = selected !== "all" && section.dataset.designCategory !== selected;
        });
      }, listenerOptions);
      root?.addEventListener("click", event => {
        const remove = event.target?.closest?.("[data-nexus-chip-remove]");
        if (!remove || !root.contains(remove)) return;
        event.preventDefault();
        event.stopPropagation();
        const chip = remove.closest(".nexus-system-chip-preview[data-nexus-system-ui=\"chip\"]");
        if (chip && chip.dataset.removable === "true" && remove.disabled !== true) chip.remove();
      }, listenerOptions);
      root?.addEventListener("error", event => {
        const image = event.target?.closest?.("[data-nexus-avatar-image]");
        if (!image || !root.contains(image)) return;
        const avatar = image.closest?.('.nexus-system-avatar-preview[data-nexus-system-ui="avatar"]');
        if (!avatar) return;
        const fallback = avatar.querySelector?.('[data-nexus-ui-slot="fallback"]');
        image.hidden = true;
        if (fallback) fallback.hidden = false;
        avatar.dataset.state = "fallback";
      }, { ...listenerOptions, capture: true });
      root?.addEventListener("click", event => {
        const structure = event.target?.closest?.("[data-design-structure-prop]");
        if (structure && root.contains(structure)) {
          event.preventDefault();
          const d = structure.dataset;
          const value = d.designStructureRestore !== undefined
            ? this._structureSchema(d.designStructureFamily, d.designStructureProp)?.default
            : d.designStructureValue;
          const changed = this._setStructure(d.designStructureFamily, d.designStructureProp, value);
          if (changed) { void this.render({ force: true }); this._applyPreview(); }
          return;
        }
        const workTab = event.target?.closest?.("[data-design-work-tab]");
        if (workTab && root.contains(workTab)) {
          event.preventDefault();
          const tabs = [...root.querySelectorAll("[data-design-work-tab]")].map(item => ({ id: item.dataset.designWorkTab }));
          if (!this._setSelectedWorkTab(workTab.dataset.designWorkTab, tabs)) return;
          root.querySelectorAll("[data-design-work-tab]").forEach(item => {
            const active = item === workTab;
            item.classList.toggle("is-active", active);
            item.setAttribute("aria-selected", String(active));
          });
          root.querySelectorAll("[data-design-work-panel]").forEach(panel => {
            panel.hidden = panel.dataset.designWorkPanel !== this._selectedWorkTab;
          });
          return;
        }
        const category = event.target?.closest?.("[data-design-customization]");
        if (category && root.contains(category)) {
          event.preventDefault();
          if (!this._setSelectedCustomization(category.dataset.designCustomization)) return;
          root.querySelectorAll("[data-design-customization]").forEach(item => {
            const active = item === category;
            item.classList.toggle("is-active", active);
            item.setAttribute("aria-pressed", String(active));
          });
          root.querySelectorAll("[data-design-section-panel]").forEach(panel => {
            const active = panel.dataset.designSectionPanel === this._selectedCustomization;
            panel.classList.toggle("is-current", active);
            panel.hidden = !active;
          });
          return;
        }
        const groupToggle = event.target?.closest?.("[data-design-group-toggle]");
        if (groupToggle && root.contains(groupToggle)) {
          const id = groupToggle.dataset.designGroupToggle;
          const open = this._groups(); if (open.has(id)) open.delete(id); else open.add(id);
          this._applyComponentSearch(root);
          return;
        }
        const scope = event.target?.closest?.("[data-design-scope-family],[data-design-scope-component],[data-design-scope-variant],[data-design-component-item]");
        if (scope && root.contains(scope)) {
          const scrolls = () => {
            this._componentSearchQuery = root.querySelector("[data-design-component-search]")?.value ?? "";
            this._componentTreeScrollTop = root.querySelector(".nexus-design-component-tree")?.scrollTop ?? 0;
            this._customizationScrollTop = root.querySelector(".nexus-design-customization-body")?.scrollTop ?? 0;
            this._editorScrollTop = root.querySelector(".nexus-design-studio-editor")?.scrollTop ?? 0;
            this._restoreComponentFocus = true;
          };
          const d = scope.dataset;
          const changed = d.designScopeFamily !== undefined ? this._selectScope({ level: "family", familyId: d.designScopeFamily })
            : d.designScopeVariant !== undefined ? this._selectScope({ level: "variant", componentId: this._selectedComponentType, variant: d.designScopeVariant })
              : this._selectScope({ level: "component", componentId: d.designScopeComponent ?? d.designComponentItem });
          if (changed) {
            this._revealGroupOf(this._selectedComponentType);
            scrolls();
            void this.render({ force: true });
            if (d.designScopeVariant !== undefined) this._applyPreview();
          }
        }
      }, listenerOptions);
      root?.addEventListener("input", event => {
        const slider = event.target?.closest?.("[data-nexus-slider-control]");
        if (slider && root.contains(slider)) {
          const preview = slider.closest('[data-nexus-system-ui="slider"]');
          const output = preview?.querySelector?.('[data-nexus-ui-slot="value"]');
          if (output) output.textContent = String(slider.value);
          if (preview) preview.dataset.value = String(slider.value);
          return;
        }
        const search = event.target?.closest?.("[data-design-component-search]");
        if (!search) return;
        this._componentSearchQuery = search.value;
        this._applyComponentSearch(root);
      }, listenerOptions);
      root?.addEventListener("click", event => {
        const restore = event.target?.closest?.("[data-design-system-ui-restore-property]");
        const reset = event.target?.closest?.("[data-design-system-ui-reset-level]");
        if ((!restore && !reset) || !root.contains(restore ?? reset) || !this._draft || !SYSTEM_UI_CASCADE_COMPONENT_IDS.includes(this._selectedComponentType)) return;
        event.preventDefault();
        const definition = getSystemUIComponent(this._selectedComponentType);
        const target = { level: this._systemUILevel, componentId: this._selectedComponentType, familyId: definition.category, variant: this._systemUIVariant };
        if (restore) this._draft.systemUI = clearSystemUIOverride(this._draft.systemUI, target, restore.dataset.designSystemUiRestoreProperty);
        else this._draft.systemUI = resetSystemUILevel(this._draft.systemUI, target);
        this._draft = normalizeDesignProfile(this._draft);
        this._dirty = true;
        void this.render({ force: true });
        this._applyPreview();
      }, listenerOptions);
      root?.addEventListener("click", event => {
        const copy = event.target?.closest?.("[data-design-copy]");
        if (!copy || !root.contains(copy)) return;
        event.preventDefault();
        void this._copyCode(copy.dataset.designCopy);
      }, listenerOptions);
      root?.addEventListener("click", event => void this._onStudioAction(event), listenerOptions);
      root?.addEventListener("click", event => {
        const tab = event.target?.closest?.('.nexus-system-tabs-preview[data-nexus-system-ui-preview="true"] [role="tab"]');
        if (!tab || !root.contains(tab) || !this._draft) return;
        const tabs = tab.closest(".nexus-system-tabs-preview");
        const index = Number(tab.dataset.tabIndex);
        if (!tabs || !Number.isInteger(index) || index < 0 || index > 3) return;
        this._draft.systemComponentOptions ??= {};
        this._draft.systemComponentOptions.tabs ??= {};
        this._draft.systemComponentOptions.tabs.selectedIndex = index;
        this._draft = normalizeDesignProfile(this._draft);
        const selectedControl = root.querySelector('[data-design-system-component-option="tabs:selectedIndex"]');
        if (selectedControl) selectedControl.value = String(index);
        const descriptions = [
          "Conteúdo da seção geral.",
          "Conteúdo com detalhes e informações complementares.",
          "Configurações e permissões disponíveis nesta seção.",
          "Registro de alterações e eventos recentes."
        ];
        const panel = tabs.parentElement?.querySelector?.('[data-nexus-ui-slot="panel"]');
        if (panel) panel.textContent = descriptions[index];
        this._dirty = true;
        this._applyPreview();
      }, listenerOptions);
      root?.querySelectorAll("[data-design-customization]").forEach(item => {
        const active = item.dataset.designCustomization === this._selectedCustomization;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      root?.querySelectorAll("[data-design-section-panel]").forEach(panel => {
        const active = panel.dataset.designSectionPanel === this._selectedCustomization;
        panel.classList.toggle("is-current", active);
        panel.hidden = !active;
      });
      root?.querySelectorAll("[data-design-component-item]").forEach(item => {
        const active = item.dataset.designComponentItem === this._selectedComponentType;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      this._applyComponentSearch(root);
      const componentTree = root?.querySelector?.(".nexus-design-component-tree");
      if (componentTree) componentTree.scrollTop = this._componentTreeScrollTop;
      const customizationBody = root?.querySelector?.(".nexus-design-customization-body");
      if (customizationBody) customizationBody.scrollTop = this._customizationScrollTop;
      const editor = root?.querySelector?.(".nexus-design-studio-editor");
      if (editor) editor.scrollTop = this._editorScrollTop;
      if (this._restoreComponentFocus) {
        this._restoreComponentFocus = false;
        const selectedItem = [...(root?.querySelectorAll?.("[data-design-component-item]") ?? [])]
          .find(item => item.dataset.designComponentItem === this._selectedComponentType);
        try { selectedItem?.focus?.({ preventScroll: true }); }
        catch { selectedItem?.focus?.(); }
      }
      // A variante de prévia também precisa chegar à prévia ao voltar a um componente, mesmo sem alterações no rascunho.
      if (this._dirty || this._viewProfile() !== this._draft) this._applyPreview();
    }

    _onProfileInput(event) {
      const systemCss = event.target?.closest?.("[data-design-system-component-css]");
      if (systemCss && this._draft) {
        const type = systemCss.dataset.designSystemComponentCss;
        const result = validateSystemUIComponentCss(type, systemCss.value);
        const error = this.element?.querySelector('[data-design-system-component-css-error="' + type + '"]');
        if (error) {
          error.textContent = result.valid ? "CSS válido · limitado a este componente da interface." : result.error;
          error.classList.toggle("is-invalid", !result.valid);
        }
        this._setCssValidity("system-component:" + type, result.valid);
        if (!result.valid) return;
        this._draft.systemComponentStyles ??= {};
        this._draft.systemComponentStyles[type] = result.css;
        this._dirty = true;
        this._applyPreview();
        return;
      }
      const systemUIOption = event.target?.closest?.("[data-design-system-ui-property]");
      if (systemUIOption && this._draft && SYSTEM_UI_CASCADE_COMPONENT_IDS.includes(this._selectedComponentType)) {
        const type = this._selectedComponentType;
        const key = systemUIOption.dataset.designSystemUiProperty;
        const definition = getSystemUIComponent(type);
        const schema = definition?.props?.[key];
        if (!schema || schema.role !== "style") return;
        const value = schema.type === "boolean" ? systemUIOption.checked
          : schema.type === "number" ? Number(systemUIOption.value)
          : String(systemUIOption.value ?? "");
        const target = { level: this._systemUILevel, componentId: type, familyId: definition.category, variant: this._systemUIVariant };
        this._draft.systemUI = setSystemUIOverride(this._draft.systemUI, target, key, value);
        this._draft = normalizeDesignProfile(this._draft);
        this._dirty = true;
        this._applyPreview();
        const output = this.element?.querySelector('[data-design-system-ui-output="' + key + '"]');
        if (output) output.textContent = String(value);
        this._refreshDiagnostics();
        return;
      }
      const systemOption = event.target?.closest?.("[data-design-system-component-option]");
      if (systemOption && this._draft) {
        const [type, key] = systemOption.dataset.designSystemComponentOption.split(":");
        const definition = getSystemUIComponent(type);
        const schema = definition?.props?.[key];
        if (!schema) return;
        const value = schema.type === "boolean" ? systemOption.checked
          : schema.type === "number" ? Number(systemOption.value)
          : String(systemOption.value ?? "");
        this._draft.systemComponentOptions ??= {};
        this._draft.systemComponentOptions[type] ??= {};
        this._draft.systemComponentOptions[type][key] = value;
        // Mudar a variante configurada passa a valer na prévia: descarta a escolha temporária daquele componente.
        if (key === "variant") { delete this._previewVariants[type]; this._systemUIVariant = this._effectiveVariant(type); }
        this._draft = normalizeDesignProfile(this._draft);
        this._dirty = true;
        if (PREVIEW_STRUCTURAL_OPTIONS[type]?.includes(key)) this._markupStale = true;
        this._applyPreview();
        return;
      }
      const categoryCss = event.target?.closest?.("[data-design-css-path]");
      if (categoryCss && this._draft) {
        const category = categoryCss.dataset.designCssPath;
        if (!Object.hasOwn(DESIGN_COMPONENT_CATEGORIES, category)) return;
        const result = validateDesignCss(categoryCss.value);
        const error = this.element?.querySelector('[data-design-css-error="' + category + '"]');
        if (error) {
          error.textContent = result.valid
            ? "CSS válido · limitado a esta categoria."
            : result.error;
          error.classList.toggle("is-invalid", !result.valid);
        }
        this._setCssValidity("category:" + category, result.valid);
        if (!result.valid) return;
        this._draft.customCss ??= {};
        this._draft.customCss[category] = result.css;
        this._dirty = true;
        this._applyPreview();
        return;
      }
      const control = event.target?.closest?.("[data-design-path]");
      if (!control || !this._draft) return;
      const path = control.dataset.designPath;
      const value = control.type === "checkbox" ? control.checked
        : control.type === "range" || control.type === "number" ? Number(control.value)
        : control.value;
      if (!setPath(this._draft, path, value)) return;
      this._draft = normalizeDesignProfile(this._draft);
      this._dirty = true;
      this._applyPreview();
      const output = this.element?.querySelector('[data-design-output="' + path + '"]');
      if (output) output.textContent = String(value);
      this._refreshDiagnostics();
    }

    _onProfileChange(event) {
      const optionControl = event.target?.closest?.("[data-design-system-component-option]");
      if (optionControl && this._markupStale) {
        // A opção mudou a estrutura da prévia: renderiza de novo (uma vez, ao confirmar) e devolve o foco ao controle.
        this._markupStale = false;
        const id = optionControl.dataset.designSystemComponentOption;
        void Promise.resolve(this.render({ force: true })).then(() => {
          const again = this.element?.querySelector?.(`[data-design-system-component-option="${id}"]`);
          try { again?.focus?.({ preventScroll: true }); } catch { again?.focus?.(); }
          this._applyPreview();
        });
        return;
      }
      const preserveOverrides = event.target?.closest?.("[data-design-preserve-component-overrides]");
      if (preserveOverrides) {
        this._preserveComponentOverrides = Boolean(preserveOverrides.checked);
        return;
      }
      const control = event.target?.closest?.("[data-design-preset]");
      if (!control) return;
      this._draft = applyDesignPreset(this._draft, control.value, {
        preserveComponentOverrides: this._preserveComponentOverrides
      });
      this._dirty = true;
      void this.render({ force: true });
    }

    _refreshDiagnostics() {
      const diagnostics = getDesignProfileDiagnostics(this._draft);
      const container = this.element?.querySelector("[data-design-diagnostics]");
      if (!container) return;
      container.replaceChildren();
      for (const check of diagnostics.checks) {
        const item = document.createElement("li");
        item.className = check.passes ? "is-valid" : "is-warning";
        item.textContent = check.label + " — " + check.ratio + ":1";
        container.append(item);
      }
      const message = this.element?.querySelector("[data-design-diagnostics-message]");
      if (message) {
        const hasWarnings = diagnostics.warnings.length > 0;
        message.classList.toggle("nexus-design-warning", hasWarnings);
        message.classList.toggle("nexus-design-success", !hasWarnings);
        message.textContent = hasWarnings
          ? "Alguns pares de cores precisam de mais contraste. Revise a paleta antes de compartilhar."
          : "Os pares de texto avaliados atendem ao contraste selecionado.";
      }
    }

    // Code always comes from the real effective appearance of the selected component (catalog + resolver + adapter).
    _generateCode() {
      try {
        const markup = this._previewMarkup?.id === this._selectedComponentType ? this._previewMarkup.html : "";
        return markup || this._selectedComponentType === "button"
          ? generateSystemUIComponentCode(this._viewProfile(), this._selectedComponentType, { markup })
          : null;
      } catch (error) {
        console.warn("NEXUS | Não foi possível gerar o código do componente.", error);
        return null;
      }
    }

    _refreshCode() {
      this._componentCode = this._generateCode();
      const html = this.element?.querySelector?.('[data-design-code="html"]');
      const css = this.element?.querySelector?.('[data-design-code="css"]');
      if (html && this._componentCode) html.textContent = this._componentCode.html;
      if (css && this._componentCode) css.textContent = this._componentCode.css;
    }

    async _copyCode(kind) {
      const value = kind === "html" || kind === "css" ? this._componentCode?.[kind] : null;
      if (!value) return;
      try {
        if (typeof globalThis.navigator?.clipboard?.writeText === "function") {
          await globalThis.navigator.clipboard.writeText(value);
        } else {
          const document = globalThis.document;
          if (!document?.body || typeof document.execCommand !== "function") {
            throw new Error("A área de transferência não está disponível neste ambiente.");
          }
          const field = document.createElement("textarea");
          field.value = value;
          field.setAttribute("readonly", "");
          field.style.position = "fixed";
          field.style.opacity = "0";
          document.body.append(field);
          field.select();
          const copied = document.execCommand("copy");
          field.remove();
          if (!copied) throw new Error("O navegador recusou a cópia.");
        }
        globalThis.ui?.notifications?.info?.(kind === "html" ? "HTML copiado." : "CSS copiado.");
      } catch (error) {
        globalThis.ui?.notifications?.warn?.("Não foi possível copiar o código: " + String(error?.message ?? error));
      }
    }

    _applyPreview() {
      if (!this._draft) return;
      design.preview(this._viewProfile());
      this._previewing = true;
      this._refreshCode();
    }

    async _onStudioAction(event) {
      const button = event.target?.closest?.("[data-design-action]");
      if (!button) return;
      event.preventDefault();
      const action = button.dataset.designAction;
      button.closest("details.nexus-design-menu")?.removeAttribute("open");
      if (this._busy) return;
      this._busy = true;
      button.disabled = true;
      try {
        if (action === "target") {
          const select = this.element?.querySelector("[data-design-target]");
          const next = select?.value === "user" ? "user" : "world";
          if (next === "world" && !design.canEditScope("world")) throw new Error("Somente o Mestre pode editar a aparência da campanha.");
          if (next === "user" && !design.canEditScope("user")) throw new Error("A campanha não permite uma aparência individual.");
          if (this._dirty) {
            const confirm = globalThis.foundry?.applications?.api?.DialogV2?.confirm;
            const accepted = typeof confirm === "function" && await confirm({
              window: { title: "Descartar alterações?" },
              content: "<p>O rascunho atual ainda não foi salvo. Deseja descartá-lo e trocar o destino?</p>",
              yes: { label: "Descartar e trocar" },
              no: { label: "Continuar editando" },
              rejectClose: false
            });
            if (!accepted) return;
          }
          design.clearPreview();
          this._previewing = false;
          this._target = next;
          this._draft = clone(design.getProfile(next));
          this._dirty = false;
          await this.render({ force: true });
          return;
        }
        if (action === "save-library") {
          if (!this._library?.save) throw new Error("A Biblioteca de Aparências não está disponível.");
          const entry = await this._library.save(this._draft);
          globalThis.ui?.notifications?.info?.("Perfil salvo na Biblioteca: " + entry.name + ".");
          await this.render({ force: true });
          return;
        }
        if (action === "load-library") {
          const entry = this._library?.get?.(button.dataset.profileId);
          if (!entry) throw new Error("O perfil não existe mais na Biblioteca.");
          if (this._dirty) {
            const confirm = globalThis.foundry?.applications?.api?.DialogV2?.confirm;
            const accepted = typeof confirm === "function" && await confirm({
              window: { title: "Substituir rascunho?" },
              content: "<p>O rascunho atual ainda não foi salvo. Deseja carregá-lo por outro perfil?</p>",
              yes: { label: "Carregar perfil" }, no: { label: "Continuar editando" }, rejectClose: false
            });
            if (!accepted) return;
          }
          this._draft = clone(entry.profile);
          this._dirty = true;
          this._applyPreview();
          await this.render({ force: true });
          return;
        }
        if (action === "apply-library") {
          const result = await this._library?.apply?.(button.dataset.profileId, this._target);
          if (!result?.applied) throw new Error("Não foi possível aplicar o perfil selecionado.");
          this._draft = clone(result.profile);
          this._dirty = false;
          this._previewing = true;
          globalThis.ui?.notifications?.info?.(this._target === "world" ? "Aparência aplicada à campanha." : "Aparência aplicada ao seu usuário.");
          await this.render({ force: true });
          return;
        }
        if (action === "duplicate-library") {
          const entry = await this._library?.duplicate?.(button.dataset.profileId);
          if (!entry) throw new Error("Não foi possível duplicar o perfil.");
          globalThis.ui?.notifications?.info?.("Cópia criada na Biblioteca.");
          await this.render({ force: true });
          return;
        }
        if (action === "rename-library") {
          const row = button.closest("[data-design-profile-row]");
          const entry = await this._library?.rename?.(button.dataset.profileId, row?.querySelector("[data-design-rename-input]")?.value);
          if (!entry) throw new Error("Não foi possível renomear o perfil.");
          globalThis.ui?.notifications?.info?.("Perfil renomeado.");
          await this.render({ force: true });
          return;
        }
        if (action === "delete-library") {
          const confirm = globalThis.foundry?.applications?.api?.DialogV2?.confirm;
          const accepted = typeof confirm === "function" && await confirm({
            window: { title: "Excluir perfil salvo?" },
            content: "<p>Esta ação remove somente a cópia da Biblioteca. A aparência atualmente aplicada à campanha ou ao usuário não será alterada.</p>",
            yes: { label: "Excluir perfil" }, no: { label: "Cancelar" }, rejectClose: false
          });
          if (!accepted) return;
          await this._library?.remove?.(button.dataset.profileId);
          globalThis.ui?.notifications?.info?.("Perfil removido da Biblioteca.");
          await this.render({ force: true });
          return;
        }
        if (action === "export-library") {
          const code = this._library?.export?.(button.dataset.profileId);
          if (!code) throw new Error("Não foi possível exportar o perfil.");
          const blob = new Blob([code], { type: "application/json;charset=utf-8" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "nexus-design-profile-" + button.dataset.profileId + ".json";
          link.click();
          globalThis.setTimeout?.(() => URL.revokeObjectURL(url), 1000);
          return;
        }
        if (action === "save") {
          if (this._invalidCss?.size) throw new Error("Há CSS inválido que não foi aplicado. Corrija o texto ou descarte antes de salvar.");
          this._draft = normalizeDesignProfile(this._draft);
          await design.saveProfile(this._draft, this._target);
          this._dirty = false;
          design.preview(this._draft);
          this._previewing = true;
          globalThis.ui?.notifications?.info?.("Aparência salva.");
          await this.render({ force: true });
          return;
        }
        if (action === "restore-palette") {
          this._draft = restoreDesignPalette(this._draft);
          this._dirty = true;
          this._applyPreview();
          await this.render({ force: true });
          return;
        }
        if (action === "reset") {
          this._draft = createDefaultDesignProfile(this._draft.preset);
          this._dirty = true;
          this._applyPreview();
          await this.render({ force: true });
          return;
        }
        if (action === "discard") {
          this._draft = clone(design.getProfile(this._target));
          this._dirty = false;
          this._previewing = false;
          design.clearPreview();
          await this.render({ force: true });
          return;
        }
        if (action === "export-theme-css") {
          const code = exportDesignThemeCss(this._draft);
          const blob = new Blob([code], { type: "text/css;charset=utf-8" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "nexus-theme-components.css";
          link.click();
          globalThis.setTimeout?.(() => URL.revokeObjectURL(url), 1000);
          return;
        }
        if (action === "import-theme-css") {
          const input = document.createElement("input");
          input.type = "file";
          input.accept = ".css,text/css";
          input.hidden = true;
          const cleanupInput = () => input.remove();
          input.addEventListener("cancel", cleanupInput, { once: true });
          input.addEventListener("change", async () => {
            const file = input.files?.[0];
            if (!file) { cleanupInput(); return; }
            try {
              if (file.size > 640 * 1024) throw new RangeError("O CSS externo excede 640 KB.");
              this._draft = importDesignThemeCss(await file.text(), this._draft);
              this._dirty = true;
              this._applyPreview();
              await this.render({ force: true });
              globalThis.ui?.notifications?.info?.("Estilos externos carregados para pré-visualização. Salve o tema para aplicar.");
            } catch (error) {
              globalThis.ui?.notifications?.error?.("CSS externo recusado: " + error.message);
            } finally {
              cleanupInput();
            }
          }, { once: true });
          try { document.body.append(input); input.click(); }
          catch (error) { cleanupInput(); throw error; }
          return;
        }
        if (action === "export-theme") {
          const blob = new Blob([exportDesignTheme(this._draft)], { type: "application/json;charset=utf-8" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "nexus-theme-" + this._draft.preset + ".json";
          link.click();
          globalThis.setTimeout?.(() => URL.revokeObjectURL(url), 1000);
          return;
        }
        if (action === "import-theme") {
          const input = document.createElement("input");
          input.type = "file";
          input.accept = ".json,application/json";
          input.hidden = true;
          const cleanupInput = () => input.remove();
          input.addEventListener("cancel", cleanupInput, { once: true });
          input.addEventListener("change", async () => {
            const file = input.files?.[0];
            if (!file) { cleanupInput(); return; }
            try {
              if (file.size > 640 * 1024) throw new RangeError("O pacote de tema excede 640 KB.");
              this._draft = importDesignTheme(await file.text());
              this._dirty = true;
              this._applyPreview();
              await this.render({ force: true });
              globalThis.ui?.notifications?.info?.("Tema externo carregado para pré-visualização. Salve-o para aplicar.");
            } catch (error) {
              globalThis.ui?.notifications?.error?.("Tema externo recusado: " + error.message);
            } finally {
              cleanupInput();
            }
          }, { once: true });
          try { document.body.append(input); input.click(); }
          catch (error) { cleanupInput(); throw error; }
          return;
        }
        if (action === "export") {
          const blob = new Blob([exportDesignProfile(this._draft)], { type: "application/json;charset=utf-8" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "nexus-design-" + this._draft.preset + ".json";
          link.click();
          globalThis.setTimeout?.(() => URL.revokeObjectURL(url), 1000);
          return;
        }
        if (action === "import") {
          const input = document.createElement("input");
          input.type = "file";
          input.accept = ".json,application/json";
          input.hidden = true;
          const cleanupInput = () => input.remove();
          input.addEventListener("cancel", cleanupInput, { once: true });
          input.addEventListener("change", async () => {
            const file = input.files?.[0];
            if (!file) { cleanupInput(); return; }
            try {
              if (file.size > 64 * 1024) throw new RangeError("O arquivo excede 64 KB.");
              this._draft = importDesignProfile(await file.text());
              this._dirty = true;
              this._applyPreview();
              await this.render({ force: true });
            } catch (error) {
              globalThis.ui?.notifications?.error?.("Importação recusada: " + error.message);
            } finally {
              cleanupInput();
            }
          }, { once: true });
          try {
            document.body.append(input);
            input.click();
          } catch (error) {
            cleanupInput();
            throw error;
          }
        }
      } catch (error) {
        globalThis.ui?.notifications?.error?.(error.message);
      } finally {
        this._busy = false;
        if (button.isConnected) button.disabled = false;
        this._syncEditState();
      }
    }

    async _onClose(options) {
      this._listeners?.abort();
      this._listeners = null;
      if (this._previewing) design.clearPreview();
      this._previewing = false;
      if (design.application === this) design.application = null;
      await super._onClose(options);
    }
  };
}
