/**
 * Identifies UI surfaces that belong to a Canvas sheet but are rendered outside
 * its root element. Selection must survive pointerdown on these surfaces.
 */
export function getCanvasInteractionOwnerId(sheet, root, app = null) {
  const application = app
    ?? root?.closest?.(".application, .window-app, .app")
    ?? sheet?.element?.closest?.(".application, .window-app, .app")
    ?? root?.parentElement
    ?? root;
  return String(sheet?.id ?? application?.id ?? "sheet").replace(/[^a-zA-Z0-9_-]/g, "");
}

/**
 * The floating group actions and the sheet-owned universal context menu live
 * outside the form. Other portals and other sheets must remain external.
 */
export function isCanvasInteractionOwnedTarget(target, { root, ownerId } = {}) {
  if (root?.contains?.(target)) return true;
  const id = String(ownerId ?? "");
  if (!id) return false;

  const menu = target?.closest?.("[data-nexus-context-owner]");
  if (menu?.dataset?.nexusContextOwner === id) return true;

  const groupAction = target?.closest?.("[data-canvas-group-action]");
  if (!groupAction) return false;
  const portal = groupAction.closest?.("[data-nexus-sheet-navigation]");
  return portal?.dataset?.nexusSheetNavigation === id;
}
