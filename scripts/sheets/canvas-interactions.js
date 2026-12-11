import { findBestAlignmentMatch, getCanvasDropRect } from "../core/canvas-geometry.js";
import { updateCanvasConnectedCorners } from "./canvas-connected-corners.js";
import { renderCanvasGroups } from "./canvas-group-rendering.js";
import { getGroupsFullyContainedInSelection, resolveGroupContextMenuSelection, resolveStructuralSelection } from "../core/group-hierarchy.js";
import { clampGroupMoveDelta, getGroupBoundsMap, getGroupContentBounds, getGroupCompositionBounds, normalizeGroupBounds, resolveGroupBounds, resizeGroupBounds, translateGroupBounds, translateGroupGeometry, translateGroupLayoutOrigin, unionGroupBounds } from "../core/group-geometry.js";
import { createListenerScope } from "../core/listener-scope.js";
import { showUniversalContextMenu } from "../core/context-menu.js";
import { createSheetLibraryDragPayload } from "./library-sheet-drag-transfer.js";

/** True only for the pointer that owns the active Canvas gesture. */
export function isCanvasGesturePointer(gesture, event) {
  return Boolean(gesture && event && gesture.pointerId != null && event.pointerId === gesture.pointerId);
}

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
    sheet._selectedGroupIds ??= new Set();
    sheet._nexusCanvasKeyboardFocus ??= false;
    let selectionBox = root.querySelector(".nexus-marquee");
    if (!selectionBox) {
      selectionBox = document.createElement("div");
      selectionBox.className = "nexus-marquee";
      selectionBox.hidden = true;
    }
    if (selectionBox.parentElement !== canvas) canvas.append(selectionBox);
    const guides = root.querySelector(".nexus-guides");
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
        const x = Number.isFinite(group.x) ? group.x : Math.min(...members.map(rect => rect.x));
        const y = Number.isFinite(group.y) ? group.y : Math.min(...members.map(rect => rect.y));
        const right = Math.max(Number.isFinite(group.w) ? x + group.w : 0, ...members.map(rect => rect.x + rect.w));
        const bottom = Math.max(Number.isFinite(group.h) ? y + group.h : 0, ...members.map(rect => rect.y + rect.h));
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
    let structuralMembersByGroupId = new Map();
    let groupsById = new Map();
    let groupSurfacesById = new Map();
    const renderGroups = () => {
      // Um único renderer controla a estrutura visual, a hierarquia e os índices
      // usados pelos gestos. Isso evita divergência entre render inicial e resize.
      const result = renderCanvasGroups(sheet, root);
      groupsById = result.hierarchy?.groupById ?? new Map();
      membersByGroupId = result.membersByGroupId ?? new Map();
      structuralMembersByGroupId = result.structuralMembersByGroupId ?? membersByGroupId;
      groupSurfacesById = result.surfaces ?? new Map();
      return result;
    };
    const updateConnectedCorners = () => updateCanvasConnectedCorners(canvas);
    let cornerFrame = 0;
    const scheduleConnectedCorners = () => {
      if (cornerFrame) return;
      cornerFrame = requestAnimationFrame(() => { cornerFrame = 0; updateConnectedCorners(); });
    };
    listen(canvas,"nexus:selectionchange", scheduleConnectedCorners);
    const syncGroupBounds = (updateCorners = true) => {
      const geometryComponents = elements().map(element => ({ id: element.dataset.id, ...rectOf(element), hidden: element.hidden }));
      const boundsById = getGroupBoundsMap(sheet._activeGroups ?? [], geometryComponents, sheet._groupHierarchy, { visibleOnly: true });
      for (const group of (sheet._activeGroups ?? [])) {
        const bounds = boundsById.get(String(group.id));
        if (!bounds) continue;
        Object.assign(group, bounds);
        const surface = groupSurfacesById.get(String(group.id));
        if (surface) {
          Object.assign(surface.style,{left:`${bounds.x}px`,top:`${bounds.y}px`,width:`${bounds.w}px`,height:`${bounds.h}px`});
          surface.style.setProperty("--nexus-group-bg",group.backgroundColor??"var(--nexus-component-containers-background,var(--nexus-panel-card,#273443))");
          surface.style.setProperty("--nexus-group-border",group.borderColor??"var(--nexus-component-containers-border,var(--nexus-panel-border,#52647b))");
          const groupRadius = Number(group.borderRadius);
          surface.style.setProperty("--nexus-group-radius",Number.isFinite(groupRadius)?`${clamp(groupRadius,0,32)}px`:"var(--nexus-component-containers-radius,var(--nexus-radius-panel,8px))");
        }
      }
      if (updateCorners) scheduleConnectedCorners();
    };
    const clearManualBoundsForComponents = componentIds => {
      const touched = new Set([...componentIds].map(String));
      for (const group of sheet._activeGroups ?? []) {
        const descendants = sheet._groupHierarchy?.descendants.get(String(group.id)) ?? [];
        if (descendants.some(id => touched.has(String(id)))) delete group.manualBounds;
      }
    };
    const captureGroupSubtreeManualBounds = groupId => {
      const captured = new Map();
      const stack = [String(groupId)], seen = new Set();
      while (stack.length) {
        const id = stack.pop();
        if (seen.has(id)) continue;
        seen.add(id);
        const group = groupsById.get(id);
        if (group && (group.manualBounds || group.layoutOrigin)) {
          captured.set(id, {
            manualBounds: group.manualBounds ? clone(group.manualBounds) : null,
            layoutOrigin: group.layoutOrigin ? clone(group.layoutOrigin) : null
          });
        }
        stack.push(...(sheet._groupHierarchy?.children.get(id) ?? []));
      }
      return captured;
    };
    const clearAncestorManualBounds = groupId => {
      let parentId = sheet._groupHierarchy?.parentById.get(String(groupId)) ?? "";
      const seen = new Set();
      while (parentId && !seen.has(parentId)) {
        seen.add(parentId);
        const parent = groupsById.get(parentId);
        if (parent) delete parent.manualBounds;
        parentId = sheet._groupHierarchy?.parentById.get(parentId) ?? "";
      }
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
      const ids = [...(sheet._selectedIds ?? [])];
      if (!ids.length) return false;
      const components = (sheet._currentLayout?.components ?? []).filter(component => ids.includes(component.id)).map(clone);
      const groups = getGroupsFullyContainedInSelection(
        sheet._currentLayout?.groups ?? [],
        sheet._currentLayout?.components ?? [],
        ids
      ).map(clone);
      sheet._clipboard = { components, groups };
      return true;
    };
    const pasteClipboardComponents = async () => {
      const clipboard = Array.isArray(sheet._clipboard) ? { components: sheet._clipboard, groups: [] } : sheet._clipboard;
      if (!clipboard?.components?.length) return false;
      sheet._captureHistory();
      const layouts = await sheet._readLayouts();
      const active = sheet._activeLayoutId();
      const layout = layouts[active];
      if (!layout) return false;
      const offset = layout.gridSize || 20;
      const compositionBounds = getGroupCompositionBounds(clipboard.groups ?? [], clipboard.components);
      const deltaX = compositionBounds
        ? clamp(compositionBounds.x + offset, 0, Math.max(0, layout.width - compositionBounds.w)) - compositionBounds.x
        : offset;
      const deltaY = compositionBounds
        ? clamp(compositionBounds.y + offset, 0, Math.max(0, layout.height - compositionBounds.h)) - compositionBounds.y
        : offset;
      const idMap = new Map(clipboard.components.map(component => [component.id, `cmp-${foundry.utils.randomID(8)}`]));
      const firstStackOrder = Math.max(-1, ...layout.components.map(component => Number(component.stackOrder) || 0)) + 1;
      const copies = clipboard.components.map((component, index) => ({
        ...clone(component),
        id: idMap.get(component.id),
        x: clamp(component.x + deltaX, 0, layout.width - component.w),
        y: clamp(component.y + deltaY, 0, layout.height - component.h),
        z: Number(component.z) || 0,
        stackOrder: firstStackOrder + index
      }));
      layout.components.push(...copies);
      layout.groups ??= [];
      const groupIdMap = new Map((clipboard.groups ?? []).map(group => [
        String(group.id),
        `grp-${foundry.utils.randomID(8)}`
      ]));
      const groupCopies = (clipboard.groups ?? []).map(group => ({
        ...translateGroupGeometry(clone(group), deltaX, deltaY),
        id: groupIdMap.get(String(group.id)),
        parentGroupId: groupIdMap.get(String(group.parentGroupId ?? "")) ?? "",
        componentIds: (group.componentIds ?? [])
          .filter(id => idMap.has(String(id)))
          .map(id => idMap.get(String(id)))
      }));
      layout.groups.push(...groupCopies);
      await sheet._writeLayouts(layouts, active);
      sheet._selectedIds = new Set(copies.map(component => component.id));
      sheet._selectedGroupId = groupCopies[0]?.id ?? null;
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
        // Context-clicking an already selected component must preserve the
        // complete selection (including an explicitly selected group). Only a
        // new context target replaces the previous selection.
        if (!sheet._selectedIds.has(component.dataset.id)) {
          sheet._selectedGroupId = null;
          sheet._selectedGroupIds = new Set();
          setSelection([component.dataset.id]);
        }
      } else if (groupSurface) {
        const selection = resolveGroupContextMenuSelection({
          groupId,
          selectedComponentIds: [...(sheet._selectedIds ?? [])],
          selectedGroupIds: [...(sheet._selectedGroupIds ?? [])],
          selectedGroupId: sheet._selectedGroupId,
          hierarchy: sheet._groupHierarchy
        });
        sheet._setGroupSelection?.(selection.groupIds);
        setSelection(selection.componentIds);
      }
      const ids = [...(sheet._selectedIds ?? [])];
      const selectedGroupIdsAtMenuOpen = [...(sheet._selectedGroupIds ?? [])];
      const selectedGroupIdAtMenuOpen = sheet._selectedGroupId ?? null;
      const count = ids.length;
      const structuralSelection = resolveStructuralSelection(
        sheet._activeGroups ?? [],
        sheet._currentLayout?.components ?? [],
        ids,
        selectedGroupIdsAtMenuOpen
      );
      const groupableCount = structuralSelection.ids.length;
      // A component's owner group is not implicitly selected by right-clicking
      // that component. Only a group-surface context target or an explicit
      // group selection may route group actions to that group.
      const selectedGroupId = groupSurface ? groupId : (sheet._selectedGroupId || "");
      const selectedGroupIdsForUngroup = [...(sheet._selectedGroupIds ?? [])].map(String);
      const hierarchyForUngroup = sheet._groupHierarchy;
      const hasExplicitGroupToUngroup = selectedGroupIdsForUngroup.some(id =>
        (hierarchyForUngroup?.descendants?.get(id) ?? []).length > 0
      ) || Boolean(selectedGroupId && (hierarchyForUngroup?.descendants?.get(String(selectedGroupId)) ?? []).length);
      const hasCompleteGroupToUngroup = (sheet._activeGroups ?? []).some(group => {
        const members = hierarchyForUngroup?.descendants?.get(String(group.id)) ?? [];
        return members.length >= 2 && members.every(id => sheet._selectedIds.has(String(id)));
      });
      const canUngroup = hasExplicitGroupToUngroup || hasCompleteGroupToUngroup;
      const ungroupSelectionAtMenuOpen = {
        componentIds: [...(sheet._selectedIds ?? [])].map(String),
        groupIds: selectedGroupIdsForUngroup,
        groupId: selectedGroupId || null
      };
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
        { label: "Agrupar seleção", disabled: groupableCount < 2, action: () => sheet._groupSelection($(root), { componentIds: ids, groupIds: selectedGroupIdsAtMenuOpen, groupId: selectedGroupIdAtMenuOpen }) },
        { label: "Criar vínculo", disabled: count < 2, action: () => sheet._createComponentLink(ids) },
        { label: "Desagrupar", disabled: !canUngroup, action: () => sheet._ungroupSelection($(root), ungroupSelectionAtMenuOpen) },
        { separator: true },
        { label: "Duplicar", disabled: count === 0, action: () => sheet._duplicateComponents(ids) },
        { label: "Trazer para frente", disabled: count === 0, action: () => sheet._changeLayer("front") },
        { label: "Enviar para trás", disabled: count === 0, action: () => sheet._changeLayer("back") },
        { label: "Excluir", danger: true, disabled: count === 0, action: () => sheet._deleteComponents(ids) }
      ], {
        ariaLabel: "Ações do Canvas",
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
        const selectedGroupIds = sheet._selectedGroupIds ?? new Set();
        surface.classList.toggle("is-selected", surface.dataset.groupId === sheet._selectedGroupId || selectedGroupIds.has(surface.dataset.groupId));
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
        sheet._setGroupSelection?.([String(group.id)]);
        setSelection((structuralMembersByGroupId.get(String(group.id)) ?? []).map(element => element.dataset.id));
      }
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation?.();
      openComponentInspector();
    }, true);
    const saveAfterGesture = async touched => { await sheet._saveCanvas(html, touched); };
    const markGestureActive = () => {
      sheet._nexusInteractionActive = true;
      canvas.dataset.nexusGestureActive = "true";
    };
    const captureGroupGeometryState = () => new Map((sheet._activeGroups ?? []).map(group => {
      const state = {};
      for (const key of ["manualBounds","layoutOrigin","x","y","w","h"]) {
        if (Object.hasOwn(group, key)) state[key] = clone(group[key]);
      }
      return [String(group.id), state];
    }));
    const restoreGroupGeometryState = snapshot => {
      for (const [id, state] of snapshot ?? []) {
        const group = groupsById.get(String(id));
        if (!group) continue;
        for (const key of ["manualBounds","layoutOrigin","x","y","w","h"]) {
          if (Object.hasOwn(state, key)) group[key] = clone(state[key]);
          else delete group[key];
        }
      }
    };
    const captureGestureHistoryCheckpoint = () => ({
      undoDepth: sheet._undoStack?.length ?? 0,
      redoStack: sheet._redoStack
    });
    const restoreGestureHistoryCheckpoint = checkpoint => {
      if (!checkpoint) return;
      if (sheet._undoStack) sheet._undoStack.length = checkpoint.undoDepth;
      sheet._redoStack = checkpoint.redoStack ?? [];
    };
    const beginGroupMove = (group, p, event) => {
      if (!group) return false;
      let ancestorId = sheet._groupHierarchy?.parentById?.get(String(group.id)) ?? "";
      const visited = new Set();
      while (ancestorId && !visited.has(ancestorId)) { visited.add(ancestorId); if (groupsById.get(ancestorId)?.locked) return false; ancestorId = sheet._groupHierarchy?.parentById?.get(ancestorId) ?? ""; }
      const groupMembers = structuralMembersByGroupId.get(String(group.id)) ?? [];
      const descendants = sheet._groupHierarchy?.descendants?.get(String(group.id)) ?? [];
      const hasLockedDescendant = descendants.some(id => {
        const ownerId = sheet._groupHierarchy?.componentOwner?.get(String(id));
        const ownerLocked = ownerId && sheet._groupHierarchy?.effectiveLockedById?.get(String(ownerId)) === true;
        const element = groupMembers.find(item => String(item.dataset.id) === String(id));
        return ownerLocked || element?.classList.contains("is-locked") || element?.classList.contains("is-group-locked");
      });
      if (sheet._groupHierarchy?.effectiveLockedById?.get(String(group.id)) === true || group.locked || hasLockedDescendant) return false;
      sheet._setGroupSelection?.([String(group.id)]);
      setSelection(groupMembers.map(element => element.dataset.id));
      const starts = groupMembers.map(el => ({ el, ...rectOf(el) }));
      if (!starts.length) return false;
      const geometryComponents = elements().map(element => ({
        id: element.dataset.id,
        ...rectOf(element),
        hidden: element.hidden
      }));
      const bounds = getGroupBoundsMap(
        sheet._activeGroups ?? [],
        geometryComponents,
        sheet._groupHierarchy
      ).get(String(group.id));
      if (!bounds) return false;
      const manualBoundsStarts = captureGroupSubtreeManualBounds(group.id);
      const parentGroupIds = [];
      let parentId = sheet._groupHierarchy?.parentById.get(String(group.id)) ?? "";
      const visitedParents = new Set();
      while (parentId && !visitedParents.has(parentId)) {
        visitedParents.add(parentId);
        parentGroupIds.push(parentId);
        parentId = sheet._groupHierarchy?.parentById.get(parentId) ?? "";
      }
      gesture = {
        type: "group-move", pointerId: event.pointerId, start: p, starts, group, groupStart: bounds,
        manualBoundsStarts, parentGroupIds,
        groupGeometryStart: captureGroupGeometryState(),
        historyCheckpoint: captureGestureHistoryCheckpoint()
      };
      markGestureActive();
      canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      return true;
    };
    const findGroupSurfaceAtEdge = (component, event) => {
      let groupId = String(component?.dataset.groupId ?? "");
      const visited = new Set();
      while (groupId && !visited.has(groupId)) {
        visited.add(groupId);
        const candidate = groupSurfacesById.get(groupId);
        if (candidate && edgeAt(candidate,event)) return candidate;
        groupId = sheet._groupHierarchy?.parentById?.get(groupId) ?? "";
      }
      return null;
    };
    const beginGroupResize = (group, direction, p, event) => {
      if (!group || group.locked) return false;
      let ancestorId = sheet._groupHierarchy?.parentById?.get(String(group.id)) ?? "";
      const visited = new Set();
      while (ancestorId && !visited.has(ancestorId)) {
        visited.add(ancestorId);
        if (groupsById.get(ancestorId)?.locked) return false;
        ancestorId = sheet._groupHierarchy?.parentById?.get(ancestorId) ?? "";
      }
      const groupMembers = (membersByGroupId.get(String(group.id)) ?? []).filter(element => !element.hidden && !element.classList.contains("is-group-hidden"));
      if (!groupMembers.length || sheet._groupHierarchy?.effectiveLockedById?.get(String(group.id)) === true) return false;
      const starts = groupMembers.map(element => ({ el:element, ...rectOf(element) }));
      const geometryComponents = elements().map(element => ({
        id: element.dataset.id,
        ...rectOf(element),
        hidden: element.hidden
      }));
      const contentBounds = getGroupContentBounds(
        group.id,
        sheet._activeGroups ?? [],
        geometryComponents,
        sheet._groupHierarchy,
        { visibleOnly: true }
      );
      const groupStart = resolveGroupBounds(group, contentBounds);
      if (!groupStart || !contentBounds) return false;
      sheet._setGroupSelection?.([String(group.id)]);
      setSelection((structuralMembersByGroupId.get(String(group.id)) ?? groupMembers).map(element => element.dataset.id));
      gesture = {
        type:"group-resize", pointerId:event.pointerId, start:p, starts, group, groupStart, direction, contentBounds,
        historyCaptured:false, moved:false,
        groupGeometryStart: captureGroupGeometryState(),
        historyCheckpoint: captureGestureHistoryCheckpoint()
      };
      markGestureActive();
      canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      return true;
    };
    canvas.tabIndex = 0;
    listen(canvas,"focus", () => { sheet._nexusCanvasKeyboardFocus = true; });
    listen(canvas,"pointerdown",event=>{
      if(sheet._mode!=="edit")return;
      if(event.button !== 0 || event.isPrimary === false)return;
      if(event.target.closest?.("button,input,textarea,select,[contenteditable='true']"))return;
      // O foco só vai para o Canvas quando o próprio Canvas recebe interação.
      // Cliques em inspetores e menus não passam por este listener.
      canvas.focus({ preventScroll: true });
      sheet._nexusCanvasKeyboardFocus = true;
      const p = point(event);
      const target = event.target instanceof Element ? event.target : event.target?.parentElement;
      const directComponent = target?.closest(".nexus-component") ?? null;
      // Alguns overlays/superfícies podem receber o evento antes do card.
      // Resolve o card real pela posição do ponteiro e pela pilha visual.
      const component = directComponent ?? elements().map((el, index) => ({ el, index, rect: el.getBoundingClientRect(), z: Number.parseInt(getComputedStyle(el).zIndex, 10) || 0 }))
        .filter(item => !item.el.hidden && !item.el.classList.contains("is-group-hidden") && event.clientX >= item.rect.left && event.clientX <= item.rect.right && event.clientY >= item.rect.top && event.clientY <= item.rect.bottom)
        .sort((a, b) => a.z - b.z || a.index - b.index).at(-1)?.el ?? null;
      const surface = target?.closest(".nexus-group-surface") ?? null;
      const mod=event.ctrlKey||event.metaKey||event.shiftKey;
      const groupSelectionBefore = {
        id: sheet._selectedGroupId ?? null,
        ids: new Set(sheet._selectedGroupIds ?? [])
      };
      const componentSelectionBefore = new Set(sheet._selectedIds ?? []);
      // O quadro do grupo usa as mesmas bordas e cantos dos cards. Como os
      // componentes ficam acima da superfície, consultamos a geometria do grupo
      // mesmo quando o evento de ponteiro chega pelo próprio componente.
      const resizeSurface = surface ?? findGroupSurfaceAtEdge(component,event);
      const resizeGroup = resizeSurface ? groupsById.get(String(resizeSurface.dataset.groupId)) : null;
      const groupEdge = resizeSurface ? edgeAt(resizeSurface,event) : null;
      if (resizeGroup && groupEdge) {
        sheet._selectedGroupId = resizeGroup.id;
        sheet._setGroupSelection?.([String(resizeGroup.id)]);
        setSelection((structuralMembersByGroupId.get(String(resizeGroup.id)) ?? []).map(element => element.dataset.id));
        if (!beginGroupResize(resizeGroup, groupEdge, p, event)) event.preventDefault();
        return;
      }
      if(surface && !component){
        const group = groupsById.get(surface.dataset.groupId);
        const groupHandle = target?.closest(".nexus-group-heading");
        if (group && (event.altKey || groupHandle)) {
          if (!beginGroupMove(group, p, event)) event.preventDefault();
          return;
        }
        if (group && mod) {
          const groupMembers = structuralMembersByGroupId.get(String(group.id)) ?? [];
          const nextGroupIds = new Set(sheet._selectedGroupIds ?? (sheet._selectedGroupId ? [String(sheet._selectedGroupId)] : []));
          const groupId = String(group.id);
          const alreadySelected = nextGroupIds.has(groupId);
          if (alreadySelected) nextGroupIds.delete(groupId);
          else nextGroupIds.add(groupId);
          const stillSelectedMembers = new Set([...nextGroupIds].flatMap(id =>
            (structuralMembersByGroupId.get(String(id)) ?? []).map(element => element.dataset.id)
          ));
          const next = new Set(sheet._selectedIds ?? []);
          if (alreadySelected) {
            for (const element of groupMembers) if (!stillSelectedMembers.has(element.dataset.id)) next.delete(element.dataset.id);
          } else {
            for (const element of groupMembers) next.add(element.dataset.id);
          }
          sheet._setGroupSelection?.([...nextGroupIds]);
          setSelection([...next]);
          event.preventDefault();
          return;
        }
        if (group) {
          // O fundo do grupo funciona como área de seleção; clique simples
          // continua selecionando o grupo. Alt+arraste move sua composição.
          sheet._selectedGroupId = null;
          sheet._selectedGroupIds = new Set();
          gesture = {
            type: "marquee", pointerId: event.pointerId, start: p, additive: false,
            original: componentSelectionBefore,
            originalGroupId: groupSelectionBefore.id,
            originalGroupIds: groupSelectionBefore.ids,
            clickGroup: group
          };
          markGestureActive();
          selectionBox.hidden = true;
          Object.assign(selectionBox.style, { left: `${p.x}px`, top: `${p.y}px`, width: "0px", height: "0px" });
          canvas.setPointerCapture(event.pointerId);
          event.preventDefault();
          return;
        }
      }
      if(component?.classList.contains("is-locked") || component?.classList.contains("is-group-locked")) return;
      if (!component) {
        // Defer selection changes until the pointer actually moves: a simple
        // click on empty Canvas preserves the current selection.
        gesture = {
          type: "marquee", pointerId: event.pointerId, start: p, additive: mod,
          original: componentSelectionBefore,
          originalGroupId: groupSelectionBefore.id,
          originalGroupIds: groupSelectionBefore.ids
        };
        markGestureActive();
        selectionBox.hidden = true;
        Object.assign(selectionBox.style, { left: `${p.x}px`, top: `${p.y}px`, width: "0px", height: "0px" });
        canvas.setPointerCapture(event.pointerId);
        event.preventDefault();
        return;
      }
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
        sheet._selectedGroupId = null;
        sheet._selectedGroupIds = new Set();
        sheet._componentEditorTargetId = id;
        setSelection([id]);
        event.preventDefault(); event.stopPropagation();
        openComponentInspector();
        return;
      }
      lastComponentPointerDown = mod ? { id: null, at: 0 } : { id, at: now };
      if(mod){
        // Preserve explicitly selected group identities while adding/removing
        // standalone components. _groupSelection needs these IDs to reparent
        // whole group containers instead of flattening their descendants.
        const next = new Set(sheet._selectedIds);
        next.has(id) ? next.delete(id) : next.add(id);
        const hierarchy = sheet._groupHierarchy;
        const retainedGroupIds = [...(sheet._selectedGroupIds ?? [])].filter(groupId => {
          const descendants = hierarchy?.descendants?.get(String(groupId)) ?? [];
          return descendants.length > 0 && descendants.every(componentId => next.has(String(componentId)));
        });
        sheet._setGroupSelection?.(retainedGroupIds);
        setSelection([...next]);
        // A modifier click is a complete selection gesture. Prevent the same
        // pointer event from reaching unrelated sheet handlers and clearing or
        // replacing the multi-selection before the context-menu action.
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      else {
        sheet._selectedGroupId = null;
        sheet._selectedGroupIds = new Set();
        const groupId = component.dataset.groupId;
        const group = groupId ? (sheet._activeGroups ?? []).find(g => g.id === groupId) : null;
        setSelection(sheet._selectedIds.has(id) ? [...sheet._selectedIds] : [id]);
      }
      const selected=elements().filter(el=>sheet._selectedIds.has(el.dataset.id));
      const starts=selected.map(el=>({el,...rectOf(el)}));
      gesture={
        type:edge?"resize":"move",pointerId:event.pointerId,direction:edge,start:p,starts,
        original:new Set(sheet._selectedIds),target:component,historyCaptured:false,moved:false,
        groupGeometryStart:captureGroupGeometryState(),
        historyCheckpoint:captureGestureHistoryCheckpoint()
      };
      markGestureActive();
      canvas.setPointerCapture(event.pointerId);event.preventDefault();
    });
    let lastCursorTarget = null;
    const processPointerMove = event => {
      if (gesture && !isCanvasGesturePointer(gesture, event)) return;
      if(!gesture){
        if(sheet._mode==="edit"){
          const target=event.target instanceof Element ? event.target.closest(".nexus-component,.nexus-group-surface") : null;
          if(lastCursorTarget && lastCursorTarget !== target) lastCursorTarget.style.removeProperty("cursor");
          lastCursorTarget = target;
          if(target){
            const componentTarget = target.classList.contains("nexus-component") ? target : null;
            const groupSurface = componentTarget
              ? findGroupSurfaceAtEdge(componentTarget,event)
              : (target.classList.contains("nexus-group-surface") ? target : null);
            const groupEdge = groupSurface ? edgeAt(groupSurface,event) : null;
            const componentEdge = componentTarget ? edgeAt(componentTarget,event) : null;
            const edge = groupEdge || componentEdge;
            target.style.cursor = edge
              ? ({n:"ns-resize",s:"ns-resize",e:"ew-resize",w:"ew-resize",ne:"nesw-resize",sw:"nesw-resize",nw:"nwse-resize",se:"nwse-resize"}[edge])
              : "grab";
          }
        }
        return;
      }
      const p=point(event),l=layoutData(),dx=p.x-gesture.start.x,dy=p.y-gesture.start.y;
      if(gesture.type==="marquee"){
        if(Math.abs(dx)+Math.abs(dy)<4)return;
        gesture.moved=true;
        // A click on empty Canvas preserves selection; only an actual marquee
        // drag converts the interaction into component-only selection.
        const selectionModeChanged = !gesture.selectionModeChanged;
        if (selectionModeChanged) {
          sheet._selectedGroupId = null;
          sheet._selectedGroupIds = new Set();
          gesture.selectionModeChanged = true;
        }
        selectionBox.hidden=false;
        const x=Math.min(p.x,gesture.start.x),y=Math.min(p.y,gesture.start.y),w=Math.abs(dx),h=Math.abs(dy);
        Object.assign(selectionBox.style,{left:`${x}px`,top:`${y}px`,width:`${w}px`,height:`${h}px`});
        const hits=elements().filter(el=>!el.hidden&&!el.classList.contains("is-group-hidden")&&(()=>{const r=rectOf(el);return r.x<x+w&&r.x+r.w>x&&r.y<y+h&&r.y+r.h>y;})()).map(el=>el.dataset.id);
        const next = [...new Set([...(gesture.additive?gesture.original:[]),...hits])];
        const current = sheet._selectedIds ?? new Set();
        if (selectionModeChanged || next.length !== current.size || next.some(id => !current.has(id))) setSelection(next);
        return;
      }
      if (Math.abs(dx) + Math.abs(dy) < 0.25) return;
      gesture.moved = true;
      if (!gesture.historyCaptured) { sheet._captureHistory(); gesture.historyCaptured = true; }
      const excluded=new Set(gesture.starts.map(s=>s.el.dataset.id)), targets=otherRects(excluded); clearGuides();
      if(gesture.type==="move"||gesture.type==="group-move"){
        const minX=Math.min(...gesture.starts.map(s=>s.x)),minY=Math.min(...gesture.starts.map(s=>s.y)),maxR=Math.max(...gesture.starts.map(s=>s.x+s.w)),maxB=Math.max(...gesture.starts.map(s=>s.y+s.h));
        let mx=l.snap?Math.round((minX+dx)/l.grid)*l.grid-minX:dx,my=l.snap?Math.round((minY+dy)/l.grid)*l.grid-minY:dy;
        if(l.smart){const sourceRects=gesture.starts.map(s=>({x:s.x,y:s.y,w:s.w,h:s.h}));if(gesture.type==="group-move"&&gesture.groupStart)sourceRects.push({...gesture.groupStart});const aligned=alignMove(sourceRects.map(r=>({x:r.x,y:r.y,w:r.w,h:r.h})),mx,my,targets);mx=aligned.dx;my=aligned.dy;}
        if (gesture.type === "group-move" && gesture.groupStart) {
          const bounded = clampGroupMoveDelta(mx, my, gesture.groupStart, { width:l.width, height:l.height });
          mx = bounded.x;
          my = bounded.y;
        } else {
          mx=clamp(mx,-minX,l.width-maxR);
          my=clamp(my,-minY,l.height-maxB);
        }
        for(const s of gesture.starts){s.el.style.left=`${s.x+mx}px`;s.el.style.top=`${s.y+my}px`;}
        if(gesture.type==="group-move"&&gesture.group){
          for (const [id, originalGeometry] of gesture.manualBoundsStarts ?? []) {
            const targetGroup = groupsById.get(id);
            if (!targetGroup) continue;
            if (originalGeometry.manualBounds) targetGroup.manualBounds = translateGroupBounds(originalGeometry.manualBounds, mx, my);
            else delete targetGroup.manualBounds;
            if (originalGeometry.layoutOrigin) targetGroup.layoutOrigin = translateGroupLayoutOrigin(originalGeometry.layoutOrigin, mx, my);
            else delete targetGroup.layoutOrigin;
          }
          if (!gesture.parentBoundsInvalidated) {
            for (const id of gesture.parentGroupIds ?? []) {
              const parent = groupsById.get(id);
              if (parent) delete parent.manualBounds;
            }
            gesture.parentBoundsInvalidated = true;
          }
          gesture.group.x=gesture.groupStart.x+mx;
          gesture.group.y=gesture.groupStart.y+my;
        } else if (!gesture.groupBoundsInvalidated) {
          clearManualBoundsForComponents(gesture.starts.map(item => item.el.dataset.id));
          gesture.groupBoundsInvalidated = true;
        }
        const distance = Math.round(Math.hypot(mx, my));
        sizeReadout.textContent = `${distance} px`;
        sizeReadout.hidden = false;
        sizeReadout.style.left = `${clamp(minX + mx + 8, 4, l.width - 100)}px`;
        sizeReadout.style.top = `${clamp(minY + my - 30, 4, l.height - 32)}px`;
      }else if(gesture.type==="group-resize"){
        // Keep the resized group's own manual frame, but let every ancestor
        // recompute around the changed child frame instead of retaining stale bounds.
        if (!gesture.ancestorBoundsInvalidated) {
          clearAncestorManualBounds(gesture.group.id);
          gesture.ancestorBoundsInvalidated = true;
        }
        const group=gesture.group,d=gesture.direction;
        let box=resizeGroupBounds(gesture.groupStart,d,dx,dy,{width:l.width,height:l.height},{grid:l.snap?l.grid:0,minWidth:100,minHeight:70});
        if(!box)return;
        if(l.smart)box=alignResize(box,targets,d);
        box=normalizeGroupBounds(unionGroupBounds(box,gesture.contentBounds),{width:l.width,height:l.height});
        if(!box)return;
        group.manualBounds={...box};
        Object.assign(group,box);
        const surface=groupSurfacesById.get(String(group.id));
        if(surface)Object.assign(surface.style,{left:`${box.x}px`,top:`${box.y}px`,width:`${box.w}px`,height:`${box.h}px`});
        sizeReadout.textContent = `Tamanho: ${Math.round(box.w)} × ${Math.round(box.h)} px`;
        sizeReadout.hidden = false;
        sizeReadout.style.left = `${clamp(box.x + box.w - 180, 4, l.width - 184)}px`;
        sizeReadout.style.top = `${Math.max(4, box.y - 34)}px`;
      }else{
        if (gesture.type === "resize" && !gesture.groupBoundsInvalidated) {
          clearManualBoundsForComponents(gesture.starts.map(item => item.el.dataset.id));
          gesture.groupBoundsInvalidated = true;
        }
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
      // Movimentos comuns invalidam o quadro manual; o grupo volta a acompanhar
      // o conteúdo. O redimensionamento explícito mantém seu quadro próprio.
      syncGroupBounds();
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
    const finish=async(event)=>{
      if (gesture && !isCanvasGesturePointer(gesture, event)) return;
      // Apply the last queued pointer position before ending the gesture.
      if(pointerMoveFrame){
        cancelAnimationFrame(pointerMoveFrame);
        pointerMoveFrame=0;
        const latest=latestPointerMove;
        latestPointerMove=null;
        if(latest)processPointerMove(latest);
      }
      // pointerup is the authoritative final coordinate; the last pointermove may
      // have been coalesced or queued in a frame that has not run yet.
      if (event?.type === "pointerup" && gesture) processPointerMove(event);
      if(event?.pointerId != null && canvas.hasPointerCapture?.(event.pointerId)) { try { canvas.releasePointerCapture(event.pointerId); } catch(_error) {} }
      clearInteractionCursor();
      if(!gesture){sheet._nexusInteractionActive=false;delete canvas.dataset.nexusGestureActive;return;}
      if(gesture.type==="marquee") {
        selectionBox.hidden = true;
        if (!gesture.moved && gesture.clickGroup) {
          const group = groupsById.get(String(gesture.clickGroup.id));
          if (group) {
            sheet._setGroupSelection?.([String(group.id)]);
            setSelection((structuralMembersByGroupId.get(String(group.id)) ?? []).map(element => element.dataset.id));
          }
        }
      }
      sheet._suppressComponentClickUntil = gesture.moved ? performance.now() + 260 : 0;
      const shouldSave = gesture.moved && gesture.type !== "marquee";
      const touchedIds = shouldSave && gesture.type !== "group-resize"
        ? gesture.starts.map(item => item.el.dataset.id)
        : [];
      gesture=null;
      sheet._nexusInteractionActive=false;
      delete canvas.dataset.nexusGestureActive;
      sizeReadout.hidden=true;
      clearGuides();
      renderGroups();
      scheduleConnectedCorners();
      if(shouldSave){await saveAfterGesture(touchedIds);sheet._refreshBoundComponents?.();}
    };
    const cancelGesture = event => {
      if (gesture && !isCanvasGesturePointer(gesture, event)) return;
      // A cancelled pointer sequence is not a completed edit. Drop queued frames
      // instead of applying them, restore the pre-gesture geometry and history.
      if(pointerMoveFrame){cancelAnimationFrame(pointerMoveFrame);pointerMoveFrame=0;}
      latestPointerMove=null;
      const cancelled = gesture;
      if(event?.pointerId != null && canvas.hasPointerCapture?.(event.pointerId)) {
        try { canvas.releasePointerCapture(event.pointerId); } catch(_error) {}
      }
      clearInteractionCursor();
      if(cancelled){
        for(const item of cancelled.starts ?? []){
          if(!item.el?.style) continue;
          Object.assign(item.el.style,{
            left:`${item.x}px`,top:`${item.y}px`,
            width:`${item.w}px`,height:`${item.h}px`
          });
        }
        restoreGroupGeometryState(cancelled.groupGeometryStart);
        restoreGestureHistoryCheckpoint(cancelled.historyCheckpoint);
        if(cancelled.type==="marquee"){
          selectionBox.hidden=true;
          sheet._selectedGroupId=cancelled.originalGroupId ?? null;
          sheet._selectedGroupIds=new Set(cancelled.originalGroupIds ?? []);
          setSelection([...cancelled.original]);
        }
      }
      gesture=null;
      sheet._suppressComponentClickUntil=0;
      sheet._nexusInteractionActive=false;
      delete canvas.dataset.nexusGestureActive;
      sizeReadout.hidden=true;
      clearGuides();
      renderGroups();
      scheduleConnectedCorners();
    };
    listen(canvas,"pointerup",finish);
    listen(canvas,"pointercancel",cancelGesture);
    // Losing capture unexpectedly must roll back the active gesture instead of
    // leaving the marquee/drag state stuck or persisting a partial operation.
    listen(canvas,"lostpointercapture",cancelGesture);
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
      if (keyboardMoveHistoryCaptured) return;
      sheet._captureHistory();
      canvas.dataset.nexusGestureActive = "true";
      keyboardMoveHistoryCaptured = true;
      keyboardMoveTouched = new Set();
      keyboardMoveAllElements = elements();
      const selectedGroupIds = [...(sheet._selectedGroupIds ?? [])].map(String);
      const selectedGroupsLocked = selectedGroupIds.some(groupId => {
        if (sheet._groupHierarchy?.effectiveLockedById?.get(groupId) === true) return true;
        const descendants = sheet._groupHierarchy?.descendants?.get(groupId) ?? [];
        return descendants.some(id => {
          const ownerId = sheet._groupHierarchy?.componentOwner?.get(String(id));
          return sheet._groupHierarchy?.effectiveLockedById?.get(String(ownerId)) === true;
        });
      });
      if (selectedGroupsLocked) return;
      keyboardMoveElements = keyboardMoveAllElements.filter(el =>
        sheet._selectedIds?.has(el.dataset.id)
        && !el.classList.contains("is-locked")
        && !el.classList.contains("is-group-locked")
      );
      keyboardMoveStarts = keyboardMoveElements.map(el => ({ el, ...rectOf(el) }));
      keyboardMoveLayout = layoutData();
      keyboardMoveDeltaX = 0;
      keyboardMoveDeltaY = 0;
    };
    const applyKeyboardMoveFrame = () => {
      keyboardMoveFrame = 0;
      if (!keyboardMoveElements.length || !keyboardMovePending) return;
      keyboardMovePending = false;
      const movingGroups = (sheet._activeGroups ?? []).filter(group => {
        const descendants = sheet._groupHierarchy?.descendants.get(String(group.id)) ?? [];
        return descendants.length > 0 && descendants.every(id => keyboardMoveElements.some(element => String(element.dataset.id) === String(id)));
      });
      const geometryComponents = keyboardMoveAllElements.map(element => ({
        id: element.dataset.id,
        ...rectOf(element),
        hidden: element.hidden
      }));
      const groupBounds = getGroupBoundsMap(
        sheet._activeGroups ?? [],
        geometryComponents,
        sheet._groupHierarchy
      );
      const movingBounds = unionGroupBounds(
        keyboardMoveStarts.map(item => ({ x:item.x, y:item.y, w:item.w, h:item.h })),
        movingGroups.map(group => groupBounds.get(String(group.id))).filter(Boolean)
      );
      const bounded = clampGroupMoveDelta(
        keyboardMoveDeltaX,
        keyboardMoveDeltaY,
        movingBounds,
        { width:keyboardMoveLayout.width, height:keyboardMoveLayout.height }
      );
      const dx = bounded.x;
      const dy = bounded.y;
      for (const item of keyboardMoveStarts) {
        item.el.style.left = `${item.x + dx}px`;
        item.el.style.top = `${item.y + dy}px`;
        keyboardMoveTouched.add(item.el.dataset.id);
      }
      for (const group of sheet._activeGroups ?? []) {
        const descendants = sheet._groupHierarchy?.descendants.get(String(group.id)) ?? [];
        if (!descendants.some(id => keyboardMoveTouched.has(String(id)))) continue;
        if (descendants.length && descendants.every(id => keyboardMoveTouched.has(String(id)))) {
          Object.assign(group, translateGroupGeometry(group, dx, dy));
        } else delete group.manualBounds;
      }
      syncGroupBounds();
    };
    const queueKeyboardMove = (dx, dy) => {
      beginKeyboardMove();
      keyboardMoveDeltaX += dx;
      keyboardMoveDeltaY += dy;
      keyboardMovePending = true;
      if (!keyboardMoveFrame) keyboardMoveFrame = requestAnimationFrame(applyKeyboardMoveFrame);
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
        if(!sheet._clipboard?.components?.length && !Array.isArray(sheet._clipboard))return;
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
      const insidePanel = sheet.element?.querySelector(".nexus-appearance-drawer")?.contains(event.target) === true;
      const insideCanvas = canvas.contains(event.target);
      sheet._nexusCanvasKeyboardFocus = insideCanvas;
      if (root.contains(event.target) || insidePanel || insidePropertyPicker || insidePickerInput) sheet._nexusInteractionActive = true;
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
