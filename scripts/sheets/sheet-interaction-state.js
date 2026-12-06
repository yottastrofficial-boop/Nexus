/** Canonical selection state for the NEXUS Actor Sheet Canvas. */
const asId = value => String(value ?? "").trim();

export function createSheetInteractionState({ getComponents = () => [], getGroups = () => [] } = {}) {
  let selectedIds = new Set();
  let selectedGroupId = null;
  let revision = 0;

  const componentIds = () => new Set((getComponents() ?? []).map(item => asId(item?.id)).filter(Boolean));
  const groupIds = () => new Set((getGroups() ?? []).map(item => asId(item?.id)).filter(Boolean));
  const normalize = value => {
    const source = value instanceof Set ? [...value] : Array.isArray(value) ? value : value == null ? [] : [value];
    const valid = componentIds();
    return [...new Set(source.map(asId).filter(id => id && valid.has(id)))];
  };
  const snapshot = () => Object.freeze({ selectedIds: [...selectedIds], selectedGroupId, revision });

  const api = {
    get selectedIds() { return new Set(selectedIds); },
    set selectedIds(value) {
      selectedIds = new Set(normalize(value));
      if (selectedGroupId && !groupIds().has(selectedGroupId)) selectedGroupId = null;
      revision++;
    },
    get selectedGroupId() { return selectedGroupId; },
    set selectedGroupId(value) {
      const id = asId(value);
      selectedGroupId = id && groupIds().has(id) ? id : null;
      revision++;
    },
    get revision() { return revision; },
    setSelection(ids, { groupId = null } = {}) {
      selectedIds = new Set(normalize(ids));
      const group = asId(groupId);
      selectedGroupId = group && groupIds().has(group) ? group : null;
      revision++;
      return snapshot();
    },
    reconcile() {
      selectedIds = new Set(normalize(selectedIds));
      if (selectedGroupId && !groupIds().has(selectedGroupId)) selectedGroupId = null;
      revision++;
      return snapshot();
    },
    snapshot,
    clear() {
      selectedIds.clear();
      selectedGroupId = null;
      revision++;
      return snapshot();
    }
  };
  return Object.freeze(api);
}
