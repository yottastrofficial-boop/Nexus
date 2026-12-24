import test from "node:test";
import assert from "node:assert/strict";
import { createWorkspaceManager } from "../scripts/core/workspace-manager.js";
import { createNexusDesktopWindowController } from "../scripts/core/desktop-window-controller.js";

class FakeElement {
  constructor(className = "") {
    this.children = [];
    this.parentElement = null;
    this.dataset = {};
    this.style = {};
    this.attributes = new Map();
    this.listeners = new Map();
    this.hidden = false;
    this.textContent = "";
    this.title = "";
    this._classes = new Set(className.split(/\s+/).filter(Boolean));
    this.classList = {
      add: name => this._classes.add(name),
      remove: name => this._classes.delete(name),
      contains: name => this._classes.has(name)
    };
    this.rect = { left: 120, top: 80, width: 400, height: 600 };
  }
  set className(value) {
    this._classes = new Set(String(value).split(/\s+/).filter(Boolean));
  }
  get className() { return [...this._classes].join(" "); }
  append(...children) {
    for (const child of children) {
      child.parentElement = this;
      this.children.push(child);
    }
  }
  replaceChildren(...children) {
    for (const child of this.children) child.parentElement = null;
    this.children = [];
    for (const child of children) this.append(child);
  }
  remove() {
    if (!this.parentElement) return;
    this.parentElement.children = this.parentElement.children.filter(child => child !== this);
    this.parentElement = null;
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  addEventListener(type, callback) {
    const list = this.listeners.get(type) ?? [];
    list.push(callback);
    this.listeners.set(type, list);
  }
  dispatchEvent(type, event = {}) {
    for (const callback of this.listeners.get(type) ?? []) callback({
      target: this,
      preventDefault() {},
      stopPropagation() {},
      ...event
    });
  }
  querySelector(selector) {
    if (selector === ".window-header") return this.header ?? null;
    if (selector === ".nexus-desktop-window-controls") return this.children.find(child => child.classList.contains("nexus-desktop-window-controls")) ?? null;
    if (selector === ".nexus-desktop-resize-handles") return this.children.find(child => child.classList.contains("nexus-desktop-resize-handles")) ?? null;
    return null;
  }
  querySelectorAll() { return []; }
  getBoundingClientRect() { return { ...this.rect }; }
  focus() {}
  closest() { return null; }
}

function fixture(profile = "plasma") {
  const workspace = createWorkspaceManager({ initialWindowId: "editor", initialWindowTitle: "Editor NEXUS" });
  let saves = 0;
  const session = { async restore() { return false; }, async save() { saves += 1; return true; } };
  const document = {
    body: new FakeElement("document-body"),
    listeners: new Map(),
    createElement() { return new FakeElement(); },
    querySelectorAll() { return []; },
    addEventListener(type, callback) {
      const list = this.listeners.get(type) ?? [];
      list.push(callback);
      this.listeners.set(type, list);
    },
    dispatchEvent(type, event = {}) {
      for (const callback of this.listeners.get(type) ?? []) callback({ target: document, ...event });
    }
  };
  const window = { innerWidth: 1200, innerHeight: 800 };
  const controller = createNexusDesktopWindowController({
    workspace, session, documentRef: document, windowRef: window,
    getProfile: () => profile,
    panelTitles: { settings: "Configurações" }
  });
  const portal = new FakeElement();
  controller.setPortal(portal);
  const header = new FakeElement();
  const element = new FakeElement("application nexus-panel-window");
  element.header = header;
  const positionCalls = [];
  const instance = {
    element,
    setPosition(position) {
      positionCalls.push(position);
      element.rect = { ...position };
    },
    bringToFront() { this.focused = true; }
  };
  return { workspace, session, document, window, controller, portal, header, element, instance, positionCalls, get saves() { return saves; } };
}

const settle = () => new Promise(resolve => setTimeout(resolve, 0));

test("minimiza e restaura uma janela sem destruir a ApplicationV2", async () => {
  const f = fixture();
  await f.controller.ready();
  await f.controller.attach("settings", f.instance);
  const controls = f.header.querySelector(".nexus-desktop-window-controls");
  assert.ok(controls);
  assert.equal(controls.children.length, 2);

  controls.children[0].dispatchEvent("click");
  await settle();
  assert.equal(f.element.hidden, true);
  assert.equal(f.workspace.getActiveTab("panel-settings").state.minimized, true);
  assert.equal(f.document.body.children[0].hidden, false);
  assert.equal(f.document.body.children[0].children.length, 1);

  f.document.body.children[0].children[0].dispatchEvent("click");
  await settle();
  assert.equal(f.element.hidden, false);
  assert.equal(f.workspace.getActiveTab("panel-settings").state.minimized, false);
  assert.equal(f.instance.focused, true);
});

test("maximiza e restaura a geometria anterior da janela", async () => {
  const f = fixture();
  await f.controller.ready();
  await f.controller.attach("settings", f.instance);
  const maximize = f.header.querySelector(".nexus-desktop-window-controls").children[1];

  maximize.dispatchEvent("click");
  await settle();
  assert.equal(f.workspace.getActiveTab("panel-settings").state.maximized, true);
  assert.deepEqual(f.positionCalls.at(-1), { left: 8, top: 8, width: 1184, height: 784 });

  maximize.dispatchEvent("click");
  await settle();
  assert.equal(f.workspace.getActiveTab("panel-settings").state.maximized, false);
  assert.deepEqual(f.positionCalls.at(-1), { left: 120, top: 80, width: 400, height: 600 });
});

test("o perfil Tiling encaixa a janela na zona lateral ao soltar no limite", async () => {
  const f = fixture("tiling");
  await f.controller.ready();
  await f.controller.attach("settings", f.instance);

  f.header.dispatchEvent("pointerdown", { clientX: 400, clientY: 100 });
  f.document.dispatchEvent("pointerup", { clientX: 0, clientY: 300 });
  await settle();

  assert.deepEqual(f.workspace.getActiveTab("panel-settings").state.geometry, {
    left: 8, top: 8, width: 588, height: 784
  });
  assert.equal(f.workspace.getActiveTab("panel-settings").state.maximized, false);
});


test("redimensiona a janela pelas bordas e persiste a nova geometria", async () => {
  const f = fixture();
  await f.controller.ready();
  await f.controller.attach("settings", f.instance);
  const resizeLayer = f.element.children.find(child => child.classList.contains("nexus-desktop-resize-handles"));
  assert.ok(resizeLayer);
  const eastHandle = resizeLayer.children.find(child => child.dataset.desktopResize === "e");
  assert.ok(eastHandle);

  eastHandle.dispatchEvent("pointerdown", { clientX: 520, clientY: 380 });
  f.document.dispatchEvent("pointermove", { clientX: 570, clientY: 380 });
  f.document.dispatchEvent("pointerup", { clientX: 570, clientY: 380 });
  await settle();

  assert.deepEqual(f.positionCalls.at(-1), { left: 120, top: 80, width: 450, height: 600 });
  assert.equal(f.workspace.getActiveTab("panel-settings").state.geometry.width, 450);
});


test("redimensiona a janela pelas alças e persiste a nova geometria", async () => {
  const f = fixture();
  await f.controller.ready();
  await f.controller.attach("settings", f.instance);
  const resizeLayer = f.element.querySelector(".nexus-desktop-resize-handles");
  assert.ok(resizeLayer);
  const southeast = resizeLayer.children.find(handle => handle.dataset.desktopResize === "se");
  southeast.dispatchEvent("pointerdown", { clientX: 520, clientY: 700 });
  f.document.dispatchEvent("pointermove", { clientX: 620, clientY: 760 });
  f.document.dispatchEvent("pointerup", { clientX: 620, clientY: 760 });
  await settle();

  assert.deepEqual(f.workspace.getActiveTab("panel-settings").state.geometry, {
    left: 120, top: 80, width: 500, height: 660
  });
});
