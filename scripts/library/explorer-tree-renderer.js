import { createExplorerTreeIndex } from "../core/explorer-tree-model.js";

const folderId = value => String(value ?? "");
const isHiddenByAncestor = (element, boundary) => {
  let current = element?.parentElement;
  while (current && current !== boundary) {
    if (current.hidden) return true;
    current = current.parentElement;
  }
  return false;
};

/**
 * Renders the Library's logical folder tree. Navigation state and persistence
 * remain owned by the caller; this module owns only DOM structure/accessibility.
 */
export function renderExplorerTree({
  container,
  nodes = [],
  collapsedIds = new Set(),
  selectedId = "",
  iconClasses = {},
  documentRef = globalThis.document
} = {}) {
  if (!container || typeof container.replaceChildren !== "function" || !documentRef?.createElement) {
    throw new TypeError("O renderizador da árvore exige um container e um documento DOM.");
  }
  const scrollTop = container.scrollTop;
  const focused = container.contains(documentRef.activeElement) ? documentRef.activeElement : null;
  const focus = focused?.dataset?.libraryFolderToggle
    ? { type: "toggle", id: focused.dataset.libraryFolderToggle }
    : focused?.dataset?.libraryFolderItem
      ? { type: "item", id: focused.dataset.libraryFolderItem }
      : focused?.dataset?.libraryFolder
        ? { type: "folder", id: focused.dataset.libraryFolder }
        : null;
  const index = createExplorerTreeIndex(nodes);
  const collapsed = collapsedIds instanceof Set ? collapsedIds : new Set(collapsedIds ?? []);
  let tabStopAssigned = false;

  container.setAttribute("role", "tree");
  container.setAttribute("aria-label", "Pastas da Biblioteca");
  container.replaceChildren();

  const appendTree = (folder, parent, depth = 0, visible = true) => {
    const children = [...index.childrenOf(folder.id)].sort((left, right) =>
      String(left.name ?? "").localeCompare(String(right.name ?? ""), "pt-BR", { sensitivity: "base" })
    );
    const expanded = children.length > 0 && !collapsed.has(folder.id);
    const row = documentRef.createElement("div");
    row.className = "nexus-library-folder-row";
    row.dataset.libraryFolderDrop = folder.id;
    row.dataset.libraryFolderItem = folder.id;
    row.dataset.libraryFolderParent = folder.parentId ?? "";
    row.dataset.depth = String(Math.min(depth, 8));
    row.style.setProperty("--nexus-library-folder-depth", String(Math.min(depth, 8)));
    row.draggable = true;
    row.setAttribute("role", "treeitem");
    row.setAttribute("aria-level", String(depth + 1));
    row.setAttribute("aria-selected", String(folder.id === selectedId));
    row.setAttribute("aria-label", folder.name);
    if (children.length) row.setAttribute("aria-expanded", String(expanded));
    row.tabIndex = visible && !tabStopAssigned && (folder.id === selectedId || !selectedId)
      ? 0 : -1;
    if (row.tabIndex === 0) tabStopAssigned = true;

    const toggle = documentRef.createElement("button");
    toggle.type = "button";
    toggle.className = "nexus-library-folder-toggle";
    toggle.dataset.libraryFolderToggle = folder.id;
    toggle.hidden = children.length === 0;
    toggle.tabIndex = -1;
    toggle.setAttribute("aria-hidden", "true");
    toggle.setAttribute("aria-expanded", String(expanded));
    const childrenId = "nexus-library-folder-children-" + encodeURIComponent(String(folder.id));
    if (children.length) {
      toggle.setAttribute("aria-controls", childrenId);
      row.setAttribute("aria-owns", childrenId);
    }
    const disclosure = documentRef.createElement("i");
    disclosure.className = "fa-solid " + (expanded ? "fa-chevron-down" : "fa-chevron-right");
    disclosure.setAttribute("aria-hidden", "true");
    toggle.append(disclosure);

    const button = documentRef.createElement("button");
    button.type = "button";
    button.className = "nexus-library-custom-folder";
    button.dataset.libraryFolder = folder.id;
    button.tabIndex = -1;
    const icon = documentRef.createElement("i");
    icon.className = iconClasses[folder.appearance?.icon] ?? iconClasses.folder ?? "";
    icon.setAttribute("aria-hidden", "true");
    const label = documentRef.createElement("span");
    label.textContent = String(folder.name ?? "");
    button.append(icon, label);
    if (folder.appearance?.color) button.style.setProperty("--nexus-library-folder-color", folder.appearance.color);
    button.classList.toggle("active", folder.id === selectedId);
    row.append(toggle, button);
    parent.append(row);

    if (children.length) {
      const group = documentRef.createElement("div");
      group.className = "nexus-library-folder-children";
      group.id = childrenId;
      group.dataset.parentFolder = folder.id;
      group.setAttribute("role", "group");
      group.hidden = !expanded;
      for (const child of children) appendTree(child, group, depth + 1, visible && expanded);
      parent.append(group);
    }
  };

  for (const root of [...index.roots].sort((left, right) =>
    String(left.name ?? "").localeCompare(String(right.name ?? ""), "pt-BR", { sensitivity: "base" })
  )) appendTree(root, container);

  // If the selected folder is hidden under a collapsed ancestor, expose the
  // first visible root as the keyboard entry point.
  if (!tabStopAssigned) {
    const first = container.querySelector('[data-library-folder-item]');
    if (first) { first.tabIndex = 0; tabStopAssigned = true; }
  }

  container.scrollTop = scrollTop;
  if (focus) {
    const selector = focus.type === "toggle" ? "[data-library-folder-toggle]"
      : focus.type === "item" ? "[data-library-folder-item]" : "[data-library-folder]";
    const key = focus.type === "toggle" ? "libraryFolderToggle"
      : focus.type === "item" ? "libraryFolderItem" : "libraryFolder";
    const target = [...container.querySelectorAll(selector)].find(element => element.dataset[key] === focus.id);
    if (target && !isHiddenByAncestor(target, container)) {
      const focusedRow = target.closest?.("[data-library-folder-item]");
      if (focusedRow) {
        container.querySelectorAll("[data-library-folder-item]").forEach(item => { item.tabIndex = -1; });
        focusedRow.tabIndex = 0;
      }
      target.focus({ preventScroll: true });
    }
    container.scrollTop = scrollTop;
  }
  return index;
}

/** Implements the core keyboard behavior of an accessible tree view. */
export function handleExplorerTreeKeydown(event, container, { onSelect, onToggle } = {}) {
  const row = event.target?.closest?.("[data-library-folder-item]");
  if (!row || !container?.contains(row)) return false;
  const visible = [...container.querySelectorAll("[data-library-folder-item]")]
    .filter(item => !isHiddenByAncestor(item, container));
  const index = visible.indexOf(row);
  const focusRow = target => {
    if (!target) return false;
    row.tabIndex = -1;
    target.tabIndex = 0;
    target.focus();
    return true;
  };
  const id = folderId(row.dataset.libraryFolderItem);
  const parentId = folderId(row.dataset.libraryFolderParent);
  const expanded = row.getAttribute("aria-expanded") === "true";
  let handled = true;

  switch (event.key) {
    case "ArrowDown": focusRow(visible[index + 1]); break;
    case "ArrowUp": focusRow(visible[index - 1]); break;
    case "Home": focusRow(visible[0]); break;
    case "End": focusRow(visible.at(-1)); break;
    case "ArrowRight": {
      if (row.hasAttribute("aria-expanded") && !expanded) onToggle?.(id, true);
      else if (expanded) {
        const groupId = row.getAttribute("aria-owns");
        const group = groupId ? container.querySelector('[id="' + groupId + '"]') : null;
        focusRow(group?.querySelector("[data-library-folder-item]"));
      } else handled = false;
      break;
    }
    case "ArrowLeft": {
      if (expanded) onToggle?.(id, false);
      else if (parentId) focusRow(visible.find(item => item.dataset.libraryFolderItem === parentId));
      else handled = false;
      break;
    }
    case "Enter":
    case " ":
      onSelect?.(id);
      break;
    default:
      handled = false;
  }
  if (handled) event.preventDefault();
  return handled;
}
