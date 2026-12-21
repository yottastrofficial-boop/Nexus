import { installMiniDom, fire } from "./mini-dom.mjs";

/**
 * Monta `activateCanvasInteractions` (código real) sobre um DOM simulado e devolve
 * os controles para exercitar Ctrl+V. A ficha é um registrador mínimo: o que é real
 * é o fluxo de colagem, a remapeação de ids e a geometria; o Foundry não é simulado
 * além de `foundry.utils.randomID` e do registro do listener de teclado em `window`.
 */
export const mountCanvasPasteFixture = async ({ layout, clipboard, mode = "edit", layoutMissing = false, writeFails = false }) => {
  const env = installMiniDom();
  const { document } = env;
  const previous = new Map();
  const define = (name, value) => {
    if (!previous.has(name)) previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  };
  let idCounter = 0;
  define("foundry", { utils: { randomID: (length = 8) => `id${String(++idCounter).padStart(length - 2, "0")}` } });
  // Quadros agendados não rodam sozinhos: a colagem não depende deles.
  const hookTable = new Map(); let hookId = 0;
  define("Hooks", {
    on: (name, fn) => { const id = ++hookId; hookTable.set(id, { name, fn }); return id; },
    off: (_name, id) => { hookTable.delete(id); }
  });
  define("requestAnimationFrame", () => 1);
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
  root.append(canvas); document.body.append(root);

  const history = [];
  const writes = [];
  const events = [];
  const sheet = {
    element: root,
    _mode: mode,
    _selectedIds: new Set(),
    _nexusCanvasKeyboardFocus: true,
    _clipboard: clipboard,
    _currentLayout: layout,
    _activeGroups: layout.groups ?? [],
    _undoStack: [], _redoStack: [],
    actor: { getFlag: () => ({ main: layout }) },
    _activeLayoutId: () => "main",
    _readLayouts: async () => (layoutMissing ? {} : { main: layout }),
    _writeLayouts: async layouts => { events.push("write"); if (writeFails) throw new Error("falha ao gravar layouts"); writes.push(structuredClone(layouts.main)); },
    _captureHistory: () => { events.push("history"); const entry = structuredClone({ components: layout.components, groups: layout.groups ?? [] }); history.push(entry); return { entry }; },
    _discardHistory: token => { events.push("discard"); const index = history.indexOf(token?.entry); if (index >= 0) history.splice(index, 1); return index >= 0; },
    render: () => {},
    _setSelection: () => {},
    _deleteComponents: async () => {}
  };

  const { activateCanvasInteractions } = await import("../../scripts/sheets/canvas-interactions.js");
  await activateCanvasInteractions(sheet, [root], { COMPONENTS: {}, clone: value => structuredClone(value), clamp: (v, a, b) => Math.min(b, Math.max(a, v)) });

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
    sheet, layout, canvas, openContextMenu, history, writes, events, notifications, pressPaste, handlers,
    restore() {
      sheet._nexusKeyCleanup?.();
      for (const [name, descriptor] of previous) {
        if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name];
      }
      env.restore();
    }
  };
};
