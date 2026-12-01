/**
 * Pure hierarchical tree helpers shared by Explorer-style interfaces.
 *
 * Nodes are plain records with stable `id`, `parentId`, and optional
 * `collection`/scope fields. The model never mutates caller-owned nodes.
 */
const cleanId = value => String(value ?? "").trim();

export function normalizeExplorerTree(nodes, { maxNodes = 500 } = {}) {
  const source = Array.isArray(nodes) ? nodes : [];
  const unique = new Map();
  const limit = Math.max(0, Math.trunc(Number(maxNodes) || 0));
  for (const raw of source) {
    if (unique.size >= limit) break;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const id = cleanId(raw.id);
    if (!id || unique.has(id)) continue;
    unique.set(id, { ...raw, id, parentId: cleanId(raw.parentId) });
  }

  for (const node of unique.values()) {
    if (!node.parentId) continue;
    const parent = unique.get(node.parentId);
    if (!parent || parent.id === node.id || String(parent.collection ?? "") !== String(node.collection ?? "")) {
      node.parentId = "";
    }
  }

  // Break imported/legacy cycles deterministically while preserving all nodes.
  for (const node of unique.values()) {
    const visited = new Set([node.id]);
    let parentId = node.parentId;
    while (parentId) {
      if (visited.has(parentId)) {
        node.parentId = "";
        break;
      }
      visited.add(parentId);
      parentId = unique.get(parentId)?.parentId ?? "";
    }
  }

  return [...unique.values()];
}

export function getExplorerTreeChildren(nodes, parentId = "") {
  const parent = cleanId(parentId);
  return (Array.isArray(nodes) ? nodes : []).filter(node => cleanId(node?.parentId) === parent);
}

export function getExplorerTreeRoots(nodes) {
  return getExplorerTreeChildren(nodes, "");
}

export function getExplorerTreePath(nodes, id) {
  const byId = new Map((Array.isArray(nodes) ? nodes : []).map(node => [cleanId(node?.id), node]));
  const path = [];
  const visited = new Set();
  let current = byId.get(cleanId(id));
  while (current && !visited.has(cleanId(current.id))) {
    visited.add(cleanId(current.id));
    path.unshift(current);
    current = byId.get(cleanId(current.parentId));
  }
  return path;
}

export function getExplorerTreeSubtreeIds(nodes, id) {
  const rootId = cleanId(id);
  if (!(Array.isArray(nodes) ? nodes : []).some(node => cleanId(node?.id) === rootId)) return [];
  const result = [];
  const queue = [rootId];
  const children = new Map();
  for (const node of Array.isArray(nodes) ? nodes : []) {
    const parentId = cleanId(node?.parentId);
    if (!children.has(parentId)) children.set(parentId, []);
    children.get(parentId).push(cleanId(node?.id));
  }
  const visited = new Set();
  while (queue.length) {
    const current = queue.shift();
    if (!current || visited.has(current)) continue;
    visited.add(current);
    result.push(current);
    queue.push(...(children.get(current) ?? []));
  }
  return result;
}

/**
 * Validates a move without changing the source tree.
 * Sibling names are unique within the same scope, case-insensitively.
 */
export function validateExplorerTreeMove(nodes, id, newParentId = "") {
  const source = Array.isArray(nodes) ? nodes : [];
  const nodeId = cleanId(id);
  const parentId = cleanId(newParentId);
  const node = source.find(item => cleanId(item?.id) === nodeId);
  if (!node) return { valid: false, reason: "missing-node" };
  if (parentId === nodeId) return { valid: false, reason: "self-parent" };

  const parent = parentId ? source.find(item => cleanId(item?.id) === parentId) : null;
  if (parentId && !parent) return { valid: false, reason: "missing-parent" };
  if (parent && String(parent.collection ?? "") !== String(node.collection ?? "")) {
    return { valid: false, reason: "scope-mismatch" };
  }

  const descendants = new Set(getExplorerTreeSubtreeIds(source, nodeId));
  if (parentId && descendants.has(parentId)) return { valid: false, reason: "descendant-parent" };

  const normalizedName = String(node.name ?? "").trim().toLocaleLowerCase("pt-BR");
  const duplicate = source.some(item =>
    cleanId(item?.id) !== nodeId &&
    cleanId(item?.parentId) === parentId &&
    String(item?.collection ?? "") === String(node.collection ?? "") &&
    String(item?.name ?? "").trim().toLocaleLowerCase("pt-BR") === normalizedName
  );
  if (duplicate) return { valid: false, reason: "duplicate-name" };
  return { valid: true, reason: "" };
}

/** Returns an immutable move result; invalid moves leave the original untouched. */
export function moveExplorerTreeNode(nodes, id, newParentId = "") {
  const validation = validateExplorerTreeMove(nodes, id, newParentId);
  if (!validation.valid) return { moved: false, reason: validation.reason, nodes };
  const nodeId = cleanId(id);
  const parentId = cleanId(newParentId);
  const next = (Array.isArray(nodes) ? nodes : []).map(node =>
    cleanId(node?.id) === nodeId ? { ...node, parentId } : { ...node }
  );
  return {
    moved: true,
    reason: "",
    nodes: next,
    node: next.find(node => cleanId(node.id) === nodeId)
  };
}

/** Builds a reusable index for tree renderers without coupling it to the DOM. */
export function createExplorerTreeIndex(nodes) {
  const normalized = normalizeExplorerTree(nodes);
  const byId = new Map(normalized.map(node => [node.id, node]));
  const children = new Map();
  for (const node of normalized) {
    const parentId = cleanId(node.parentId);
    if (!children.has(parentId)) children.set(parentId, []);
    children.get(parentId).push(node);
  }
  return {
    nodes: normalized,
    byId,
    roots: children.get("") ?? [],
    get: id => byId.get(cleanId(id)) ?? null,
    childrenOf: id => children.get(cleanId(id)) ?? [],
    pathOf: id => getExplorerTreePath(normalized, id),
    subtreeIds: id => getExplorerTreeSubtreeIds(normalized, id)
  };
}
