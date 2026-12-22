import { installMiniDom, fire } from "./mini-dom.mjs";
import { loadActorSheetFixture } from "./actor-sheet-fixture.mjs";

/**
 * Monta `activateCanvasInteractions` (código real) sobre um DOM simulado e devolve
 * os controles para exercitar Ctrl+V. A ficha é um registrador mínimo: o que é real
 * é o fluxo de colagem, a remapeação de ids e a geometria; o Foundry não é simulado
 * além de `foundry.utils.randomID` e do registro do listener de teclado em `window`.
 */
export const mountCanvasGestureFixture = async ({ layout, mode = "edit", components = { "custom-card": { w: 100, h: 60, label: "Card" } }, saveFails = false, saveOutcome = "write", realSheet = false }) => {
  // `realSheet`: usa a NexusActorSheet REAL (`_captureHistory`, `_saveCanvas`, `_writeLayouts`, `_readLayouts`,
  // `_setSelection`...) com um ator em memória de falha injetável (`control.failNext`); só o DOM, jQuery, rAF e render são simulados.
  const base = realSheet ? await loadActorSheetFixture({ miniDom: true, $: node => [node] }) : null;
  const env = base?.dom ?? installMiniDom();
  const { document } = env;
  const previous = new Map();
  const define = (name, value) => {
    if (!previous.has(name)) previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  };
  let idCounter = 0;
  define("foundry", { utils: { randomID: (length = 8) => `id${String(++idCounter).padStart(length - 2, "0")}`, deepClone: value => structuredClone(value) } });
  // Quadros agendados não rodam sozinhos: a colagem não depende deles.
  const hookTable = new Map(); let hookId = 0;
  define("Hooks", {
    on: (name, fn) => { const id = ++hookId; hookTable.set(id, { name, fn }); return id; },
    off: (_name, id) => { hookTable.delete(id); }
  });
  // rAF síncrono devolve 0: o chamador atribui o retorno DEPOIS do callback; um id não nulo travaria `pointerMoveFrame` após o 1º movimento.
  define("requestAnimationFrame", fn => { fn(0); return 0; });
  define("cancelAnimationFrame", () => {});

  const handlers = new Map();
  define("addEventListener", (type, fn, options) => {
    const list = handlers.get(type) ?? []; list.push(fn); handlers.set(type, list);
    options?.signal?.addEventListener?.("abort", () => { handlers.set(type, (handlers.get(type) ?? []).filter(item => item !== fn)); });
  });
  define("removeEventListener", (type, fn) => { handlers.set(type, (handlers.get(type) ?? []).filter(item => item !== fn)); });

  define("$", node => [node]);
  const notifications = [];
  define("ui", { notifications: { error: message => notifications.push(message) } });
  const root = document.createElement("div"); root.className = "nexus-sheet";
  const canvas = document.createElement("div"); canvas.className = "nexus-canvas"; canvas.tabIndex = 0;
  Object.assign(canvas.dataset, { layoutWidth: "800", layoutHeight: "800", gridSize: "20" });
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 800 });
  canvas.setPointerCapture = () => {}; canvas.hasPointerCapture = () => false; canvas.releasePointerCapture = () => {};
  for (const component of layout.components) {
    const el = document.createElement("div"); el.className = "nexus-component"; el.dataset.id = component.id;
    Object.assign(el.style, { left: `${component.x}px`, top: `${component.y}px`, width: `${component.w}px`, height: `${component.h}px` });
    el.getBoundingClientRect = () => ({ left: component.x, top: component.y, width: component.w, height: component.h });
    canvas.append(el);
  }
  root.append(canvas); document.body.append(root);

  const history = [];
  const writes = [];
  const saves = [];
  const events = [];
  const sheet = realSheet ? null : {
    element: root,
    _mode: mode,
    _selectedIds: new Set(),
    _nexusCanvasKeyboardFocus: true,
    _clipboard: null,
    _currentLayout: layout,
    _activeGroups: layout.groups ?? [],
    _undoStack: [], _redoStack: [],
    actor: { getFlag: () => ({ main: layout }) },
    _activeLayoutId: () => "main",
    _readLayouts: async () => ({ main: layout }),
    _groupHierarchy: null,
    _setSelection: (_$root, ids) => { sheet._selectedIds = new Set(ids); },
    _saveCanvas: async (_html, touched, { history = null } = {}) => {
      events.push("save");
      saves.push({ touched: [...touched], history });
      if (saveFails) { if (history) sheet._discardHistory(history); throw new Error("falha ao gravar layouts"); }
      if (saveOutcome === "no-layout") { if (history) sheet._discardHistory(history); return; }
    },
    _writeLayouts: async (layouts, _active, { history = null } = {}) => {
      events.push("write");
      if (saveFails) { if (history) sheet._discardHistory(history); throw new Error("falha ao gravar layouts"); }
      writes.push(structuredClone(layouts.main));
    },
    _captureHistory: () => { events.push("history"); const entry = { n: history.length }; history.push(entry); return { entry }; },
    _discardHistory: token => { events.push("discard"); const index = history.indexOf(token?.entry); if (index >= 0) history.splice(index, 1); return index >= 0; },
    render: () => {},
    _deleteComponents: async () => {}
  };

  let real = null;
  if (realSheet) {
    define("_replace", value => value);
    define("CSS", { escape: value => String(value) });
    const flags = { layouts: { main: structuredClone(layout) }, activeLayout: "main" };
    const control = { failNext: 0, updates: 0 };
    const actor = {
      id: "e2e", uuid: "Actor.e2e", name: "Ator", system: {},
      getFlag: (_scope, key) => structuredClone(flags[key]),
      async update(data) {
        if (control.failNext > 0) { control.failNext--; throw new Error("falha simulada ao gravar o ator"); }
        control.updates++;
        if (data["flags.nexus.layouts"]) flags.layouts = structuredClone(data["flags.nexus.layouts"]);
        if (data["flags.nexus.activeLayout"]) flags.activeLayout = data["flags.nexus.activeLayout"];
      }
    };
    const realSheetInstance = new base.NexusActorSheet({});
    Object.assign(realSheetInstance, { actor, id: "e2e-sheet", rendered: true, element: root, _mode: mode, _currentLayout: structuredClone(layout), render: async () => {}, _captureLibraryViewport: () => null });
    realSheetInstance._undoStack = []; realSheetInstance._redoStack = [];
    const calls = { captures: 0, saves: 0, writes: 0, discards: 0 };
    for (const [method, key] of [["_captureHistory", "captures"], ["_saveCanvas", "saves"], ["_writeLayouts", "writes"], ["_discardHistory", "discards"]]) {
      const original = realSheetInstance[method].bind(realSheetInstance);
      realSheetInstance[method] = (...args) => { calls[key]++; return original(...args); };
    }
    real = { sheet: realSheetInstance, flags, control, calls, actor, stacks: () => ({ undo: realSheetInstance._undoStack.length, redo: realSheetInstance._redoStack.length }) };
  }
  const activeSheet = real?.sheet ?? sheet;
  // Adaptador jQuery mínimo (só `find().each`), o que `_saveCanvas` real consome.
  const htmlAdapter = Object.assign([root], { find: selector => ({ each: callback => root.querySelectorAll(selector).forEach((node, index) => callback(index, node)) }) });
  const { activateCanvasInteractions } = await import("../../scripts/sheets/canvas-interactions.js");
  await activateCanvasInteractions(activeSheet, realSheet ? htmlAdapter : [root], { COMPONENTS: components, clone: value => structuredClone(value), clamp: (v, a, b) => Math.min(b, Math.max(a, v)) });

  const pressPaste = async ({ target = canvas } = {}) => {
    document.activeElement = document.body;
    const event = new KeyboardEvent("keydown", { key: "v", ctrlKey: true });
    event.target = target;
    for (const handler of [...(handlers.get("keydown") ?? [])]) await handler(event);
    return event;
  };

  // Abre o menu de contexto REAL do canvas (showUniversalContextMenu) e devolve o botão pelo rótulo.
  const openContextMenu = () => {
    document.body.querySelectorAll(".nexus-universal-context-menu").forEach(menu => menu.remove());
    fire(canvas, "contextmenu", { clientX: 30, clientY: 30 });
    const menu = document.body.querySelector(".nexus-universal-context-menu");
    return { menu, item: label => [...(menu?.querySelectorAll("button") ?? [])].find(button => button.textContent.replace("›", "").trim() === label) ?? null };
  };

  return {
    sheet: activeSheet, real, layout, canvas, openContextMenu, history, writes, saves, events, notifications, pressPaste, handlers,
    restore() {
      activeSheet._nexusKeyCleanup?.();
      for (const [name, descriptor] of previous) {
        if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name];
      }
      if (base) base.restore(); else env.restore();
    }
  };
};
