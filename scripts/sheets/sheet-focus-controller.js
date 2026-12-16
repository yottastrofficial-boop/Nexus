/** Shared selection and inspector target resolution for the NEXUS Actor Sheet. */
const toId = value => String(value ?? "").trim();
export function normalizeSheetSelection(ids, components = []) {
  const valid = new Set((components ?? []).map(component => toId(component?.id)).filter(Boolean));
  const source = ids instanceof Set ? [...ids] : Array.isArray(ids) ? ids : ids == null ? [] : [ids];
  return [...new Set(source.map(toId).filter(id => id && valid.has(id)))];
}
export function resolveSheetFocusTarget({ selectedIds = [], focusTargetId = null, components = [] } = {}) {
  const byId = new Map((components ?? []).map(component => [toId(component?.id), component]).filter(([id]) => id));
  const selected = selectedIds instanceof Set ? [...selectedIds] : Array.from(selectedIds ?? []);
  if (selected.length === 1) return byId.get(toId(selected[0])) ?? null;
  if (selected.length > 1) return null;
  return byId.get(toId(focusTargetId)) ?? null;
}

/**
 * Single source of truth for the sheet's selection, Inspector target and focused panel.
 * It holds identifiers only (never DOM nodes), so re-renders and panel re-creation
 * cannot leave stale element references behind. Rendering stays in the sheet.
 *
 * Invariants:
 *  - ids is always a Set;
 *  - select() keeps only ids that exist in the layout;
 *  - the Inspector target follows a single selection and is null for empty/multiple selections;
 *  - invalidate() drops ids, group and target that no longer exist.
 */
export class SheetSelectionState {
  ids = new Set();
  groupId = null;
  editorTargetId = null;
  focusedPanelKey = null;

  get mode() {
    return this.ids.size === 0 ? "empty" : this.ids.size === 1 ? "single" : "multiple";
  }

  replaceIds(ids) { this.ids = ids instanceof Set ? ids : new Set(ids ?? []); }
  setGroupId(id) { this.groupId = id ?? null; }
  setEditorTargetId(id) { this.editorTargetId = id ?? null; }
  setFocusedPanel(key) { this.focusedPanelKey = key ?? null; }

  /** Applies a selection after validating it against the layout; returns the accepted ids. */
  select(ids, components = []) {
    const accepted = normalizeSheetSelection(ids, components);
    this.ids = new Set(accepted);
    this.editorTargetId = accepted.length === 1 ? accepted[0] : null;
    return accepted;
  }

  clear() {
    this.ids = new Set();
    this.groupId = null;
    this.editorTargetId = null;
  }

  /** Removes references to components/groups that were deleted. Returns true when anything changed. */
  invalidate(components = [], groups = []) {
    const validComponents = new Set((components ?? []).map(component => toId(component?.id)).filter(Boolean));
    const validGroups = new Set((groups ?? []).map(group => toId(group?.id)).filter(Boolean));
    let changed = false;
    for (const id of [...this.ids]) if (!validComponents.has(toId(id))) { this.ids.delete(id); changed = true; }
    if (this.groupId != null && !validGroups.has(toId(this.groupId))) { this.groupId = null; changed = true; }
    if (this.editorTargetId != null && !validComponents.has(toId(this.editorTargetId))) { this.editorTargetId = null; changed = true; }
    return changed;
  }

  /** Component currently edited by the Inspector, or null (empty, multiple or stale). */
  inspectorTarget(components = []) {
    return resolveSheetFocusTarget({ selectedIds: this.ids, focusTargetId: this.editorTargetId, components });
  }
}
