/**
 * Builds the shared Inspector workspace for component properties and layout organization.
 * Both views remain their original DOM panels; this module only provides tab navigation
 * and a single host element for the existing ApplicationV2 window.
 */
export function createSheetInspectorWorkspace({
  documentRef,
  propertiesPanel,
  organizationPanel,
  activeTab = "component"
} = {}) {
  if (!documentRef?.createElement) throw new TypeError("A document implementation is required.");
  if (!propertiesPanel || !organizationPanel) throw new TypeError("Both Inspector panels are required.");

  const element = documentRef.createElement("section");
  element.className = "nexus-inspector-workspace";
  element.setAttribute("aria-label", "Inspector");

  const tabList = documentRef.createElement("div");
  tabList.className = "nexus-inspector-workspace-tabs";
  tabList.setAttribute("role", "tablist");
  tabList.setAttribute("aria-label", "Seções do Inspector");

  const panels = [
    { key: "component", label: "Propriedades", button: null, panel: propertiesPanel },
    { key: "layers", label: "Organização", button: null, panel: organizationPanel }
  ];

  for (const item of panels) {
    const button = documentRef.createElement("button");
    button.type = "button";
    button.className = "nexus-inspector-workspace-tab";
    button.dataset.inspectorWorkspaceTab = item.key;
    button.setAttribute("role", "tab");
    button.textContent = item.label;
    item.button = button;
    item.panel.classList.add("nexus-inspector-workspace-panel");
    item.panel.dataset.inspectorWorkspacePanel = item.key;
    item.panel.setAttribute("role", "tabpanel");
    button.addEventListener("click", () => setActiveTab(item.key));
    tabList.append(button);
  }

  element.append(tabList, propertiesPanel, organizationPanel);

  let currentTab = "component";
  const setActiveTab = key => {
    currentTab = key === "layers" ? "layers" : "component";
    for (const item of panels) {
      const active = item.key === currentTab;
      item.button.classList.toggle("active", active);
      item.button.setAttribute("aria-selected", String(active));
      item.panel.hidden = !active;
      item.panel.setAttribute("aria-hidden", String(!active));
    }
    return currentTab;
  };

  setActiveTab(activeTab);
  return {
    element,
    setActiveTab,
    getActiveTab: () => currentTab
  };
}
