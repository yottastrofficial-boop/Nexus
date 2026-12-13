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
  const normalize = value => {
    const source = value instanceof Set ? [...value] : Array.isArray(value) ? value : value == null ? [] : [value];
    const valid = componentIds();
    return [...new Set(source.map(asId).filter(id => id && valid.has(id)))];
  };
  const normalizeGroups = value => {
    const source = value instanceof Set ? [...value] : Array.isArray(value) ? value : value == null ? [] : [value];
    const valid = groupIds();
    return [...new Set(source.map(asId).filter(id => id && valid.has(id)))];
  };
  const snapshot = () => Object.freeze({
    selectedIds: [...selectedIds],
    selectedGroupIds: [...selectedGroupIds],
    selectedGroupId: selectedGroupIds.size === 1 ? [...selectedGroupIds][0] : null,
    inspectorTargetId,
    activePanelKey,
    revision
  });

  const api = {
    get selectedIds() { return new Set(selectedIds); },
    set selectedIds(value) {
      selectedIds = new Set(normalize(value));
      inspectorTargetId = selectedIds.size === 1 ? [...selectedIds][0] : null;
      selectedGroupIds = new Set(normalizeGroups(selectedGroupIds));
      revision++;
    },
    get selectedGroupIds() { return new Set(selectedGroupIds); },
    set selectedGroupIds(value) {
      selectedGroupIds = new Set(normalizeGroups(value));
      revision++;
    },
    get selectedGroupId() { return selectedGroupIds.size === 1 ? [...selectedGroupIds][0] : null; },
    set selectedGroupId(value) {
      selectedGroupIds = new Set(normalizeGroups(value ? [value] : []));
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
    setSelection(ids, { groupId = null, groupIds: requestedGroupIds = undefined, targetId = undefined } = {}) {
      selectedIds = new Set(normalize(ids));
      selectedGroupIds = new Set(normalizeGroups(requestedGroupIds === undefined
        ? (groupId ? [groupId] : [])
        : requestedGroupIds));
      if (selectedIds.size === 1) inspectorTargetId = [...selectedIds][0];
      else if (selectedIds.size > 1) inspectorTargetId = null;
      else {
        const target = asId(targetId);
        inspectorTargetId = target && componentIds().has(target) ? target : null;
      }
      revision++;
      return snapshot();
    },
    setActivePanel(key) { api.activePanelKey = key; return snapshot(); },
    reconcile() {
      selectedIds = new Set(normalize(selectedIds));
      selectedGroupIds = new Set(normalizeGroups(selectedGroupIds));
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
