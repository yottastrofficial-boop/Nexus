const LAYOUT_ICONS = [
  "fa-solid fa-house",
  "fa-solid fa-backpack",
  "fa-solid fa-wand-sparkles",
  "fa-solid fa-book-open",
  "fa-solid fa-shield-halved",
  "fa-solid fa-dragon",
  "fa-solid fa-star",
  "fa-solid fa-layer-group"
];

const safeIcon = value => LAYOUT_ICONS.includes(String(value ?? "").trim())
  ? String(value).trim()
  : "fa-solid fa-layer-group";

const getRoot = html => html?.[0] ?? html;

export function activateActorSheetWorkspaceNavigation(sheet, html) {
  const root = getRoot(html);
  if (!root || root.dataset.nexusWorkspaceNavigationBound) return;
  root.dataset.nexusWorkspaceNavigationBound = "true";

  const hideLayoutMenu = () => {
    const menu = root.querySelector("[data-layout-context-menu]");
    if (menu) menu.hidden = true;
  };

  const openPanel = async (panel, mode = sheet._mode) => {
    sheet._workspacePanel = panel;
    sheet._mode = mode;
    await sheet.render({ force: true });
  };

  const saveLayoutProperties = async () => {
    const targetId = String(sheet._layoutPropertiesTarget ?? "");
    if (!targetId) return;
    const name = String(root.querySelector('[data-layout-property="name"]')?.value ?? "").trim().slice(0, 32);
    const icon = safeIcon(root.querySelector('[data-layout-property="icon"]')?.value);
    if (!name) {
      globalThis.ui?.notifications?.warn?.("Informe um nome para o layout.");
      return;
    }
    const layouts = await sheet._readLayouts();
    if (!layouts[targetId]) return;
    sheet._captureHistory();
    layouts[targetId].name = name;
    layouts[targetId].icon = icon;
    await sheet._writeLayouts(layouts, sheet._activeLayoutId(), { render: false });
    sheet._layoutPropertiesTarget = null;
    sheet._workspacePanel = "settings";
    sheet._mode = "config";
    await sheet.render({ force: true });
  };

  const duplicateLayout = async targetId => {
    const layouts = await sheet._readLayouts();
    const source = layouts[targetId];
    if (!source) return;
    const id = `layout-${foundry.utils.randomID(5)}`;
    const copy = foundry.utils.deepClone(source);
    copy.id = id;
    copy.name = `${String(source.name ?? "Layout").slice(0, 23)} (cópia)`;
    copy.icon = safeIcon(source.icon);
    const groupIds = new Map((copy.groups ?? []).map(group => [String(group.id), `group-${foundry.utils.randomID(5)}`]));
    const componentIds = new Map((copy.components ?? []).map(component => [String(component.id), `component-${foundry.utils.randomID(5)}`]));
    for (const group of copy.groups ?? []) {
      const oldId = String(group.id);
      group.id = groupIds.get(oldId);
      for (const key of ["parentId", "parentGroupId"]) if (group[key] && groupIds.has(String(group[key]))) group[key] = groupIds.get(String(group[key]));
      if (Array.isArray(group.children)) group.children = group.children.map(child => groupIds.get(String(child)) ?? componentIds.get(String(child)) ?? child);
      if (Array.isArray(group.componentIds)) group.componentIds = group.componentIds.map(child => componentIds.get(String(child)) ?? child);
    }
    for (const component of copy.components ?? []) {
      const oldId = String(component.id);
      component.id = componentIds.get(oldId);
      for (const key of ["groupId", "parentGroupId"]) if (component[key] && groupIds.has(String(component[key]))) component[key] = groupIds.get(String(component[key]));
      if (Array.isArray(component.groupIds)) component.groupIds = component.groupIds.map(groupId => groupIds.get(String(groupId)) ?? groupId);
    }
    sheet._captureHistory();
    layouts[id] = copy;
    await sheet._writeLayouts(layouts, id, { render: false });
    sheet._workspacePanel = "settings";
    sheet._mode = "config";
    await sheet.render({ force: true });
  };

  root.addEventListener("click", async event => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    if (!target) return;

    const menuAction = target.closest("[data-layout-menu-action]");
    if (menuAction) {
      event.preventDefault();
      event.stopPropagation();
      const menu = root.querySelector("[data-layout-context-menu]");
      const targetId = String(menu?.dataset.layoutTarget ?? "");
      const action = menuAction.dataset.layoutMenuAction;
      hideLayoutMenu();

      if (action === "rename" || action === "icon" || action === "properties") {
        sheet._layoutPropertiesTarget = targetId;
        await openPanel("layout-properties", "config");
        return;
      }
      if (action === "duplicate") {
        await duplicateLayout(targetId);
        return;
      }
      if (action === "delete") {
        await sheet._removeLayout(targetId);
        return;
      }
    }

    if (target.closest("[data-layout-properties-save]")) {
      event.preventDefault();
      await saveLayoutProperties();
      return;
    }

    const panelAction = target.closest("[data-workspace-action]");
    if (panelAction) {
      event.preventDefault();
      const action = panelAction.dataset.workspaceAction;
      if (action === "library") {
        try { await sheet._openUniversalLibrary?.(); }
        catch (error) { globalThis.ui?.notifications?.warn?.(String(error?.message ?? error)); }
      } else if (action === "layers") {
        await openPanel(sheet._workspacePanel === "layers" ? null : "layers", sheet._mode);
      } else if (action === "settings") {
        await openPanel(sheet._workspacePanel === "settings" ? null : "settings", sheet._workspacePanel === "settings" ? "appearance" : "config");
      } else if (action === "close-panel") {
        sheet._layoutPropertiesTarget = null;
        await openPanel(null, "appearance");
      }
      return;
    }

    const addLayout = target.closest("[data-layout-add]");
    if (addLayout) {
      event.preventDefault();
      if (sheet._mode === "config") await sheet._newLayout();
      return;
    }

    const layoutButton = target.closest("[data-layout-id]");
    if (layoutButton) {
      event.preventDefault();
      hideLayoutMenu();
      await sheet._switchLayout(layoutButton.dataset.layoutId);
      return;
    }

    const layerButton = target.closest("[data-workspace-layer-component]");
    if (layerButton) {
      event.preventDefault();
      const id = String(layerButton.dataset.layerComponent ?? "");
      if (id) sheet._setSelection?.(globalThis.$?.(root) ?? root, [id]);
      return;
    }

    if (!target.closest("[data-layout-context-menu]")) hideLayoutMenu();
  });

  root.addEventListener("contextmenu", event => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const button = target?.closest?.("[data-layout-id]");
    if (!button || !root.contains(button)) return;
    event.preventDefault();
    event.stopPropagation();
    const menu = root.querySelector("[data-layout-context-menu]");
    if (!menu) return;
    menu.dataset.layoutTarget = button.dataset.layoutId;
    menu.hidden = false;
    const width = 210;
    const height = 190;
    menu.style.left = `${Math.max(8, Math.min(event.clientX, globalThis.innerWidth - width - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(event.clientY, globalThis.innerHeight - height - 8))}px`;
  });

  root.addEventListener("keydown", event => {
    if (event.key === "Escape") hideLayoutMenu();
  });
}
