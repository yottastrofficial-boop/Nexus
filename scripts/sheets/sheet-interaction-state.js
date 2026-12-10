import { buildGroupHierarchy } from "../core/group-hierarchy.js";

/** Canonical interaction state for a NEXUS actor sheet. */
const asId = value => String(value ?? "").trim();

export function createSheetInteractionState({ getComponents = () => [], getGroups = () => [] } = {}) {
  let selectedIds = new Set();
  let selectedGroupIds = new Set();
  let inspectorTargetId = null;
  let activePanelKey = null;
  let revision = 0;

  const componentIds = () => new Set((getComponents() ?? []).map(item => asId(item?.id)).filter(Boolean));
  const groupIds = () => new Set((getGroups() ?? []).map(item => asId(item?.id)).filter(Boolean));
  const normalize = (value, valid) => {
    const source = value instanceof Set ? [...value] : Array.isArray(value) ? value : value == null ? [] : [value];
    return [...new Set(source.map(asId).filter(id => id && valid.has(id)))];
  };
  const normalizeComponents = value => normalize(value, componentIds());
  const normalizeGroups = value => normalize(value, groupIds());
  const normalizeSelectedGroups = (value, componentSelection = selectedIds) => {
    const hierarchy = buildGroupHierarchy(getGroups() ?? [], getComponents() ?? []);
    return normalizeGroups(value).filter(id => {
      const descendants = hierarchy.descendants.get(id) ?? [];
      return descendants.length > 0 && descendants.every(componentId => componentSelection.has(componentId));
    });
  };
  const setGroupSelection = value => {
    selectedGroupIds = new Set(normalizeGroups(value));
  };
  const snapshot = () => {
    const validGroupIds = normalizeGroups(selectedGroupIds);
    return Object.freeze({
    selectedIds: [...selectedIds],
    selectedGroupId: validGroupIds.length === 1 ? validGroupIds[0] : null,
    selectedGroupIds: validGroupIds,
    inspectorTargetId,
    activePanelKey,
    revision
    });
  };

  const api = {
    get selectedIds() { return new Set(selectedIds); },
    set selectedIds(value) {
      selectedIds = new Set(normalizeComponents(value));
      inspectorTargetId = selectedIds.size === 1 ? [...selectedIds][0] : null;
      revision++;
    },
    get selectedGroupId() {
      const valid = normalizeGroups(selectedGroupIds);
      return valid.length === 1 ? valid[0] : null;
    },
    set selectedGroupId(value) {
      const id = asId(value);
      setGroupSelection(id && groupIds().has(id) ? [id] : []);
      revision++;
    },
    get selectedGroupIds() { return new Set(normalizeGroups(selectedGroupIds)); },
    set selectedGroupIds(value) {
      setGroupSelection(value);
      revision++;
    },
    get inspectorTargetId() { return inspectorTargetId; },
    set inspectorTargetId(value) {
      const valid = componentIds();
      if (selectedIds.size === 1) inspectorTargetId = [...selectedIds][0];
      else if (selectedIds.size > 1) inspectorTargetId = null;
      else {
        const id = asId(value);
        inspectorTargetId = id && valid.has(id) ? id : null;
      }
      revision++;
    },
    get activePanelKey() { return activePanelKey; },
    set activePanelKey(value) { activePanelKey = asId(value) || null; revision++; },
    get revision() { return revision; },

    setSelection(ids, { groupId = null, groupIds: requestedGroupIds = null, targetId = undefined } = {}) {
      selectedIds = new Set(normalizeComponents(ids));
      setGroupSelection(normalizeSelectedGroups(requestedGroupIds ?? (groupId ? [groupId] : []), selectedIds));
      if (selectedIds.size === 1) inspectorTargetId = [...selectedIds][0];
      else if (selectedIds.size > 1) inspectorTargetId = null;
      else {
        const target = asId(targetId);
        inspectorTargetId = target && componentIds().has(target) ? target : null;
      }
      revision++;
      return snapshot();
    },

    setGroupSelection(value) {
      setGroupSelection(value);
      revision++;
      return snapshot();
    },

    clearGroupSelection() {
      setGroupSelection([]);
      revision++;
      return snapshot();
    },

    setActivePanel(key) { api.activePanelKey = key; return snapshot(); },

    reconcile() {
      selectedIds = new Set(normalizeComponents(selectedIds));
      setGroupSelection(normalizeSelectedGroups(selectedGroupIds, selectedIds));
      const valid = componentIds();
      if (selectedIds.size === 1) inspectorTargetId = [...selectedIds][0];
      else if (selectedIds.size > 1 || (inspectorTargetId && !valid.has(inspectorTargetId))) inspectorTargetId = null;
      revision++;
      return snapshot();
    },

    snapshot,
    clear() {
      selectedIds.clear();
      selectedGroupIds.clear();
      inspectorTargetId = null;
      activePanelKey = null;
      revision++;
      return snapshot();
    }
  };

  return Object.freeze(api);
}
