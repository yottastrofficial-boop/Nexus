import { findBestAlignmentMatch, getCanvasDropRect } from "../core/canvas-geometry.js";
import { computeGroupFrames, translateGroupContents, normalizeGroupFrame, resizeGroupFrame } from "../core/group-geometry.js";
import { updateCanvasConnectedCorners } from "./canvas-connected-corners.js";
import { createGroupClipboardPayload, remapGroupClipboardPayload, getGroupClipboardTranslation } from "../core/group-clipboard.js";
import { translateGroupFrame } from "../core/group-geometry.js";
/** Restores the visual geometry captured when a pointer gesture began. */
export function restoreCanvasGestureStart(gesture) {
  if (!gesture) return;
  for (const item of gesture.starts ?? []) {
    if (!item?.el?.style) continue;
    Object.assign(item.el.style, {
      left: `${item.x}px`,
      top: `${item.y}px`,
      width: `${item.w}px`,
      height: `${item.h}px`
    });
  }
  const restoreRecord = (target, snapshot) => {
    if (!target || !snapshot) return;
    for (const key of Object.keys(target)) {
      if (!Object.prototype.hasOwnProperty.call(snapshot, key)) delete target[key];
    }
    Object.assign(target, structuredClone(snapshot));
  };
  if (gesture.type === "group-move") {
    const snapshots = new Map((gesture.groupSnapshot ?? []).map(group => [String(group.id), group]));
    for (const target of gesture.groupTargets ?? []) {
      restoreRecord(target, snapshots.get(String(target.id)));
    }
  } else if (gesture.type === "group-resize" && gesture.group && gesture.groupStartData) {
    restoreRecord(gesture.group, gesture.groupStartData);
  } else if (gesture.type === "group-resize-disabled" && gesture.group && gesture.groupStart) {
    Object.assign(gesture.group, gesture.groupStart);
  }
}

/** True only for the pointer that owns the active Canvas gesture. */
export function isCanvasGesturePointer(gesture, event) {
  return Boolean(gesture && event && gesture.pointerId != null && event.pointerId === gesture.pointerId);
}

/** Returns selected Canvas elements that are actually eligible for keyboard movement. */
export function getMovableCanvasElements(elements = [], selectedIds = new Set()) {
  const selected = selectedIds instanceof Set ? selectedIds : new Set(selectedIds ?? []);
  return Array.from(elements ?? []).filter(element => {
    const id = String(element?.dataset?.id ?? "");
    return id && selected.has(id)
      && !element.hidden
      && !element.classList?.contains("is-layer-hidden")
      && !element.classList?.contains("is-locked");
  });
}

/**
 * Resolves the movable members of a group without discarding a mixed selection.
 * A locked/hidden group or ancestor blocks the whole subtree; member-level
 * locks and visibility only exclude those individual members.
 */
export function getMovableGroupElements(group, ancestors = [], members = []) {
  if (!group || group.locked || group.hidden) return [];
  if (Array.from(ancestors ?? []).some(ancestor => ancestor?.locked || ancestor?.hidden)) return [];
  const memberIds = new Set(Array.from(members ?? [], element => String(element?.dataset?.id ?? "")).filter(Boolean));
  return getMovableCanvasElements(members, memberIds);
}

/**
 * Returns the movable structural subtree for a group gesture.
 * A locked/hidden nested group is a boundary: neither its frame nor its
 * nested group frames should be translated with the selected ancestor.
 */
export function getMovableGroupSubtreeIds(groupId, hierarchy, groups = []) {
  const id = String(groupId ?? "");
  const groupById = new Map(Array.from(groups ?? [], group => [String(group?.id ?? ""), group]));
  const root = groupById.get(id);
  if (!id || !root || root.locked || root.hidden) return new Set();
  const movable = new Set([id]);
  const stack = [id];
  while (stack.length) {
    const current = stack.pop();
    for (const childId of hierarchy?.children?.get(current) ?? []) {
      const childKey = String(childId);
      const child = groupById.get(childKey);
      if (!child || child.locked || child.hidden || movable.has(childKey)) continue;
      movable.add(childKey);
      stack.push(childKey);
    }
  }
  return movable;
}

import { renderCanvasGroups } from "./canvas-group-rendering.js";
import { createListenerScope } from "../core/listener-scope.js";
import { isOwnedSheetInteractionTarget } from "../core/floating-panel-ownership.js";
import { showUniversalContextMenu } from "../core/context-menu.js";
import { createSheetLibraryDragPayload } from "./library-sheet-drag-transfer.js";

/**
 * Canvas gestures, selection visuals, pointer interactions and keyboard controls.
 * The Actor Sheet remains responsible for invoking this controller.
 */
export function activateCanvasInteractions(sheet, html, dependencies) {
  const { COMPONENTS, clone, clamp } = dependencies;

    sheet._nexusKeyCleanup?.();
    sheet._nexusKeyCleanup = null;

    const root = html?.[0];
    if (!root) return;

    const canvas = root.querySelector(".nexus-canvas");
    if (!canvas) return;

    // Cada ativação do Canvas possui um ciclo de vida próprio.
    // AbortController remove listeners de elementos, documento e janela em conjunto.
    const listenerScope = createListenerScope();
    const listen = listenerScope.listen;
    sheet._selectedIds ??= new Set();
    sheet._nexusCanvasKeyboardFocus ??= false;
    const selectionBox = root.querySelector(".nexus-marquee"), guides = root.querySelector(".nexus-guides");
    const layoutData = () => ({ width: Number(canvas.dataset.layoutWidth) || 800, height: Number(canvas.dataset.layoutHeight) || 800, grid: Number(canvas.dataset.gridSize) || 20, snap: canvas.dataset.snap === "true", smart: canvas.dataset.guides === "true" });
    const point = e => { const r = canvas.getBoundingClientRect(), l = layoutData(); return { x: (e.clientX-r.left)*(l.width/r.width), y: (e.clientY-r.top)*(l.height/r.height) }; };
    // Os nós dos componentes permanecem os mesmos durante esta ativação do Canvas.
    // Reaproveitar a lista evita querySelectorAll repetido durante gestos e seleção.
    const componentElements = [...canvas.querySelectorAll(".nexus-component")];
    const elements = () => componentElements;
    const rectOf = el => ({ x: parseFloat(el.style.left)||0, y: parseFloat(el.style.top)||0, w: parseFloat(el.style.width)||el.offsetWidth, h: parseFloat(el.style.height)||el.offsetHeight });
    const clampBox = (b,l) => { b.x=Math.round(b.x); b.y=Math.round(b.y); b.w=Math.round(Math.max(20,Math.min(b.w,l.width-b.x))); b.h=Math.round(Math.max(20,Math.min(b.h,l.height-b.y))); b.x=Math.round(clamp(b.x,0,l.width-b.w)); b.y=Math.round(clamp(b.y,0,l.height-b.h)); return b; };
    const clearGuides = () => { if (guides) guides.replaceChildren(); };
    const drawGuides = lines => {
      if (!guides) return;
      guides.replaceChildren(...lines.flatMap(g => {
        const line = document.createElement("i"); line.className = g.axis;
        if (g.axis === "v") Object.assign(line.style, { left: `${g.pos}px`, top: "0", height: `${layoutData().height}px` });
        else Object.assign(line.style, { top: `${g.pos}px`, left: "0", width: `${layoutData().width}px` });
        if (!Number.isFinite(g.distance)) return [line];
        const label = document.createElement("span"); label.className = "nexus-guide-distance"; label.textContent = `${Math.round(g.distance)} px`;
        if (g.axis === "v") Object.assign(label.style, { left: `${g.pos + 7}px`, top: `${g.labelAt ?? 8}px` });
        else Object.assign(label.style, { left: `${g.labelAt ?? 8}px`, top: `${g.pos + 7}px` });
        return [line, label];
      }));
    };
    const anchors = (r,axis) => axis==="x" ? [r.x,r.x+r.w/2,r.x+r.w] : [r.y,r.y+r.h/2,r.y+r.h];
    const otherRects = excluded => {
      const out = [];
      const rectsById = new Map();
      for (const element of elements()) {
        if (element.hidden) continue;
        const id = element.dataset.id;
        const rect = rectOf(element);
        rectsById.set(id, rect);
        if (!excluded.has(id)) out.push(rect);
      }
      for (const group of sheet._activeGroups ?? []) {
        const members = (membersByGroupId.get(String(group.id)) ?? [])
          .filter(element => !excluded.has(element.dataset.id) && !element.hidden)
          .map(element => rectsById.get(element.dataset.id)).filter(Boolean);
        if (!members.length) continue;
        // Group alignment targets must follow live member geometry. Persisted group
        // coordinates may be legacy/stale and are not authoritative surface bounds.
        const x = Math.min(...members.map(rect => rect.x));
        const y = Math.min(...members.map(rect => rect.y));
        const right = Math.max(...members.map(rect => rect.x + rect.w));
        const bottom = Math.max(...members.map(rect => rect.y + rect.h));
        out.push({ x, y, w: right - x, h: bottom - y });
      }
      return out;
    };
    // A busca binária preserva o critério de desempate anterior sem comparar todos os pares.
    const bestMatch = (sources, targets, axis, tolerance = 7) =>
      findBestAlignmentMatch(sources, targets, axis, tolerance);
    const alignMove = (starts, dx, dy, targets) => {
      const moved=starts.map(s=>({x:s.x+dx,y:s.y+dy,w:s.w,h:s.h}));
      const mx=bestMatch(moved,targets,"x"),my=bestMatch(moved,targets,"y");
      const lines=[];if(mx) {dx+=mx.delta;lines.push({axis:"v",pos:mx.pos,distance:mx.distance,labelAt:mx.labelAt});}if(my){dy+=my.delta;lines.push({axis:"h",pos:my.pos,distance:my.distance,labelAt:my.labelAt});}drawGuides(lines);return {dx,dy};
    };
    const alignResize = (box, targets, direction) => {
      const lines=[];
      for(const axis of ["x","y"]){
        const edge=axis==="x"?(direction.includes("w")?"w":direction.includes("e")?"e":null):(direction.includes("n")?"n":direction.includes("s")?"s":null);
        if(!edge)continue;
        const start=axis==="x"?box.x:box.y, size=axis==="x"?box.w:box.h;
        // O ponto fixo do lado oposto permanece parado; a borda e o centro móvel podem encaixar nos três pontos-alvo.
        const candidates=edge==="e"||edge==="s"?[{v:start+size,factor:1},{v:start+size/2,factor:0.5}]:[{v:start,factor:1},{v:start+size/2,factor:0.5}];
        let best=null;
        for(const own of candidates)for(const target of targets)for(const other of anchors(target,axis)){
          const delta=other-own.v;if(Math.abs(delta)<=7&&(!best||Math.abs(delta)<Math.abs(best.delta)))best={delta,pos:other,factor:own.factor};
        }
        if(best){const amount=best.delta/best.factor;if(axis==="x"){if(edge==="w"){box.x+=amount;box.w-=amount;}else box.w+=amount;}else{if(edge==="n"){box.y+=amount;box.h-=amount;}else box.h+=amount;}lines.push({axis:axis==="x"?"v":"h",pos:best.pos});}
      }
      drawGuides(lines);return box;
    };
    const edgeAt = (el,e) => {
      const r=el.getBoundingClientRect(), x=e.clientX-r.left, y=e.clientY-r.top, t=7;
      const n=y<=t,s=y>=r.height-t,w=x<=t, east=x>=r.width-t;
      return `${n?"n":s?"s":""}${w?"w":east?"e":""}` || null;
    };
    // Grupos são superfícies independentes; os componentes nunca são reparentados.
    let membersByGroupId = new Map();
    let groupsById = new Map();
    let groupSurfacesById = new Map();
    const renderGroups = () => {
      const rendered = renderCanvasGroups(sheet, root);
      groupsById = rendered.hierarchy?.groupById ?? new Map();
      membersByGroupId = rendered.membersByGroupId ?? new Map();
      groupSurfacesById = rendered.groupSurfacesById ?? new Map();
      sheet._groupHierarchy = rendered.hierarchy;
      sheet._activeGroups = rendered.groups ?? [];
    };
    const updateConnectedCorners = () => updateCanvasConnectedCorners(canvas);
    let cornerFrame = 0;
    const scheduleConnectedCorners = () => {
      if (cornerFrame) return;
      cornerFrame = requestAnimationFrame(() => { cornerFrame = 0; updateConnectedCorners(); });
    };
    listen(canvas,"nexus:selectionchange", scheduleConnectedCorners);
    const syncGroupBounds = (updateCorners = true) => {
      const activeGroups = sheet._activeGroups ?? [];
      const geometryComponents = elements().map(element => ({
        id: String(element.dataset.id),
        ...rectOf(element),
        hidden: !!element.hidden
      }));
      const { frames } = computeGroupFrames(activeGroups, geometryComponents, sheet._groupHierarchy);
      for (const group of activeGroups) {
        const frame = frames.get(String(group.id));
        const surface = groupSurfacesById.get(String(group.id));
        if (!frame || !surface) continue;
        Object.assign(surface.style, {
          left: `${frame.x}px`, top: `${frame.y}px`,
          width: `${frame.w}px`, height: `${frame.h}px`
        });
        surface.style.setProperty("--nexus-group-bg", group.backgroundColor ?? sheet._currentLayout?.cardColor ?? "#273443");
        surface.style.setProperty("--nexus-group-border", group.borderColor ?? "#52647b");
        surface.style.setProperty("--nexus-group-radius", `${clamp(Number(group.borderRadius ?? 8), 0, 32)}px`);
      }
      if (updateCorners) scheduleConnectedCorners();
    };
    // Layout comes from the rendered context, avoiding an asynchronous race during listener setup.
    sheet._currentLayout = sheet._currentLayout ?? {groups:[]};
    try {
      const raw = sheet.actor.getFlag("nexus", "layouts") ?? {};
      sheet._currentLayout = raw[sheet._activeLayoutId()] ?? sheet._currentLayout;
    } catch (error) {
      console.warn("NEXUS | Não foi possível recuperar o layout ativo durante a montagem dos grupos", error);
    }
    renderGroups();
    updateConnectedCorners();
    const sizeReadout = document.createElement("div"); sizeReadout.className = "nexus-resize-readout"; sizeReadout.hidden = true; canvas.append(sizeReadout);
    const copySelectedComponents = () => {
      const payload = createGroupClipboardPayload({
        groups: sheet._currentLayout?.groups ?? [],
        components: sheet._currentLayout?.components ?? [],
        selectedComponentIds: [...(sheet._selectedIds ?? [])],
        selectedGroupIds: [
          ...(sheet._selectedGroupIds ?? []),
          sheet._selectedGroupId
        ].filter(Boolean)
      });
      if (!payload.components.length && !payload.groups.length) return false;
      sheet._clipboard = payload;
      return true;
    };
    const pasteClipboardComponents = async () => {
      const clipboard = Array.isArray(sheet._clipboard)
        ? { components: sheet._clipboard, groups: [] }
        : sheet._clipboard;
      if (!clipboard || (!clipboard.components?.length && !clipboard.groups?.length)) return false;
      const layouts = await sheet._readLayouts();
      const active = sheet._activeLayoutId();
      const layout = layouts[active];
      if (!layout) return false;
      const offset = Number(layout.gridSize) || 20;
      const remapped = remapGroupClipboardPayload(clipboard, type =>
        `${type === "group" ? "grp" : "cmp"}-${foundry.utils.randomID(8)}`
      );
      const { dx, dy } = getGroupClipboardTranslation(remapped, layout, offset);
      const firstStackOrder = Math.max(-1, ...layout.components.map(component => Number(component.stackOrder) || 0)) + 1;
      const copies = remapped.components.map((component, index) => ({
        ...component,
        x: (Number.isFinite(Number(component.x)) ? Number(component.x) : 0) + dx,
        y: (Number.isFinite(Number(component.y)) ? Number(component.y) : 0) + dy,
        z: Number(component.z) || 0,
        stackOrder: firstStackOrder + index
      }));
      const groupCopies = remapped.groups.map(group => translateGroupFrame(group, dx, dy));
      if (!copies.length && !groupCopies.length) return false;
      sheet._captureHistory();
      layout.components.push(...copies);
      layout.groups ??= [];
      layout.groups.push(...groupCopies);
      await sheet._writeLayouts(layouts, active);
      sheet._selectedIds = new Set(copies.map(component => component.id));
      const rootGroupIds = groupCopies.filter(group => !group.parentGroupId).map(group => String(group.id));
      sheet._selectedGroupIds = new Set(rootGroupIds);
      sheet._selectedGroupId = rootGroupIds[0] ?? null;
      sheet.render({ force: true });
      return true;
    };
    const cutSelectedComponents = async () => {
      const ids = [...(sheet._selectedIds ?? [])];
      if (!ids.length || !copySelectedComponents()) return;
      await sheet._deleteComponents(ids);
    };
    const saveSelectionToLibrary = async (componentId, groupId) => {
      const payload = createSheetLibraryDragPayload({
        layout: sheet._currentLayout,
        componentId: componentId || [...(sheet._selectedIds ?? [])][0] || "",
        selectedGroupId: groupId || sheet._selectedGroupId || "",
        hierarchy: sheet._groupHierarchy,
        componentTypes: COMPONENTS
      });
      if (!payload) throw new Error("Não foi possível preparar este recurso para a Biblioteca.");
      const save = globalThis.game?.nexus?.library?.saveSheetResource;
      if (typeof save !== "function") throw new Error("O salvamento na Biblioteca não está disponível.");
      await save(payload);
    };
    sheet._closeContextMenu?.();
    sheet._closeContextMenu = null;
    listen(canvas,"contextmenu", event => {
      if (sheet._mode !== "edit") return;
      event.preventDefault();
      event.stopPropagation();
      const component = event.target.closest(".nexus-component");
      const groupSurface = event.target.closest(".nexus-group-surface");
      const groupId = String(groupSurface?.dataset.groupId ?? "");
      if (component) {
        if (!sheet._selectedIds.has(component.dataset.id)) setSelection([component.dataset.id]);
        sheet._selectedGroupId = null;
      } else if (groupSurface) {
        const group = groupsById.get(groupId);
        if (group) {
          sheet._selectedGroupId = group.id;
          setSelection(membersByGroupId.get(String(group.id))?.map(element => element.dataset.id) ?? []);
        }
      }
      const ids = [...(sheet._selectedIds ?? [])];
      const count = ids.length;
      const selectedGroupId = groupId || sheet._selectedGroupId || "";
      const canUngroup = Boolean(selectedGroupId || (sheet._activeGroups ?? []).some(group =>
        (group.componentIds ?? []).every(id => sheet._selectedIds.has(id))
      ));
      const openProperties = () => {
        sheet._mode = "edit";
        sheet._selectedGroupId = selectedGroupId || null;
        sheet._componentEditorTargetId = selectedGroupId ? null : (count === 1 ? ids[0] : null);
        sheet._openAppearancePanels ??= new Set();
        sheet._openAppearancePanels.add("component");
        sheet.render({ force: true });
      };
      sheet._closeContextMenu?.();
      sheet._closeContextMenu = showUniversalContextMenu(event, [
        { label: "Recortar", disabled: count === 0, action: cutSelectedComponents },
        { label: "Copiar", disabled: count === 0, action: copySelectedComponents },
        { label: "Colar", disabled: !(sheet._clipboard?.components?.length || Array.isArray(sheet._clipboard)), action: pasteClipboardComponents },
        { separator: true },
        { label: "Novo", children: [
          { label: "Card", action: async () => sheet._addComponent("custom-card", { template: { customLabel: "Card", text: "" } }) }
        ]},
        { label: "Salvar na Biblioteca…", disabled: count === 0, action: () => saveSelectionToLibrary(component?.dataset?.id ?? "", selectedGroupId) },
        { label: "Propriedades", disabled: count !== 1 && !selectedGroupId, action: openProperties },
        { separator: true },
        { label: "Agrupar seleção", disabled: count + (sheet._selectedGroupIds?.size ?? (sheet._selectedGroupId ? 1 : 0)) < 2, action: () => sheet._groupSelection($(root)) },
        { label: "Criar vínculo", disabled: count < 2, action: () => sheet._createComponentLink(ids) },
        { label: "Desagrupar", disabled: !canUngroup, action: () => sheet._ungroupSelection($(root)) },
        { separator: true },
        { label: "Duplicar", disabled: count === 0 && !selectedGroupId, action: () => sheet._duplicateComponents(ids, [...(sheet._selectedGroupIds ?? []), selectedGroupId].filter(Boolean)) },
        { label: "Trazer para frente", disabled: count === 0, action: () => sheet._changeLayer("front") },
        { label: "Enviar para trás", disabled: count === 0, action: () => sheet._changeLayer("back") },
        { label: "Excluir", danger: true, disabled: count === 0, action: () => sheet._deleteComponents(ids) }
      ], {
        ariaLabel: "Ações do Canvas",
        ownerId: sheet.id,
        onError: error => globalThis.ui?.notifications?.warn?.(String(error?.message ?? error))
      });
    });
    let gesture=null;
    // Centraliza a seleção no método da ficha. A implementação compartilhada
    // protege o inspetor quando o painel ainda não está montado em uma janela.
    const setSelection = ids => {
      const selectedIds = Array.from(ids ?? []).filter(Boolean);
      sheet._setSelection($(root), selectedIds);
      scheduleConnectedCorners();
      for (const surface of groupSurfacesById.values()) {
        const group = (sheet._activeGroups ?? []).find(item => item.id === surface.dataset.groupId);
        const hasSelectedMember = !!group && (membersByGroupId.get(String(group.id)) ?? []).some(element => sheet._selectedIds?.has(element.dataset.id));
        surface.classList.toggle("is-selected", surface.dataset.groupId === sheet._selectedGroupId || hasSelectedMember);
        surface.classList.toggle("is-structurally-selected", surface.dataset.groupId === String(sheet._selectedGroupId ?? "") || sheet._selectedGroupIds?.has(String(surface.dataset.groupId)));
      }
    };
    setSelection([...sheet._selectedIds]);
    let lastComponentPointerDown = { id: null, at: 0 };
    let suppressNativeDoubleClickUntil = 0;
    const openComponentInspector = () => {
      const selected = [...(sheet._selectedIds ?? [])];
      const componentId = selected.length === 1 ? selected[0] : sheet._componentEditorTargetId;
      if (componentId) {
        sheet._componentEditorTargetId = componentId;
        sheet._setSelection?.($(sheet.element), [componentId]);
      } else if (!sheet._selectedGroupId) return;
      // ApplicationV2 inspector is opened through the same rail action
      // used by the floating toolbar; group selection remains supported.
      void sheet._openFloatingPanel?.("component");
    };
    listen(root,"dblclick", event => {
      if (performance.now() < suppressNativeDoubleClickUntil) return;
      if (sheet._mode !== "edit") return;
      const target = event.target instanceof Element ? event.target : event.target?.parentElement;
      const component = target?.closest(".nexus-component");
      const surface = target?.closest(".nexus-group-surface");
      if (!canvas.contains(component ?? surface)) return;
      if (component) {
        sheet._componentEditorTargetId = component.dataset.id;
        setSelection([component.dataset.id]);
      } else {
        const group = (sheet._activeGroups ?? []).find(item => item.id === surface.dataset.groupId);
        if (!group) return;
        sheet._selectedGroupId = group.id;
        setSelection(membersByGroupId.get(String(group.id))?.map(element => element.dataset.id) ?? []);
      }
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation?.();
      openComponentInspector();
    }, true);
    const saveAfterGesture = async touched => { await sheet._saveCanvas(html, touched); };
    const clearPointerIntent = () => {
      sheet._nexusInteractionActive = false;
      delete canvas.dataset.nexusGestureActive;
    };
    const beginGroupMove = (group, p, event) => {
      if (!group) return false;
      let ancestorId = sheet._groupHierarchy?.parentById?.get(String(group.id)) ?? "";
      const visited = new Set();
      const ancestors = [];
      while (ancestorId && !visited.has(ancestorId)) {
        visited.add(ancestorId);
        const ancestor = groupsById.get(ancestorId);
        if (ancestor) ancestors.push(ancestor);
        ancestorId = sheet._groupHierarchy?.parentById?.get(ancestorId) ?? "";
      }
      const groupMembers = membersByGroupId.get(String(group.id)) ?? [];
      const movableMembers = getMovableGroupElements(group, ancestors, groupMembers);
      sheet._selectedGroupId = group.id;
      // Preserve the full visual selection; only eligible descendants enter the gesture.
      setSelection(groupMembers.map(element => element.dataset.id));
      const starts = movableMembers.map(el => ({ el, ...rectOf(el) }));
      const geometryComponents = elements().map(element => ({
        id: String(element.dataset.id), ...rectOf(element), hidden: !!element.hidden
      }));
      const frameMap = computeGroupFrames(sheet._activeGroups ?? [], geometryComponents, sheet._groupHierarchy).frames;
      const groupStart = frameMap.get(String(group.id)) ?? (starts.length ? {
        x: Math.min(...starts.map(item => item.x)),
        y: Math.min(...starts.map(item => item.y)),
        w: Math.max(...starts.map(item => item.x + item.w)) - Math.min(...starts.map(item => item.x)),
        h: Math.max(...starts.map(item => item.y + item.h)) - Math.min(...starts.map(item => item.y))
      } : null);
      const movableGroupIds = getMovableGroupSubtreeIds(group.id, sheet._groupHierarchy, sheet._activeGroups ?? []);
      const hasFixedFrame = [...movableGroupIds].some(id => {
        const candidate = groupsById.get(id);
        return candidate?.geometryMode === "fixed" && !!frameMap.get(id);
      });
      const blockedByAncestor = ancestors.some(ancestor => ancestor?.locked || ancestor?.hidden);
      if (blockedByAncestor || group.locked || group.hidden) return false;
      if (!starts.length && !hasFixedFrame) return false;
      const groupTargets = (sheet._activeGroups ?? []).filter(item => movableGroupIds.has(String(item.id)));
      gesture = {
        type: "group-move", pointerId: event.pointerId, start: p, starts, group, groupStart,
        groupTargets, groupSnapshot: clone(groupTargets), historyCaptured: false, moved: false
      };
      canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      return true;
    };
    const beginGroupResize = (group, direction, p, event) => {
      if (!group || !["n", "ne", "e", "se", "s", "sw", "w", "nw"].includes(direction)) return false;
      let ancestorId = sheet._groupHierarchy?.parentById?.get(String(group.id)) ?? "";
      const visited = new Set(), ancestors = [];
      while (ancestorId && !visited.has(ancestorId)) {
        visited.add(ancestorId);
        const ancestor = groupsById.get(ancestorId);
        if (ancestor) ancestors.push(ancestor);
        ancestorId = sheet._groupHierarchy?.parentById?.get(ancestorId) ?? "";
      }
      if (group.locked || group.hidden || ancestors.some(ancestor => ancestor?.locked || ancestor?.hidden)) return false;
      const geometryComponents = elements().map(element => ({
        id: String(element.dataset.id), ...rectOf(element), hidden: !!element.hidden
      }));
      const groupStart = computeGroupFrames(sheet._activeGroups ?? [], geometryComponents, sheet._groupHierarchy).frames.get(String(group.id));
      if (!groupStart) return false;
      sheet._selectedGroupId = group.id;
      sheet._selectedGroupIds = new Set([String(group.id)]);
      setSelection((membersByGroupId.get(String(group.id)) ?? []).map(element => element.dataset.id));
      canvas.focus({ preventScroll: true });
      sheet._nexusCanvasKeyboardFocus = true;
      sheet._nexusInteractionActive = true;
      canvas.dataset.nexusGestureActive = "true";
      gesture = { type: "group-resize", pointerId: event.pointerId, direction, start: p, starts: [], group, groupStart, groupStartData: clone(group), historyCaptured: false, moved: false };
      canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      return true;
    };
    canvas.tabIndex = 0;
    listen(canvas,"focus", () => { sheet._nexusCanvasKeyboardFocus = true; });
    listen(canvas,"pointerdown",event=>{
      if(sheet._mode!=="edit")return;
      const resizeHandle = event.target.closest(".nexus-group-resize-handle");
      if (resizeHandle) {
        const group = groupsById.get(String(resizeHandle.dataset.groupId ?? ""));
        if (group && beginGroupResize(group, resizeHandle.dataset.direction, point(event), event)) return;
      }
      if(event.target.closest("button,input,textarea,select,[contenteditable='true']"))return;
      // O foco só vai para o Canvas quando o próprio Canvas recebe interação.
      // Cliques em inspetores e menus não passam por este listener.
      canvas.focus({ preventScroll: true });
      sheet._nexusCanvasKeyboardFocus = true;
      sheet._nexusInteractionActive=true;
      canvas.dataset.nexusGestureActive = "true";
      const p=point(event), component=event.target.closest(".nexus-component"), surface=event.target.closest(".nexus-group-surface"), mod=event.ctrlKey||event.metaKey||event.shiftKey;
      if(surface && !component){
        const group = groupsById.get(surface.dataset.groupId);
        if (group && mod) {
          const groupIds = membersByGroupId.get(String(group.id)) ?? [];
          const nextGroups = new Set(sheet._selectedGroupIds ?? []);
          const groupId = String(group.id);
          const removing = nextGroups.has(groupId);
          removing ? nextGroups.delete(groupId) : nextGroups.add(groupId);
          const next = new Set(sheet._selectedIds ?? []);
          for (const id of groupIds) {
            if (!removing) next.add(String(id));
            else if (![...nextGroups].some(selectedId =>
              (sheet._groupHierarchy?.descendants.get(String(selectedId)) ?? []).includes(String(id))
            )) next.delete(String(id));
          }
          sheet._selectedGroupIds = nextGroups;
          setSelection([...next]);
          clearPointerIntent();
          event.preventDefault();
          return;
        }
        if (group) {
          if (beginGroupMove(group, p, event)) return;
          sheet._selectedGroupIds = new Set([String(group.id)]);
          setSelection(membersByGroupId.get(String(group.id))?.map(element => element.dataset.id) ?? []);
          clearPointerIntent();
          event.preventDefault();
          return;
        }
      }
      if(component?.classList.contains("is-locked")) { clearPointerIntent(); return; }
      if(!component){gesture={type:"marquee",pointerId:event.pointerId,start:p,additive:mod,original:new Set(sheet._selectedIds)};selectionBox.hidden=true;Object.assign(selectionBox.style,{left:`${p.x}px`,top:`${p.y}px`,width:"0px",height:"0px"});canvas.setPointerCapture(event.pointerId);event.preventDefault();return;}
      const id=component.dataset.id; let edge=edgeAt(component,event);
      if (sheet._openAppearancePanels?.has("component")) {
        requestAnimationFrame(() => {
          const inspector = sheet._nexusPanelWindows?.get("component");
          if (!inspector?.rendered || !inspector.element?.isConnected) return;
          inspector.bringToFront?.();
          inspector.element.classList.add("nexus-window-active");
          for (const other of sheet._nexusPanelWindows?.values?.() ?? []) if (other !== inspector) other.element?.classList.remove("nexus-window-active");
        });
      }
      if (sheet._selectedIds.size > 1 && sheet._selectedIds.has(id)) edge = null;
      const now = performance.now();
      if (lastComponentPointerDown.id === id && now - lastComponentPointerDown.at <= 380 && !mod) {
        lastComponentPointerDown = { id: null, at: 0 };
        suppressNativeDoubleClickUntil = now + 500;
        sheet._componentEditorTargetId = id;
        setSelection([id]);
        event.preventDefault(); event.stopPropagation();
        openComponentInspector();
        clearPointerIntent();
        return;
      }
      lastComponentPointerDown = mod ? { id: null, at: 0 } : { id, at: now };
      if(mod){const next=new Set(sheet._selectedIds);next.has(id)?next.delete(id):next.add(id);setSelection([...next]);clearPointerIntent();return;}
      else {
        const groupId = component.dataset.groupId;
        const group = groupId ? (sheet._activeGroups ?? []).find(g => g.id === groupId) : null;
        if (!sheet._selectedIds.has(id)) sheet._selectedGroupIds = new Set();
        if (!sheet._selectedIds.has(id)) setSelection([id]);
      }
      const selected=elements().filter(el=>sheet._selectedIds.has(el.dataset.id));
      const starts=selected.map(el=>({el,...rectOf(el)}));
      gesture={type:edge?"resize":"move",pointerId:event.pointerId,direction:edge,start:p,starts,original:new Set(sheet._selectedIds),target:component,moved:false};
      canvas.setPointerCapture(event.pointerId);event.preventDefault();
    });
    let lastCursorTarget = null;
    const processPointerMove = event => {
      if(!gesture){
        if(sheet._mode==="edit"){
          const target=event.target instanceof Element ? event.target.closest(".nexus-component,.nexus-group-surface") : null;
          if(lastCursorTarget && lastCursorTarget !== target) lastCursorTarget.style.removeProperty("cursor");
          lastCursorTarget = target;
          if(target){
            if(target.classList.contains("nexus-group-surface")) target.style.cursor="grab";
            else { const edge=edgeAt(target,event); target.style.cursor=edge?({n:"ns-resize",s:"ns-resize",e:"ew-resize",w:"ew-resize",ne:"nesw-resize",sw:"nesw-resize",nw:"nwse-resize",se:"nwse-resize"}[edge]):"grab"; }
          }
        }
        return;
      }
      if (!isCanvasGesturePointer(gesture, event)) return;
      const p=point(event),l=layoutData(),dx=p.x-gesture.start.x,dy=p.y-gesture.start.y;
      if(gesture.type==="marquee"){
        if(Math.abs(dx)+Math.abs(dy)<4)return;
        gesture.moved=true;
        selectionBox.hidden=false;
        const x=Math.min(p.x,gesture.start.x),y=Math.min(p.y,gesture.start.y),w=Math.abs(dx),h=Math.abs(dy);
        Object.assign(selectionBox.style,{left:`${x}px`,top:`${y}px`,width:`${w}px`,height:`${h}px`});
        const hits=elements().filter(el=>!el.hidden&&(()=>{const r=rectOf(el);return r.x<x+w&&r.x+r.w>x&&r.y<y+h&&r.y+r.h>y;})()).map(el=>el.dataset.id);
        const next = [...new Set([...(gesture.additive?gesture.original:[]),...hits])];
        const current = sheet._selectedIds ?? new Set();
        if (next.length !== current.size || next.some(id => !current.has(id))) setSelection(next);
        return;
      }
      if (Math.abs(dx) + Math.abs(dy) < 0.25) return;
      gesture.moved = true;
      const excluded = new Set(gesture.starts.map(item => item.el.dataset.id));
      if (gesture.type === "group-move" || gesture.type === "group-resize") {
        for (const member of membersByGroupId.get(String(gesture.group.id)) ?? []) excluded.add(member.dataset.id);
      }
      const targets = otherRects(excluded);
      clearGuides();
      if(gesture.type==="move"||gesture.type==="group-move"){
        const startsBounds = gesture.starts.length ? {
          x: Math.min(...gesture.starts.map(item => item.x)),
          y: Math.min(...gesture.starts.map(item => item.y)),
          w: Math.max(...gesture.starts.map(item => item.x + item.w)) - Math.min(...gesture.starts.map(item => item.x)),
          h: Math.max(...gesture.starts.map(item => item.y + item.h)) - Math.min(...gesture.starts.map(item => item.y))
        } : null;
        const bounds = gesture.type === "group-move" ? (gesture.groupStart ?? startsBounds) : startsBounds;
        if (!bounds) return;
        const minX = bounds.x, minY = bounds.y, maxR = bounds.x + bounds.w, maxB = bounds.y + bounds.h;
        let mx=l.snap?Math.round((minX+dx)/l.grid)*l.grid-minX:dx,my=l.snap?Math.round((minY+dy)/l.grid)*l.grid-minY:dy;
        if(l.smart){const sourceRects=gesture.starts.map(s=>({x:s.x,y:s.y,w:s.w,h:s.h}));if(gesture.type==="group-move"&&gesture.groupStart)sourceRects.push({...gesture.groupStart});const aligned=alignMove(sourceRects.map(r=>({x:r.x,y:r.y,w:r.w,h:r.h})),mx,my,targets);mx=aligned.dx;my=aligned.dy;}
        mx=clamp(mx,-minX,l.width-maxR);my=clamp(my,-minY,l.height-maxB);
        for(const s of gesture.starts){s.el.style.left=`${s.x+mx}px`;s.el.style.top=`${s.y+my}px`;}
        if (gesture.type === "group-move" && gesture.groupSnapshot) {
          const translated = translateGroupContents(gesture.groupSnapshot, [], gesture.group.id, mx, my, sheet._groupHierarchy);
          if (translated.ok) {
            const translatedById = new Map(translated.groups.map(item => [String(item.id), item]));
            for (const target of sheet._activeGroups ?? []) {
              const next = translatedById.get(String(target.id));
              if (!next) continue;
              const explicitFrame = normalizeGroupFrame(next.frame);
              if (explicitFrame) target.frame = explicitFrame;
              else if (target.geometryMode === "fixed") {
                target.x = next.x; target.y = next.y; target.w = next.w; target.h = next.h;
              }
              if (next.layoutOrigin) target.layoutOrigin = next.layoutOrigin;
            }
          }
        }
        const distance = Math.round(Math.hypot(mx, my));
        sizeReadout.textContent = `${distance} px`;
        sizeReadout.hidden = false;
        sizeReadout.style.left = `${clamp(minX + mx + 8, 4, l.width - 100)}px`;
        sizeReadout.style.top = `${clamp(minY + my - 30, 4, l.height - 32)}px`;
      }else if(gesture.type==="group-resize"){
        const g=gesture.group,q=gesture.groupStart,d=gesture.direction;let box={...q};
        if(d.includes("e"))box.w=q.w+dx;if(d.includes("s"))box.h=q.h+dy;
        if(d.includes("w")){box.x=q.x+dx;box.w=q.w-dx;}if(d.includes("n")){box.y=q.y+dy;box.h=q.h-dy;}
        box.w=Math.max(100,box.w);box.h=Math.max(70,box.h);
        if(l.snap){if(d.includes("w"))box.x=Math.round(box.x/l.grid)*l.grid;if(d.includes("n"))box.y=Math.round(box.y/l.grid)*l.grid;if(d.includes("e"))box.w=Math.round((box.x+box.w)/l.grid)*l.grid-box.x;if(d.includes("s"))box.h=Math.round((box.y+box.h)/l.grid)*l.grid-box.y;}
        if(l.smart)box=alignResize(box,targets,d);
        box.x=clamp(box.x,0,Math.max(0,l.width-100));box.y=clamp(box.y,0,Math.max(0,l.height-70));
        box.w=Math.min(Math.max(100,box.w),l.width-box.x);box.h=Math.min(Math.max(70,box.h),l.height-box.y);
        const resized = resizeGroupFrame(sheet._activeGroups ?? [], g.id, box);
        if (resized.ok) {
          const updated = resized.groups.find(item => String(item.id) === String(g.id));
          if (updated) Object.assign(g, updated);
        }
        sizeReadout.textContent = `Tamanho: ${Math.round(box.w)} × ${Math.round(box.h)} px`; sizeReadout.hidden = false;
        sizeReadout.style.left = `${clamp(box.x + box.w - 180, 4, l.width - 184)}px`; sizeReadout.style.top = `${Math.max(4, box.y - 34)}px`;
      }else{
        const s=gesture.starts[0],d=gesture.direction;let box={x:s.x,y:s.y,w:s.w,h:s.h};
        if(d.includes("e"))box.w=s.w+dx;if(d.includes("s"))box.h=s.h+dy;
        if(d.includes("w")){box.x=s.x+dx;box.w=s.w-dx;}if(d.includes("n")){box.y=s.y+dy;box.h=s.h-dy;}
        box.w=Math.max(20,box.w);box.h=Math.max(20,box.h);
        if(l.snap){if(d.includes("w"))box.x=Math.round(box.x/l.grid)*l.grid;if(d.includes("n"))box.y=Math.round(box.y/l.grid)*l.grid;if(d.includes("e"))box.w=Math.round((box.x+box.w)/l.grid)*l.grid-box.x;if(d.includes("s"))box.h=Math.round((box.y+box.h)/l.grid)*l.grid-box.y;}
        if(l.smart){
          box=alignResize(box,targets,d);
        }
        box=clampBox(box,l);
        box = { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) };
        box=clampBox(box,l);
        Object.assign(s.el.style,{left:`${box.x}px`,top:`${box.y}px`,width:`${box.w}px`,height:`${box.h}px`});
        sizeReadout.textContent = `Tamanho: ${box.w} × ${box.h} px`; sizeReadout.hidden = false;
        sizeReadout.style.left = `${clamp(box.x + box.w - 180, 4, l.width - 184)}px`; sizeReadout.style.top = `${Math.max(4, box.y - 34)}px`;
      }
      // Os cantos conectados são recalculados ao terminar o gesto, não a cada frame.
      syncGroupBounds(false);
    };
    // Limita o trabalho pesado de alinhamento/seleção a no máximo um ciclo por frame.
    let pointerMoveFrame = 0;
    let latestPointerMove = null;
    listen(canvas,"pointermove", event => {
      latestPointerMove = event;
      if (pointerMoveFrame) return;
      pointerMoveFrame = requestAnimationFrame(() => {
        pointerMoveFrame = 0;
        const latest = latestPointerMove;
        latestPointerMove = null;
        if (latest) processPointerMove(latest);
      });
    });
    const clearInteractionCursor = () => {
      if (lastCursorTarget) lastCursorTarget.style.removeProperty("cursor");
      lastCursorTarget = null;
      canvas.style.removeProperty("cursor");
    };
    listen(canvas,"pointerleave", clearInteractionCursor);
    const finish = async event => {
      if (!isCanvasGesturePointer(gesture, event)) return;
      if (canvas.hasPointerCapture?.(event.pointerId)) {
        try { canvas.releasePointerCapture(event.pointerId); } catch (_error) {}
      }
      clearInteractionCursor();
      if (gesture.type === "marquee") selectionBox.hidden = true;
      sheet._suppressComponentClickUntil = gesture.moved ? performance.now() + 260 : 0;
      const shouldSave = gesture.moved && gesture.type !== "marquee";
      const touchedIds = shouldSave ? gesture.starts.map(item => item.el.dataset.id) : [];
      // History is captured only after a successful pointerup. A canceled gesture
      // must not leave a no-op entry in the undo stack.
      if (shouldSave) sheet._captureHistory();
      gesture = null;
      sheet._nexusInteractionActive = false;
      delete canvas.dataset.nexusGestureActive;
      sizeReadout.hidden = true;
      clearGuides();
      renderGroups();
      scheduleConnectedCorners();
      if (shouldSave) {
        await saveAfterGesture(touchedIds);
        sheet._refreshBoundComponents?.();
      }
    };
    const cancel = event => {
      if (!isCanvasGesturePointer(gesture, event)) return;
      const canceledGesture = gesture;
      if (canvas.hasPointerCapture?.(event.pointerId)) {
        try { canvas.releasePointerCapture(event.pointerId); } catch (_error) {}
      }
      if (pointerMoveFrame) cancelAnimationFrame(pointerMoveFrame);
      pointerMoveFrame = 0;
      latestPointerMove = null;
      clearInteractionCursor();
      if (canceledGesture.type === "marquee") {
        selectionBox.hidden = true;
        setSelection([...canceledGesture.original]);
      } else {
        restoreCanvasGestureStart(canceledGesture);
      }
      gesture = null;
      sheet._suppressComponentClickUntil = 0;
      sheet._nexusInteractionActive = false;
      delete canvas.dataset.nexusGestureActive;
      sizeReadout.hidden = true;
      clearGuides();
      syncGroupBounds(false);
      renderGroups();
      scheduleConnectedCorners();
    };
    listen(canvas,"pointerup",finish);
    listen(canvas,"pointercancel",cancel);
    const restoreCanvasKeyboardFocus = () => {
      if (!sheet._nexusCanvasKeyboardFocus) return;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const liveCanvas = sheet.element?.querySelector?.(".nexus-canvas");
        const active = document.activeElement;
        if (liveCanvas && (active === document.body || active === document.documentElement || active === canvas || !active?.isConnected)) {
          liveCanvas.focus({ preventScroll: true });
        }
      }));
    };
    let keyboardMoveHistoryCaptured = false;
    let keyboardMoveTouched = new Set();
    let keyboardMoveFrame = 0;
    let keyboardMoveDeltaX = 0;
    let keyboardMoveDeltaY = 0;
    let keyboardMoveElements = [];
    let keyboardMoveAllElements = [];
    let keyboardMoveStarts = [];
    let keyboardMoveLayout = null;
    let keyboardMovePending = false;
    const beginKeyboardMove = () => {
      if (keyboardMoveHistoryCaptured) return keyboardMoveElements.length > 0;
      // Match pointer gestures: inherited locks and hidden components are not movable.
      // Resolve eligibility before creating an undo entry, so a blocked selection is a no-op.
      keyboardMoveAllElements = elements();
      keyboardMoveElements = getMovableCanvasElements(keyboardMoveAllElements, sheet._selectedIds);
      if (!keyboardMoveElements.length) return false;
      keyboardMoveStarts = keyboardMoveElements.map(el => ({ el, ...rectOf(el) }));
      sheet._captureHistory();
      canvas.dataset.nexusGestureActive = "true";
      keyboardMoveHistoryCaptured = true;
      keyboardMoveTouched = new Set();
      keyboardMoveLayout = layoutData();
      keyboardMoveDeltaX = 0;
      keyboardMoveDeltaY = 0;
      return true;
    };
    const applyKeyboardMoveFrame = () => {
      keyboardMoveFrame = 0;
      if (!keyboardMoveElements.length || !keyboardMovePending) return;
      keyboardMovePending = false;
      const minX = Math.min(...keyboardMoveStarts.map(item => item.x));
      const minY = Math.min(...keyboardMoveStarts.map(item => item.y));
      const maxX = Math.max(...keyboardMoveStarts.map(item => item.x + item.w));
      const maxY = Math.max(...keyboardMoveStarts.map(item => item.y + item.h));
      const dx = clamp(keyboardMoveDeltaX, -minX, keyboardMoveLayout.width - maxX);
      const dy = clamp(keyboardMoveDeltaY, -minY, keyboardMoveLayout.height - maxY);
      for (const item of keyboardMoveStarts) {
        item.el.style.left = `${item.x + dx}px`;
        item.el.style.top = `${item.y + dy}px`;
        keyboardMoveTouched.add(item.el.dataset.id);
      }
      syncGroupBounds(false);
    };
    const queueKeyboardMove = (dx, dy) => {
      if (!beginKeyboardMove()) return false;
      keyboardMoveDeltaX += dx;
      keyboardMoveDeltaY += dy;
      keyboardMovePending = true;
      if (!keyboardMoveFrame) keyboardMoveFrame = requestAnimationFrame(applyKeyboardMoveFrame);
      return true;
    };
    const flushKeyboardMove = async () => {
      if (keyboardMoveFrame) { cancelAnimationFrame(keyboardMoveFrame); applyKeyboardMoveFrame(); }
      else if (keyboardMovePending) applyKeyboardMoveFrame();
      if (!keyboardMoveHistoryCaptured) return;
      const touched = [...keyboardMoveTouched];
      keyboardMoveHistoryCaptured = false;
      keyboardMoveTouched = new Set();
      keyboardMoveElements = [];
      keyboardMoveAllElements = [];
      keyboardMoveStarts = [];
      keyboardMoveLayout = null;
      keyboardMovePending = false;
      keyboardMoveDeltaX = 0;
      keyboardMoveDeltaY = 0;
      delete canvas.dataset.nexusGestureActive;
      if (touched.length) {
        renderGroups();
        scheduleConnectedCorners();
        try { await saveAfterGesture(touched); }
        finally { restoreCanvasKeyboardFocus(); }
      }
    };
    const keyboardMoveKeyUp = event => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) void flushKeyboardMove();
    };
    const keyboardMoveBlur = () => { void flushKeyboardMove(); };
        const keyHandler=async event=>{
      const isTypingTarget = event.target?.matches?.("input,textarea,select,[contenteditable=true]") || event.target?.isContentEditable;
      const inlinePanel = sheet.element?.querySelector(".nexus-appearance-drawer");
      const focusedInPanel = !!inlinePanel?.contains(event.target);
      const liveCanvas = sheet.element?.querySelector?.(".nexus-canvas") ?? canvas;
      const activeElement = document.activeElement;
      const focusedInCanvas = !!liveCanvas && (activeElement === liveCanvas || liveCanvas.contains(activeElement)
        || (sheet._nexusCanvasKeyboardFocus && (activeElement === document.body || activeElement === document.documentElement)));
      if (sheet._mode !== "edit") return;
      const resizeHandle = event.target?.closest?.(".nexus-group-resize-handle");
      if (resizeHandle && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
        const group = groupsById.get(String(resizeHandle.dataset.groupId ?? ""));
        const direction = String(resizeHandle.dataset.direction ?? "");
        const geometryComponents = elements().map(element => ({
          id: String(element.dataset.id), ...rectOf(element), hidden: !!element.hidden
        }));
        const currentFrame = computeGroupFrames(sheet._activeGroups ?? [], geometryComponents, sheet._groupHierarchy).frames.get(String(group?.id ?? ""));
        let ancestorId = group ? (sheet._groupHierarchy?.parentById?.get(String(group.id)) ?? "") : "";
        const visited = new Set();
        let blockedByAncestor = false;
        while (ancestorId && !visited.has(ancestorId)) {
          visited.add(ancestorId);
          const ancestor = groupsById.get(ancestorId);
          if (ancestor?.locked || ancestor?.hidden) blockedByAncestor = true;
          ancestorId = sheet._groupHierarchy?.parentById?.get(ancestorId) ?? "";
        }
        if (group && currentFrame && !group.locked && !group.hidden && !blockedByAncestor) {
          event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation?.();
          const layout = layoutData();
          const gridStep = Math.max(1, Number(layout.grid) || 1);
          const step = event.shiftKey ? gridStep * 5 : (layout.snap ? gridStep : 1);
          const box = { ...currentFrame };
          if (event.key === "ArrowLeft" && direction.includes("w")) { box.x -= step; box.w += step; }
          if (event.key === "ArrowRight" && direction.includes("w")) { box.x += step; box.w -= step; }
          if (event.key === "ArrowRight" && direction.includes("e")) box.w += step;
          if (event.key === "ArrowLeft" && direction.includes("e")) box.w -= step;
          if (event.key === "ArrowUp" && direction.includes("n")) { box.y -= step; box.h += step; }
          if (event.key === "ArrowDown" && direction.includes("n")) { box.y += step; box.h -= step; }
          if (event.key === "ArrowDown" && direction.includes("s")) box.h += step;
          if (event.key === "ArrowUp" && direction.includes("s")) box.h -= step;
          box.w = Math.max(100, box.w); box.h = Math.max(70, box.h);
          box.x = clamp(box.x, 0, Math.max(0, layout.width - 100));
          box.y = clamp(box.y, 0, Math.max(0, layout.height - 70));
          box.w = Math.min(box.w, layout.width - box.x);
          box.h = Math.min(box.h, layout.height - box.y);
          const changed = box.x !== currentFrame.x || box.y !== currentFrame.y || box.w !== currentFrame.w || box.h !== currentFrame.h;
          if (changed) {
            const resized = resizeGroupFrame(sheet._activeGroups ?? [], group.id, box);
            if (resized.ok) {
              sheet._captureHistory();
              const updated = resized.groups.find(item => String(item.id) === String(group.id));
              if (updated) Object.assign(group, updated);
              syncGroupBounds(false);
              await saveAfterGesture([]);
              requestAnimationFrame(() => requestAnimationFrame(() => {
                const handles = Array.from(canvas.querySelectorAll(".nexus-group-resize-handle"));
                handles.find(handle => String(handle.dataset.groupId) === String(group.id)
                  && handle.dataset.direction === direction)?.focus?.();
              }));
            }
          }
          return;
        }
      }
      const editorPanelsOpen = !!sheet.element?.querySelector('[data-tool-panel="component"].active, [data-tool-panel="behavior"].active');
      const controlledTokens = globalThis.canvas?.tokens?.controlled ?? [];
      const hasDirectlyActiveToken = controlledTokens.length > 0;
      // Em campos de texto, a tecla continua editando o texto, mas nunca
      // propaga para os atalhos globais do canvas da cena.
      if ((event.key === "Delete" || event.key === "Backspace") && editorPanelsOpen && isTypingTarget) {
        event.stopPropagation(); event.stopImmediatePropagation?.(); return;
      }
      // Com painéis de edição abertos, Delete/Backspace só alcança tokens
      // realmente controlados no canvas da cena.
      if ((event.key === "Delete" || event.key === "Backspace") && editorPanelsOpen && !isTypingTarget) {
        if (hasDirectlyActiveToken) return;
        event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation?.();
        if (focusedInCanvas && sheet._selectedIds?.size) {
          await sheet._deleteComponents([...sheet._selectedIds]);
          restoreCanvasKeyboardFocus();
        }
        return;
      }
      if ((event.key === "Delete" || event.key === "Backspace") && focusedInPanel && !isTypingTarget) {
        event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation?.(); return;
      }
      if (!focusedInCanvas || focusedInPanel || isTypingTarget) return;
      const mod=event.ctrlKey||event.metaKey;
      if(mod&&event.key.toLowerCase()==="z"){event.preventDefault();event.stopPropagation();event.stopImmediatePropagation?.();if(event.shiftKey)await sheet._restoreHistory(sheet._redoStack,sheet._undoStack);else await sheet._restoreHistory(sheet._undoStack,sheet._redoStack);restoreCanvasKeyboardFocus();return;}
      if(mod&&event.key.toLowerCase()==="y"){event.preventDefault();event.stopPropagation();event.stopImmediatePropagation?.();await sheet._restoreHistory(sheet._redoStack,sheet._undoStack);restoreCanvasKeyboardFocus();return;}
      if(mod&&event.key.toLowerCase()==="c"){
        if(!copySelectedComponents())return;
        event.preventDefault();event.stopPropagation();event.stopImmediatePropagation?.();return;
      }
      if(mod&&event.key.toLowerCase()==="v"){
        if(!Array.isArray(sheet._clipboard) && !sheet._clipboard?.components?.length && !sheet._clipboard?.groups?.length)return;
        event.preventDefault();event.stopPropagation();event.stopImmediatePropagation?.();
        await pasteClipboardComponents();restoreCanvasKeyboardFocus();return;
      }
      if(mod&&event.key.toLowerCase()==="a"){event.preventDefault();event.stopPropagation();event.stopImmediatePropagation?.();setSelection(elements().map(el=>el.dataset.id));}
      else if(mod&&event.key.toLowerCase()==="d"){event.preventDefault();event.stopPropagation();event.stopImmediatePropagation?.();await sheet._duplicateComponents([...sheet._selectedIds]);restoreCanvasKeyboardFocus();}
      else if(event.key==="Escape"){event.preventDefault();event.stopPropagation();event.stopImmediatePropagation?.();setSelection([]);sheet._selectedGroupId=null;}
      else if((event.key==="Delete"||event.key==="Backspace")&&sheet._selectedIds.size){
        event.preventDefault();event.stopPropagation();event.stopImmediatePropagation?.();await sheet._deleteComponents([...sheet._selectedIds]);restoreCanvasKeyboardFocus();
      }
      else if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(event.key)&&sheet._selectedIds.size){
        event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation?.();
        const l = layoutData();
        const step = event.shiftKey ? Math.max(1, l.grid) * 5 : (l.snap ? Math.max(1, l.grid) : 10);
        const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
        const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
        queueKeyboardMove(dx, dy);
      }
    };
    root.tabIndex=0;
    listen(window,"keyup", keyboardMoveKeyUp, true);
    listen(window,"blur", keyboardMoveBlur);
    const activateInteraction = () => { sheet._nexusInteractionActive = true; };
    const deactivateInteraction = event => {
      const pickerId = "nexus-property-picker-" + String(sheet.id).replace(/[^a-zA-Z0-9_-]/g, "");
      const propertyPicker = document.getElementById(pickerId);
      const pickerInput = propertyPicker?._nexusOwnerInput;
      const insidePropertyPicker = !!propertyPicker?.contains(event.target);
      const insidePickerInput = pickerInput === event.target;
      if (propertyPicker && !insidePropertyPicker && !insidePickerInput) {
        propertyPicker.hidden = true;
        propertyPicker.dataset.categoryPath = "";
        propertyPicker._nexusOwnerInput = null;
        propertyPicker._nexusOwnerInspector = null;
      }
      const insideOwnedFloatingPanel = isOwnedSheetInteractionTarget(event.target, sheet.id);
      const insidePanel = sheet.element?.querySelector(".nexus-appearance-drawer")?.contains(event.target) === true;
      const insideCanvas = canvas.contains(event.target);
      sheet._nexusCanvasKeyboardFocus = insideCanvas;
      // ApplicationV2 panels are portaled outside the Actor sheet root. A click
      // on one of their controls must not clear the Canvas selection before its
      // click handler (for example, Agrupar seleção) reads that selection.
      if (root.contains(event.target) || insidePanel || insideOwnedFloatingPanel || insidePropertyPicker || insidePickerInput) sheet._nexusInteractionActive = true;
      else {
        sheet._nexusInteractionActive = false;
        // Cliques externos podem limpar a seleção visual, mas não o alvo do
        // Inspector. O alvo permanece estável até outro componente ser escolhido
        // ou os painéis de edição serem explicitamente encerrados.
        sheet._setSelection?.($(sheet.element ?? root), []);
      }
    };
    listen(root,"pointerdown",activateInteraction,true);
    listen(document,"pointerdown",deactivateInteraction,true);
    const tokenDeletionGuardId = Hooks.on("preDeleteToken", tokenDocument => {
      if (sheet._mode !== "edit") return;
      const panelsOpen = !!sheet.element?.querySelector('[data-tool-panel="component"].active, [data-tool-panel="behavior"].active');
      if (!panelsOpen) return;
      const controlled = globalThis.canvas?.tokens?.controlled ?? [];
      const directlyActive = controlled.some(token => token?.document?.id === tokenDocument?.id || token?.id === tokenDocument?.id);
      if (!directlyActive) return false;
    });
    listen(window,"keydown",keyHandler,true);
    const clearComponentDragPreview = () => {
      sheet._nexusCanvasDragPreview?.remove?.();
      sheet._nexusCanvasDragPreview = null;
      sheet._nexusDraggedComponentType = "";
    };
    const createComponentDragPreview = type => {
      const definition = COMPONENTS[type];
      if (!definition) return null;
      const make = (tag, className = "", value = "") => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (value !== undefined && value !== null) node.textContent = String(value);
        return node;
      };
      const preview = make("div", "nexus-component nexus-canvas-drag-preview");
      preview.dataset.type = type;
      preview.setAttribute("aria-hidden", "true");
      const content = make("div", "nexus-component-content");
      const heading = make("div", "nexus-component-heading", definition.label ?? "Componente");
      const appendBar = () => {
        const bar = make("div", "nexus-resource-bar"), fill = make("div", "nexus-resource-bar-fill");
        fill.style.width = "80%"; bar.append(fill);
        const values = make("div", "nexus-resource-bar-values");
        values.append(make("strong", "", "32"), make("span", "", "/ 40"));
        content.append(bar, values);
      };
      if (definition.kind === "resource-bar" || (definition.kind === "sheet-element" && definition.variant === "resource") || definition.kind === "asset-meter") {
        content.append(heading); appendBar();
      } else if (definition.kind === "resource-ring") {
        const ring = make("div", "nexus-resource-ring");
        ring.style.setProperty("--nexus-resource-percent", "80%");
        const values = make("div", "nexus-resource-ring-values");
        values.append(make("strong", "", "32"), make("span", "", "/"), make("strong", "", "40"));
        ring.append(values); content.append(ring);
      } else if (definition.kind === "resource") {
        content.append(heading);
        const values = make("div", "nexus-resource-values");
        values.append(make("strong", "", "32"), make("span", "", "/"), make("strong", "", "40"));
        content.append(values);
      } else if (definition.kind === "custom") {
        content.append(heading, make("div", "nexus-custom-card-value is-placeholder", "Conteúdo do card"));
      } else if (definition.kind === "token") {
        const token = make("div", "nexus-token-subcanvas");
        token.append(make("i", "fa-solid fa-user")); content.append(token, heading);
      } else if (definition.kind === "sheet-element" && definition.variant === "proficiency") {
        content.append(make("i", "fa-solid fa-star"), heading);
      } else {
        content.append(heading, make("strong", "nexus-component-preview-placeholder", "Prévia do componente"));
      }
      preview.append(content); canvas.append(preview); return preview;
    };
    const updateComponentDragPreview = (type, event) => {
      if (!COMPONENTS[type]) return;
      let preview = sheet._nexusCanvasDragPreview;
      if (!preview || preview.dataset.type !== type || !preview.isConnected) {
        preview?.remove?.(); preview = createComponentDragPreview(type);
        sheet._nexusCanvasDragPreview = preview;
      }
      if (!preview) return;
      const rect = getCanvasDropRect(point(event), layoutData(), COMPONENTS[type]);
      Object.assign(preview.style, { left: rect.x + "px", top: rect.y + "px", width: rect.w + "px", height: rect.h + "px" });
    };
    sheet._nexusKeyCleanup = () => { sheet._closeContextMenu?.(); sheet._closeContextMenu = null; listenerScope.abort(); void flushKeyboardMove(); Hooks.off("preDeleteToken", tokenDeletionGuardId); if(pointerMoveFrame)cancelAnimationFrame(pointerMoveFrame); clearInteractionCursor(); clearComponentDragPreview(); };
    root.querySelectorAll('[data-action="add-component"]').forEach(button=>{
      button.draggable = true;
      listen(button,"dragstart",event=>{
        const type = button.dataset.type;
        if (!COMPONENTS[type]) return;
        sheet._nexusDraggedComponentType = type;
        event.dataTransfer.effectAllowed = "copy";
        event.dataTransfer.setData("text/plain", type);
      });
      listen(button,"dragend",clearComponentDragPreview);
    });
    listen(canvas,"dragover",event=>{
      event.preventDefault();
      const type = sheet._nexusDraggedComponentType;
      if (!COMPONENTS[type]) return;
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
      updateComponentDragPreview(type,event);
    });
    listen(canvas,"dragleave",event=>{
      if (event.relatedTarget && canvas.contains(event.relatedTarget)) return;
      sheet._nexusCanvasDragPreview?.remove?.(); sheet._nexusCanvasDragPreview = null;
    });
    listen(canvas,"drop",async event=>{
      event.preventDefault();
      const type = sheet._nexusDraggedComponentType || event.dataTransfer?.getData?.("text/plain");
      const dropPoint = point(event);
      clearComponentDragPreview();
      if (!COMPONENTS[type]) return;
      const layouts = await sheet._readLayouts(), active = sheet._activeLayoutId(), layout = layouts[active];
      if (!layout) return;
      const rect = getCanvasDropRect(dropPoint, {
        width: layout.width, height: layout.height, snapEnabled: layout.snapEnabled, gridSize: layout.gridSize
      }, COMPONENTS[type]);
      sheet._captureHistory();
      const id = `cmp-${foundry.utils.randomID(8)}`;
      layout.components.push({ id, type, ...rect, z: 0,
        stackOrder: Math.max(-1, ...layout.components.map(component => Number(component.stackOrder) || 0)) + 1 });
      sheet._selectedIds = new Set([id]);
      await sheet._writeLayouts(layouts,active);
      sheet.render({ force: true });
    });
}
