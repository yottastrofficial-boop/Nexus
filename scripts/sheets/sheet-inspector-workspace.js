/**
 * Combines the component's properties, layer organization and behavior editors
 * in one contextual Inspector window. Existing editor DOM and listeners are kept.
 */
export function createSheetInspectorWorkspace({
  documentRef,
  propertiesPanel,
  organizationPanel,
  behaviorPanel,
  activeTab = "component",
  idPrefix = "nexus-inspector",
  onChange = null
} = {}) {
  if (!documentRef?.createElement) throw new TypeError("A document implementation is required.");
  if (!propertiesPanel || !organizationPanel || !behaviorPanel) {
    throw new TypeError("Properties, organization and behavior panels are required.");
  }

  const element = documentRef.createElement("section");
  element.className = "nexus-inspector-workspace";
  element.setAttribute("aria-label", "Inspector");

  const tabList = documentRef.createElement("div");
  tabList.className = "nexus-inspector-workspace-tabs";
  tabList.setAttribute("role", "tablist");
  tabList.setAttribute("aria-label", "Seções do Inspector");

  const panels = [
    { key: "component", label: "Propriedades", panel: propertiesPanel },
    { key: "layers", label: "Organização", panel: organizationPanel },
    { key: "behavior", label: "Comportamento", panel: behaviorPanel }
  ];
  const prefix = String(idPrefix || "nexus-inspector").replace(/[^a-zA-Z0-9_-]/g, "-");

  for (const item of panels) {
    const button = documentRef.createElement("button");
    const tabId = `${prefix}-tab-${item.key}`;
    const panelId = `${prefix}-panel-${item.key}`;
    button.type = "button";
    button.className = "nexus-inspector-workspace-tab";
    button.id = tabId;
    button.dataset.inspectorWorkspaceTab = item.key;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-controls", panelId);
    button.textContent = item.label;
    item.button = button;
    item.panel.id = panelId;
    item.panel.classList.add("nexus-inspector-workspace-panel");
    item.panel.dataset.inspectorWorkspacePanel = item.key;
    item.panel.setAttribute("role", "tabpanel");
    item.panel.setAttribute("aria-labelledby", tabId);
    button.addEventListener("click", () => setActiveTab(item.key));
    tabList.append(button);
  }

  element.append(tabList, propertiesPanel, organizationPanel, behaviorPanel);

  let currentTab = "component";
  const setActiveTab = key => {
    currentTab = panels.some(item => item.key === key) ? key : "component";
    for (const item of panels) {
      const active = item.key === currentTab;
      item.button.classList.toggle("active", active);
      item.button.setAttribute("aria-selected", String(active));
      item.button.tabIndex = active ? 0 : -1;
      item.panel.hidden = !active;
      item.panel.setAttribute("aria-hidden", String(!active));
    }
    onChange?.(currentTab);
    return currentTab;
  };

  tabList.addEventListener("keydown", event => {
    const currentIndex = panels.findIndex(item => item.key === currentTab);
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % panels.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + panels.length) % panels.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = panels.length - 1;
    else return;
    event.preventDefault();
    const next = panels[nextIndex];
    setActiveTab(next.key);
    next.button.focus?.();
  });

  setActiveTab(activeTab);
  return {
    element,
    setActiveTab,
    getActiveTab: () => currentTab
  };
}
