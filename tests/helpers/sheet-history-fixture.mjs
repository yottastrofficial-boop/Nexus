// Ficha REAL (NexusActorSheet) + ator em memória com falha de gravação injetável.
// Executa de verdade: _readLayouts, _normalizeLayout, _writeLayouts (fila, merge, normalização), _captureHistory,
// _discardHistory e as operações da ficha. Simulados: ApplicationV2, render, `_replace` (identidade) e o ator.
import { loadActorSheetFixture } from "./actor-sheet-fixture.mjs";

export const mountSheetHistoryFixture = async ({ layouts, active = "principal" } = {}) => {
  const base = await loadActorSheetFixture();
  const previousReplace = Object.getOwnPropertyDescriptor(globalThis, "_replace");
  Object.defineProperty(globalThis, "_replace", { value: value => value, configurable: true, writable: true });

  const flags = { layouts: structuredClone(layouts ?? { principal: { id: "principal", components: [], groups: [] } }), activeLayout: active };
  const control = { failNext: 0, failMessage: "falha simulada ao gravar", updates: [] };
  const actor = {
    id: "hist-actor", uuid: "Actor.hist-actor", name: "Ator", system: {},
    getFlag: (scope, key) => (scope === "nexus" ? structuredClone(flags[key]) : undefined),
    async update(data) {
      if (control.failNext > 0) { control.failNext -= 1; throw new Error(control.failMessage); }
      control.updates.push(structuredClone(data));
      if (data["flags.nexus.layouts"]) flags.layouts = structuredClone(data["flags.nexus.layouts"]);
      if (data["flags.nexus.activeLayout"]) flags.activeLayout = data["flags.nexus.activeLayout"];
    }
  };
  const sheet = new base.NexusActorSheet({});
  const renders = [];
  Object.assign(sheet, { actor, render: async options => { renders.push(options); }, _captureLibraryViewport: () => null });
  sheet._undoStack = []; sheet._redoStack = [];
  sheet._interactionState = { selectedIds: new Set(), selectedGroupId: null, selectedGroupIds: new Set() };
  const previousCss = Object.getOwnPropertyDescriptor(globalThis, "CSS");
  Object.defineProperty(globalThis, "CSS", { value: { escape: value => String(value) }, configurable: true, writable: true });

  const stacks = () => ({ undo: sheet._undoStack.length, redo: sheet._redoStack.length });
  return {
    sheet, actor, flags, control, renders, stacks,
    layout: (id = flags.activeLayout) => flags.layouts[id],
    restore() {
      if (previousReplace) Object.defineProperty(globalThis, "_replace", previousReplace); else delete globalThis._replace;
      if (previousCss) Object.defineProperty(globalThis, "CSS", previousCss); else delete globalThis.CSS;
      base.restore();
    }
  };
};
