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
  focus() { this.focused = true; }
}

const documentRef = { createElement: () => new FakeElement() };
const propertiesPanel = new FakeElement();
const organizationPanel = new FakeElement();
const behaviorPanel = new FakeElement();
let reportedTab = null;
const workspace = createSheetInspectorWorkspace({
  documentRef,
  propertiesPanel,
  organizationPanel,
  behaviorPanel,
  activeTab: "component",
  idPrefix: "actor-42-inspector",
  onChange: tab => { reportedTab = tab; }
});

assert.equal(workspace.element.className, "nexus-inspector-workspace");
assert.equal(workspace.getActiveTab(), "component");
assert.equal(reportedTab, "component");
assert.equal(workspace.element.children.length, 4);
assert.equal(propertiesPanel.hidden, false);
assert.equal(organizationPanel.hidden, true);
assert.equal(behaviorPanel.hidden, true);

const tabList = workspace.element.children[0];
const [propertiesTab, organizationTab, behaviorTab] = tabList.children;
assert.equal(propertiesTab.attributes.get("aria-selected"), "true");
assert.equal(organizationTab.attributes.get("aria-selected"), "false");
assert.equal(behaviorTab.attributes.get("aria-selected"), "false");
assert.equal(propertiesTab.attributes.get("aria-controls"), propertiesPanel.id);
assert.equal(behaviorPanel.attributes.get("aria-labelledby"), behaviorTab.id);
assert.equal(propertiesTab.tabIndex, 0);
assert.equal(behaviorTab.tabIndex, -1);

organizationTab.listeners.get("click")();
assert.equal(workspace.getActiveTab(), "layers");
assert.equal(reportedTab, "layers");
assert.equal(propertiesPanel.hidden, true);
assert.equal(organizationPanel.hidden, false);
assert.equal(behaviorPanel.hidden, true);
assert.equal(propertiesTab.attributes.get("aria-selected"), "false");
assert.equal(organizationTab.attributes.get("aria-selected"), "true");

behaviorTab.listeners.get("click")();
assert.equal(workspace.getActiveTab(), "behavior");
assert.equal(reportedTab, "behavior");
assert.equal(organizationPanel.hidden, true);
assert.equal(behaviorPanel.hidden, false);
assert.equal(behaviorTab.attributes.get("aria-selected"), "true");

let prevented = false;
tabList.listeners.get("keydown")({ key: "ArrowLeft", preventDefault: () => { prevented = true; } });
assert.equal(prevented, true);
assert.equal(workspace.getActiveTab(), "layers");
assert.equal(organizationTab.focused, true);

tabList.listeners.get("keydown")({ key: "End", preventDefault() {} });
assert.equal(workspace.getActiveTab(), "behavior");
assert.equal(behaviorTab.focused, true);

workspace.setActiveTab("component");
assert.equal(propertiesPanel.hidden, false);
assert.equal(organizationPanel.hidden, true);
assert.equal(behaviorPanel.hidden, true);
assert.equal(workspace.getActiveTab(), "component");

assert.throws(
  () => createSheetInspectorWorkspace({ documentRef, propertiesPanel, organizationPanel }),
  /Properties, organization and behavior panels are required/
);
console.log("Shared Inspector workspace tests passed.");
