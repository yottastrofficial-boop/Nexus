/**
 * Reads the authoritative floating-panel state for one Actor Sheet.
 * Panel content is reparented into ApplicationV2 windows, so querying the
 * sheet's original DOM cannot reliably determine whether an editor is open.
 */
const EDITOR_PANEL_KEYS = Object.freeze(["component", "layers", "behavior"]);

export function hasOpenSheetEditorPanel(sheet) {
  const openPanels = sheet?._openAppearancePanels;
  const windows = sheet?._nexusPanelWindows;
  return EDITOR_PANEL_KEYS.some(key => openPanels?.has?.(key) || windows?.has?.(key));
}

export function isTargetInsideSheetFloatingUI(sheet, target) {
  if (!target) return false;
  if (sheet?._nexusFloatingPortal?.contains?.(target)) return true;
  for (const instance of sheet?._nexusPanelWindows?.values?.() ?? []) {
    if (instance?.element?.contains?.(target)) return true;
  }
  return false;
}
