import { buildGroupHierarchy } from "./group-hierarchy.js";

const finite = value => Number.isFinite(Number(value)) ? Number(value) : null;

/** Normalizes a Canvas-space frame. Invalid or undersized frames return null. */
export function normalizeGroupFrame(frame) {
  if (!frame || typeof frame !== "object") return null;
  const x = finite(frame.x), y = finite(frame.y), w = finite(frame.w), h = finite(frame.h);
  if (x === null || y === null || w === null || h === null || w < 20 || h < 20) return null;
  return { x, y, w, h };
}

/** Returns a copied group with its explicit/legacy fixed frame shifted by a Canvas-space delta. */
export function translateGroupFrame(group, dx, dy) {
  if (!group || typeof group !== "object") return group;
  const deltaX = finite(dx), deltaY = finite(dy);
  if (deltaX === null || deltaY === null) return { ...group };
  const next = { ...group };
  const explicit = normalizeGroupFrame(group.frame);
  if (explicit) next.frame = { ...explicit, x: explicit.x + deltaX, y: explicit.y + deltaY };
  if (group.geometryMode === "fixed") {
    const legacy = normalizeGroupFrame(group);
    if (legacy) Object.assign(next, { x: legacy.x + deltaX, y: legacy.y + deltaY, w: legacy.w, h: legacy.h });
  }
  if (group.layoutOrigin && typeof group.layoutOrigin === "object") {
    const x = finite(group.layoutOrigin.x), y = finite(group.layoutOrigin.y);
    if (x !== null && y !== null) next.layoutOrigin = { ...group.layoutOrigin, x: x + deltaX, y: y + deltaY };
  }
  return next;
}

const rectFromComponent = component => component?.hidden ? null : normalizeGroupFrame({
  x: component?.x, y: component?.y, w: component?.w, h: component?.h
});

const unionFrames = frames => {
  const valid = frames.filter(Boolean);
  if (!valid.length) return null;
  const left = Math.min(...valid.map(frame => frame.x));
  const top = Math.min(...valid.map(frame => frame.y));
  const right = Math.max(...valid.map(frame => frame.x + frame.w));
  const bottom = Math.max(...valid.map(frame => frame.y + frame.h));
  return { x: left, y: top, w: right - left, h: bottom - top };
};

/**
 * Computes frames from the inside out.
 * Legacy/content groups derive bounds from direct components and child-group frames.
 * Fixed groups use their explicit frame and do not resize to fit their contents.
 */
export function computeGroupFrames(groups = [], components = [], hierarchyOverride = null) {
  const safeGroups = Array.isArray(groups) ? groups : [];
  const safeComponents = Array.isArray(components) ? components : [];
  const hierarchy = hierarchyOverride?.groupById instanceof Map
    && hierarchyOverride?.descendants instanceof Map
    && hierarchyOverride?.children instanceof Map
    ? hierarchyOverride
    : buildGroupHierarchy(safeGroups, safeComponents);
  const componentById = new Map(safeComponents.map(component => [String(component.id), component]));
  const frames = new Map();
  const ordered = [...safeGroups].filter(group => group?.id)
    .sort((a, b) => (hierarchy.depthById.get(String(b.id)) ?? 0) - (hierarchy.depthById.get(String(a.id)) ?? 0));

  for (const group of ordered) {
    const id = String(group.id);
    const explicitFrame = normalizeGroupFrame(group.frame);
    const legacyFrame = normalizeGroupFrame(group);
    const fixedFrame = group.geometryMode === "fixed" ? (explicitFrame ?? legacyFrame) : null;
    if (fixedFrame) {
      frames.set(id, fixedFrame);
      continue;
    }

    const directFrames = (hierarchy.directComponents.get(id) ?? [])
      .map(componentId => rectFromComponent(componentById.get(componentId)));
    const childFrames = (hierarchy.children.get(id) ?? []).map(childId => {
      const child = hierarchy.groupById.get(childId);
      return child?.hidden ? null : frames.get(childId) ?? null;
    });
    const contentFrame = unionFrames([...directFrames, ...childFrames]);
    if (contentFrame) frames.set(id, contentFrame);
    else if (explicitFrame && group.geometryMode === "fixed") frames.set(id, explicitFrame);
    else frames.set(id, null);
  }

  return { frames, hierarchy };
}

/**
 * Resizing changes only the group's frame. Child component geometry is untouched.
 * The caller decides when to persist the returned group collection.
 */
export function resizeGroupFrame(groups = [], groupId, frame) {
  if (!Array.isArray(groups)) return { ok: false, reason: "invalid-groups", groups: [] };
  const id = String(groupId ?? "");
  const normalized = normalizeGroupFrame(frame);
  if (!id || !normalized) return { ok: false, reason: "invalid-frame", groups };
  if (!groups.some(group => String(group?.id) === id)) return { ok: false, reason: "missing-group", groups };
  return {
    ok: true,
    reason: "",
    groups: groups.map(group => {
      if (String(group?.id) !== id) return { ...group };
      const updated = { ...group, geometryMode: "fixed", frame: normalized };
      // Keep legacy bounds synchronized when older layouts stored both forms.
      if (normalizeGroupFrame(group)) {
        Object.assign(updated, {
          x: normalized.x, y: normalized.y, w: normalized.w, h: normalized.h
        });
      }
      return updated;
    })
  };
}

/**
 * Translates a group and all nested groups/components by one Canvas-space delta.
 * It also shifts layoutOrigin so automatic layouts do not snap back on recalculation.
 */
export function translateGroupContents(groups = [], components = [], groupId, dx, dy, hierarchyOverride = null) {
  if (!Array.isArray(groups) || !Array.isArray(components)) {
    return { ok: false, reason: "invalid-input", groups, components };
  }
  const id = String(groupId ?? ""), deltaX = finite(dx), deltaY = finite(dy);
  if (!id || deltaX === null || deltaY === null) return { ok: false, reason: "invalid-translation", groups, components };
  const hierarchy = hierarchyOverride?.groupById instanceof Map
    && hierarchyOverride?.descendants instanceof Map
    && hierarchyOverride?.children instanceof Map
    ? hierarchyOverride
    : buildGroupHierarchy(groups, components);
  if (!hierarchy.groupById.has(id)) return { ok: false, reason: "missing-group", groups, components };

  const groupIds = new Set(), stack = [id];
  while (stack.length) {
    const current = stack.pop();
    if (groupIds.has(current)) continue;
    groupIds.add(current);
    for (const childId of hierarchy.children.get(current) ?? []) stack.push(childId);
  }
  const componentIds = new Set(hierarchy.descendants.get(id) ?? []);
  const nextGroups = groups.map(group => {
    if (!groupIds.has(String(group?.id))) return { ...group };
    const next = { ...group };
    const frame = normalizeGroupFrame(group.frame);
    const legacyFrame = normalizeGroupFrame(group);
    if (frame) {
      next.frame = { ...frame, x: frame.x + deltaX, y: frame.y + deltaY };
      if (group.geometryMode === "fixed" && legacyFrame) {
        Object.assign(next, {
          x: legacyFrame.x + deltaX, y: legacyFrame.y + deltaY,
          w: legacyFrame.w, h: legacyFrame.h
        });
      }
    } else if (group.geometryMode === "fixed" && legacyFrame) {
      Object.assign(next, { x: legacyFrame.x + deltaX, y: legacyFrame.y + deltaY, w: legacyFrame.w, h: legacyFrame.h });
    }
    if (group.layoutOrigin && typeof group.layoutOrigin === "object") {
      const originX = finite(group.layoutOrigin.x), originY = finite(group.layoutOrigin.y);
      if (originX !== null && originY !== null) next.layoutOrigin = { ...group.layoutOrigin, x: originX + deltaX, y: originY + deltaY };
    }
    return next;
  });
  const nextComponents = components.map(component => componentIds.has(String(component?.id))
    ? { ...component, x: (finite(component.x) ?? 0) + deltaX, y: (finite(component.y) ?? 0) + deltaY }
    : { ...component });
  return { ok: true, reason: "", groups: nextGroups, components: nextComponents };
}
