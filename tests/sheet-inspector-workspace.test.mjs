import assert from "node:assert/strict";
import { createSheetInspectorWorkspace } from "../scripts/sheets/sheet-inspector-workspace.js";

class FakeClassList {
  values = new Set();
  add(value) { this.values.add(value); }
  toggle(value, force) {
    const enabled = force === undefined ? !this.values.has(value) : !!force;
    if (enabled) this.values.add(value);
    else this.values.delete(value);
    return enabled;
  }
  contains(value) { return this.values.has(value); }
}

class FakeElement {
  classList = new FakeClassList();
  dataset = {};
  attributes = new Map();
  listeners = new Map();
  children = [];
  hidden = false;
  append(...children) { this.children.push(...children); }
  setAttribute(key, value) { this.attributes.set(key, String(value)); }
  addEventListener(type, callback) { this.listeners.set(type, callback); }
}

const documentRef = { createElement: () => new FakeElement() };
const propertiesPanel = new FakeElement();
const organizationPanel = new FakeElement();
const workspace = createSheetInspectorWorkspace({
  documentRef,
  propertiesPanel,
  organizationPanel,
  activeTab: "component"
});

assert.equal(workspace.element.className, "nexus-inspector-workspace");
assert.equal(workspace.getActiveTab(), "component");
assert.equal(propertiesPanel.hidden, false);
assert.equal(organizationPanel.hidden, true);
assert.equal(workspace.element.children.length, 3);
const tabList = workspace.element.children[0];
const [propertiesTab, organizationTab] = tabList.children;
assert.equal(propertiesTab.attributes.get("aria-selected"), "true");
assert.equal(organizationTab.attributes.get("aria-selected"), "false");

organizationTab.listeners.get("click")();
assert.equal(workspace.getActiveTab(), "layers");
assert.equal(propertiesPanel.hidden, true);
assert.equal(organizationPanel.hidden, false);
assert.equal(propertiesTab.attributes.get("aria-selected"), "false");
assert.equal(organizationTab.attributes.get("aria-selected"), "true");

workspace.setActiveTab("component");
assert.equal(propertiesPanel.hidden, false);
assert.equal(organizationPanel.hidden, true);
assert.equal(workspace.getActiveTab(), "component");

assert.throws(() => createSheetInspectorWorkspace({ documentRef }), /Both Inspector panels are required/);
console.log("Shared Inspector workspace tests passed.");
