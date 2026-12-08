import { findBestAlignmentMatch, getCanvasDropRect, clampCanvasResizeRect } from "../core/canvas-geometry.js";
import { updateCanvasConnectedCorners } from "./canvas-connected-corners.js";
import { renderCanvasGroups } from "./canvas-group-rendering.js";
import { createListenerScope } from "../core/listener-scope.js";
import { hasOpenSheetEditorPanel, isTargetInsideSheetFloatingUI } from "./sheet-panel-context.js";
import { showUniversalContextMenu } from "../core/context-menu.js";
import { createGroupSelectionSnapshot, remapGroupSelectionSnapshot } from "../core/group-operations.js";
import { isGroupEffectivelyLocked } from "../core/group-hierarchy.js";
import { createSheetLibraryDragPayload } from "./library-sheet-drag-transfer.js";
import { normalizeNexusComponentDimension } from "../core/component-types.js";
import { resolveGroupFrameRect, resolveGroupFrameMap, setManualGroupFrame } from "../core/group-frame-geometry.js";
import { getCanvasInteractionOwnerId, isCanvasInteractionOwnedTarget } from "../core/canvas-interaction-boundary.js";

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
    const interactionOwnerId = getCanvasInteractionOwnerId(sheet, root);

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
    const rectOf = el => ({ x: parseFloat(el.style.left)||0, y: parseFloat(el.style.top)||0, w: Math.max(parseFloat(el.style.width)||0, el.offsetWidth||0), h: Math.max(parseFloat(el.style.height)||0, el.offsetHeight||0) });
    const boundsOf = rects => rects.reduce((result, rect) => ({
      left: Math.min(result.left, rect.x), top: Math.min(result.top, rect.y),
      right: Math.max(result.right, rect.x + rect.w), bottom: Math.max(result.bottom, rect.y + rect.h)
    }), { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
    const clampBox = (box, layout) => clampCanvasResizeRect(box, layout, 20, 20);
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
        const allMembers = membersByGroupId.get(String(group.id)) ?? [];
        // A group containing any moving component is not a valid alignment target:
        // its old bounds include the moving object and create self-snapping.
        if (!allMembers.length || allMembers.some(element => excluded.has(element.dataset.id))) continue;
        const members = allMembers.filter(element => !element.hidden)
          .map(element => rectsById.get(element.dataset.id)).filter(Boolean);
        if (!members.length) continue;
        const frame = groupFrameRects.get(String(group.id)) ?? resolveGroupFrameRect(group, members);
        if (frame) out.push(frame);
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
    let groupResizeHandlesById = new Map();
    let groupFrameRects = new Map();
    const renderGroups = () => {
      const result = renderCanvasGroups(sheet, root, { clampValue: clamp });
      if (!result.hierarchy) return;
      groupsById = result.hierarchy.groupById;
      membersByGroupId = result.membersByGroupId;
      groupSurfacesById = result.surfaces;
      groupResizeHandlesById = result.resizeHandlesById;
      groupFrameRects = result.frameRects ?? new Map();
    };
    const isComponentEffectivelyLocked = element => {
      if (!element) return false;
      if (element.classList.contains("is-locked")) return true;
      const ownerId = sheet._groupHierarchy?.componentOwner?.get(String(element.dataset.id));
      return ownerId ? isGroupEffectivelyLocked(ownerId, sheet._groupHierarchy) : false;
    };
    const hasLockedDescendantGroup = groupId => {
      const hierarchy = sheet._groupHierarchy;
      const stack = [...(hierarchy?.children?.get(String(groupId)) ?? [])];
      const visited = new Set();
      while (stack.length) {
        const id = String(stack.pop());
        if (!id || visited.has(id)) continue;
        visited.add(id);
        if (groupsById.get(id)?.locked) return true;
        for (const childId of hierarchy?.children?.get(id) ?? []) stack.push(childId);
      }
      return false;
    };
    const captureGroupState = group => Object.fromEntries(["x", "y", "w", "h", "boundsMode", "layoutOrigin"].map(key => [key, {
      present: Object.hasOwn(group ?? {}, key),
      value: key === "layoutOrigin" && group?.layoutOrigin && typeof group.layoutOrigin === "object"
        ? { ...group.layoutOrigin }
        : group?.[key]
    }]));
    const restoreGroupState = (group, snapshot) => {
      if (!group || !snapshot) return;
      for (const [key, state] of Object.entries(snapshot)) {
        if (state.present) group[key] = state.value;
        else delete group[key];
      }
    };
    const collectNestedManualGroupFrames = groupId => {
      const frames=[],hierarchy=sheet._groupHierarchy;
      const stack=[...(hierarchy?.children?.get(String(groupId))??[])],visited=new Set();
      while(stack.length){
        const id=String(stack.pop());if(visited.has(id))continue;visited.add(id);
        const group=groupsById.get(id);let start=null;
        if(group?.boundsMode==="manual"){const members=membersByGroupId.get(id)??[];start=groupFrameRects.get(id)??resolveGroupFrameRect(group,members.map(rectOf));}
        const layoutOriginStart=group?.layoutOrigin&&Number.isFinite(Number(group.layoutOrigin.x))&&Number.isFinite(Number(group.layoutOrigin.y))
          ?{x:Number(group.layoutOrigin.x),y:Number(group.layoutOrigin.y)}:null;
        if(start||layoutOriginStart)frames.push({group,start,layoutOriginStart,groupStateStart:captureGroupState(group)});
        for(const childId of hierarchy?.children?.get(id)??[])stack.push(childId);
      }
      return frames;
    };
    const syncGroupFrameVisual = group => {
      if (!group) return;
      const rect = { x: Number(group.x) || 0, y: Number(group.y) || 0, w: Math.max(1, Number(group.w) || 1), h: Math.max(1, Number(group.h) || 1) };
      const surface = groupSurfacesById.get(String(group.id));
      if (surface) Object.assign(surface.style, {
        left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px`
      });
      const positions = {
        n: [rect.x + rect.w / 2, rect.y], ne: [rect.x + rect.w, rect.y], e: [rect.x + rect.w, rect.y + rect.h / 2],
        se: [rect.x + rect.w, rect.y + rect.h], s: [rect.x + rect.w / 2, rect.y + rect.h], sw: [rect.x, rect.y + rect.h],
        w: [rect.x, rect.y + rect.h / 2], nw: [rect.x, rect.y]
      };
      for (const handle of groupResizeHandlesById.get(String(group.id)) ?? []) {
        const position = positions[handle.dataset.groupResize];
        if (position) { handle.style.left = `${position[0]}px`; handle.style.top = `${position[1]}px`; }
      }
    };
    const updateConnectedCorners = () => updateCanvasConnectedCorners(canvas);
    let cornerFrame = 0;
    const scheduleConnectedCorners = () => {
      if (cornerFrame) return;
      cornerFrame = requestAnimationFrame(() => { cornerFrame = 0; updateConnectedCorners(); });
    };
    listen(root, "nexus:selection-change", scheduleConnectedCorners);
    const syncGroupBounds = (updateCorners = true) => {
      const visibleRects = elements()
        .filter(element => !element.hidden)
        .map(element => ({ id: element.dataset.id, ...rectOf(element) }));
      groupFrameRects = resolveGroupFrameMap(
        sheet._activeGroups ?? [],
        visibleRects,
        sheet._groupHierarchy
      );

      for (const group of sheet._activeGroups ?? []) {
        const frame = groupFrameRects.get(String(group.id));
        if (!frame || group.boundsMode === "manual") continue;
        Object.assign(group, frame);
        const surface = groupSurfacesById.get(String(group.id));
        if (surface) {
          Object.assign(surface.style, {
            left: `${frame.x}px`,
            top: `${frame.y}px`,
            width: `${frame.w}px`,
            height: `${frame.h}px`
          });
          surface.style.setProperty("--nexus-group-bg", group.backgroundColor ?? sheet._currentLayout?.cardColor ?? "#273443");
          surface.style.setProperty("--nexus-group-border", group.borderColor ?? "#52647b");
          surface.style.setProperty("--nexus-group-radius", `${clamp(Number(group.borderRadius ?? 8), 0, 32)}px`);
        }
        syncGroupFrameVisual(group);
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
      const snapshot = createGroupSelectionSnapshot({
        groups: sheet._currentLayout?.groups ?? [],
        components: sheet._currentLayout?.components ?? [],
        links: sheet._currentLayout?.links ?? [],
        selectedIds: sheet._selectedIds ?? [],
        cloneValue: clone
      });
      if (!snapshot.components.length) return false;
      sheet._clipboard = snapshot;
      return true;
    };
    const pasteClipboardComponents = async () => {
      const clipboard = Array.isArray(sheet._clipboard)
        ? { components: sheet._clipboard, groups: [] }
        : sheet._clipboard;
      if (!clipboard?.components?.length) return false;
      const layouts = await sheet._readLayouts();
      const active = sheet._activeLayoutId();
      const layout = layouts[active];
      if (!layout) return false;
      const firstStackOrder = layout.components.reduce((max, component) =>
        Math.max(max, Number(component.stackOrder) || 0), -1) + 1;
      const copies = remapGroupSelectionSnapshot(clipboard, {
        createId: () => foundry.utils.randomID(8),
        cloneValue: clone,
        offset: Number(layout.gridSize) || 20,
        width: layout.width,
        height: layout.height,
        firstStackOrder,
        clampValue: clamp,
        nameSuffix: " (cópia)"
      });
      if (!copies.components.length) return false;
      sheet._captureHistory();
      layout.components.push(...copies.components);
      layout.groups ??= [];
      layout.groups.push(...copies.groups);
      layout.links ??= [];
      layout.links.push(...(copies.links ?? []));
      await sheet._writeLayouts(layouts, active, { render: false });
      sheet._currentLayout = layouts[active];
      sheet._selectedIds = new Set(copies.components.map(component => component.id));
      sheet._selectedGroupId = copies.rootGroupIds[0] ?? null;
      await sheet.render({ force: true });
      return true;
    };
    const cutSelectedComponents = async () => {
      const ids = [...(sheet._selectedIds ?? [])];
      if (!ids.length || !copySelectedComponents()) return;
      await sheet._deleteComponents(ids);
    };
    let gesture=null;
    const clearGestureIntent = () => {
      sheet._nexusInteractionActive = false;
      delete canvas.dataset.nexusGestureActive;
    };
    // Centraliza a seleção no método da ficha. A implementação compartilhada
    // protege o inspetor quando o painel ainda não está montado em uma janela.
    const setSelection = (ids, groupId = null) => {
      const selectedIds = Array.from(ids ?? []).filter(Boolean);
      sheet._setSelection($(root), selectedIds, { groupId });
      scheduleConnectedCorners();
      for (const surface of groupSurfacesById.values()) {
        const groupId = String(surface.dataset.groupId ?? "");
        const explicitlySelected = groupId === String(sheet._selectedGroupId ?? "");
        surface.classList.toggle("is-selected", explicitlySelected);
        for (const handle of groupResizeHandlesById.get(groupId) ?? []) {
          handle.hidden = !explicitlySelected;
          handle.tabIndex = explicitlySelected ? 0 : -1;
        }
      }
    };
    const openComponentInspector = () => {
      const selected = [...(sheet._selectedIds ?? [])];
      const componentId = selected.length === 1 ? selected[0] : sheet._componentEditorTargetId;
      if (componentId) {
        sheet._componentEditorTargetId = componentId;
        sheet._setSelection?.($(sheet.element ?? root), [componentId]);
      } else if (!sheet._selectedGroupId) return;
      void sheet._openFloatingPanel?.("component");
    };
    listen(root, "dblclick", event => {
      if (sheet._mode !== "appearance") return;
      const target = event.target instanceof Element ? event.target : event.target?.parentElement;
      const component = target?.closest?.(".nexus-component");
      const surface = target?.closest?.(".nexus-group-surface");
      if (!canvas.contains(component ?? surface)) return;
      if (component) {
        sheet._componentEditorTargetId = component.dataset.id;
        setSelection([component.dataset.id]);
      } else {
        const group = groupsById.get(String(surface.dataset.groupId));
        if (!group) return;
        sheet._selectedGroupId = group.id;
        setSelection(membersByGroupId.get(String(group.id))?.map(element => element.dataset.id) ?? [], group.id);
      }
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      openComponentInspector();
    }, true);
    setSelection([...sheet._selectedIds], sheet._selectedGroupId ?? null);
    const saveSelectionToLibrary = async (componentId = "", groupId = "") => {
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
    const saveAfterGesture = async touched => { await sheet._saveCanvas(html, touched); };
    const beginGroupMove = (group, p, event) => {
      if (!group) return false;
      let ancestorId = sheet._groupHierarchy?.parentById?.get(String(group.id)) ?? "";
      const visited = new Set();
      while (ancestorId && !visited.has(ancestorId)) { visited.add(ancestorId); if (groupsById.get(ancestorId)?.locked) return false; ancestorId = sheet._groupHierarchy?.parentById?.get(ancestorId) ?? ""; }
      const groupMembers = membersByGroupId.get(String(group.id)) ?? [];
      if (group.locked || hasLockedDescendantGroup(group.id) || groupMembers.some(element => isComponentEffectivelyLocked(element))) return false;
      sheet._selectedGroupId = group.id;
      setSelection(groupMembers.map(element => element.dataset.id), group.id);
      const starts = groupMembers.map(el => ({ el, ...rectOf(el), inlineStyle: { left: el.style.left, top: el.style.top, width: el.style.width, height: el.style.height } }));
      if (!starts.length) return false;
      const bounds = groupFrameRects.get(String(group.id)) ?? resolveGroupFrameRect(group, starts.map(rectOf)) ?? (() => {
        const groupBounds = boundsOf(starts);
        return { x: groupBounds.left, y: groupBounds.top, w: groupBounds.right - groupBounds.left, h: groupBounds.bottom - groupBounds.top };
      })();
      const nestedManualGroupStarts = collectNestedManualGroupFrames(group.id);
      const groupLayoutOriginStart = group.layoutOrigin&&Number.isFinite(Number(group.layoutOrigin.x))&&Number.isFinite(Number(group.layoutOrigin.y))
        ?{x:Number(group.layoutOrigin.x),y:Number(group.layoutOrigin.y)}:null;
      gesture = { type: "group-move", start: p, starts, group, groupStart: bounds, groupStateStart: captureGroupState(group), groupLayoutOriginStart, nestedManualGroupStarts, pointerId: event.pointerId, historyCaptured: false, moved: false };
      canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      return true;
    };
    const beginGroupResize = (group, direction, p, event) => {
      if (!group || group.locked || !direction) return false;
      let ancestorId = sheet._groupHierarchy?.parentById?.get(String(group.id)) ?? "";
      const visited = new Set();
      while (ancestorId && !visited.has(ancestorId)) {
        visited.add(ancestorId);
        if (groupsById.get(ancestorId)?.locked) return false;
        ancestorId = sheet._groupHierarchy?.parentById?.get(ancestorId) ?? "";
      }
      const members = membersByGroupId.get(String(group.id)) ?? [];
      if (hasLockedDescendantGroup(group.id) || members.some(element => isComponentEffectivelyLocked(element))) return false;
      const frame = groupFrameRects.get(String(group.id)) ?? resolveGroupFrameRect(group, members.map(rectOf));
      if (!frame) return false;
      sheet._selectedGroupId = group.id;
      setSelection(members.map(element => element.dataset.id), group.id);
      gesture = {
        type: "group-resize", direction, start: p, group, groupStart: frame,
        starts: [], groupStateStart: captureGroupState(group), pointerId: event.pointerId, historyCaptured: false, moved: false
      };
      canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      return true;
    };
    canvas.tabIndex = 0;
    listen(canvas,"focus", () => { sheet._nexusCanvasKeyboardFocus = true; });
    listen(canvas,"pointerdown",event=>{
      if(sheet._mode!=="appearance")return;
      if (event.button !== 0) { clearGestureIntent(); return; }
      if(event.target.closest("button,input,textarea,select,[contenteditable='true']") && !event.target.closest("[data-group-resize]"))return;
      // O foco só vai para o Canvas quando o próprio Canvas recebe interação.
      // The Canvas is the only editing surface; focus is acquired only here.
      canvas.focus({ preventScroll: true });
      sheet._nexusCanvasKeyboardFocus = true;
      sheet._nexusInteractionActive=true;
      canvas.dataset.nexusGestureActive = "true";
      const p=point(event), component=event.target.closest(".nexus-component"), surface=event.target.closest(".nexus-group-surface"), resizeHandle=event.target.closest("[data-group-resize]"), mod=event.ctrlKey||event.metaKey||event.shiftKey;
      if (resizeHandle) {
        const group = groupsById.get(String(resizeHandle.dataset.groupId));
        if (beginGroupResize(group, resizeHandle.dataset.groupResize, p, event)) return;
        event.preventDefault();
        clearGestureIntent();
        return;
      }
      if(surface && !component){
        const group = groupsById.get(surface.dataset.groupId);
        if (group && mod) {
          const groupIds = membersByGroupId.get(String(group.id)) ?? [];
          const next = new Set(sheet._selectedIds ?? []);
          const alreadySelected = groupIds.length > 0 && groupIds.every(id => next.has(id));
          for (const id of groupIds) alreadySelected ? next.delete(id) : next.add(id);
          sheet._selectedGroupId = null;
          setSelection([...next]);
          event.preventDefault();
          clearGestureIntent();
          return;
        }
        if (group) {
          if (!beginGroupMove(group, p, event)) {
            sheet._selectedGroupId = group.id;
            setSelection(membersByGroupId.get(String(group.id))?.map(element => element.dataset.id) ?? [], group.id);
            event.preventDefault();
            clearGestureIntent();
          }
          return;
        }
      }
      if(isComponentEffectivelyLocked(component)) { clearGestureIntent(); return; }
      if(!component){gesture={type:"marquee",start:p,additive:mod,original:new Set(sheet._selectedIds),originalGroupId:sheet._selectedGroupId??null,pointerId:event.pointerId};selectionBox.hidden=true;Object.assign(selectionBox.style,{left:`${p.x}px`,top:`${p.y}px`,width:"0px",height:"0px"});canvas.setPointerCapture(event.pointerId);event.preventDefault();return;}
      const id=component.dataset.id; let edge=edgeAt(component,event);
      if (sheet._selectedIds.size > 1 && sheet._selectedIds.has(id)) edge = null;
      if(mod){const next=new Set(sheet._selectedIds);next.has(id)?next.delete(id):next.add(id);setSelection([...next]);clearGestureIntent();return;}
      else {
        const groupId = component.dataset.groupId;
        const group = groupId ? (sheet._activeGroups ?? []).find(g => g.id === groupId) : null;
        if (!sheet._selectedIds.has(id)) setSelection([id]);
      }
      const selectedGroup = groupsById.get(String(sheet._selectedGroupId ?? ""));
      const selectedGroupMembers = selectedGroup
        ? membersByGroupId.get(String(selectedGroup.id)) ?? []
        : [];
      const completeSelectedGroup = selectedGroupMembers.length > 0
        && selectedGroupMembers.some(member => member.dataset.id === id)
        && selectedGroupMembers.every(member => sheet._selectedIds.has(member.dataset.id));
      if (completeSelectedGroup) {
        if (beginGroupMove(selectedGroup, p, event)) return;
        event.preventDefault();
        clearGestureIntent();
        return;
      }
      const selected = elements().filter(el =>
        sheet._selectedIds.has(el.dataset.id) && !isComponentEffectivelyLocked(el)
      );
      if (!selected.length) { clearGestureIntent(); return; }
      const starts=selected.map(el=>({el,...rectOf(el),inlineStyle:{left:el.style.left,top:el.style.top,width:el.style.width,height:el.style.height}}));
      gesture={type:edge?"resize":"move",direction:edge,start:p,starts,original:new Set(sheet._selectedIds),target:component,pointerId:event.pointerId,historyCaptured:false,moved:false};
      canvas.setPointerCapture(event.pointerId);event.preventDefault();
    });
    listen(canvas, "contextmenu", event => {
      if (sheet._mode !== "appearance") return;
      const target = event.target instanceof Element ? event.target : event.target?.parentElement;
      const component = target?.closest?.(".nexus-component");
      const surface = target?.closest?.(".nexus-group-surface");
      const groupId = String(component?.dataset.groupId ?? surface?.dataset.groupId ?? "");
      const group = groupId ? groupsById.get(groupId) : null;

      if (component) {
        if (!sheet._selectedIds?.has(component.dataset.id)) setSelection([component.dataset.id]);
      } else if (group) {
        const memberIds = (membersByGroupId.get(groupId) ?? []).map(element => element.dataset.id);
        setSelection(memberIds, groupId);
      } else if (target !== canvas && !target?.closest?.(".nexus-canvas")) return;

      event.preventDefault();
      event.stopPropagation();
      const selectedIds = [...(sheet._selectedIds ?? [])];
      const selectedCount = selectedIds.length;
      const selectedGroup = sheet._selectedGroupId
        ? groupsById.get(String(sheet._selectedGroupId))
        : (surface ? group : null);
      const completeGroup = (sheet._activeGroups ?? []).find(candidate => {
        const descendants = sheet._groupHierarchy?.descendants.get(String(candidate.id)) ?? [];
        return descendants.length >= 2 && descendants.every(id => sheet._selectedIds?.has(id));
      });
      const canUngroup = Boolean(selectedGroup || completeGroup);
      const menuItems = [];

      if (selectedCount) {
        menuItems.push({ label: "Recortar", action: async () => {
          if (copySelectedComponents()) await sheet._deleteComponents(selectedIds);
        }});
        menuItems.push({ label: "Copiar", action: () => copySelectedComponents() });
        if (component && groupId) {
          menuItems.push({
            label: "Selecionar grupo proprietário",
            action: () => setSelection(
              (membersByGroupId.get(groupId) ?? []).map(element => element.dataset.id),
              groupId
            )
          });
        }
      }
      menuItems.push({
        label: "Colar",
        disabled: !(sheet._clipboard?.components?.length || Array.isArray(sheet._clipboard)),
        action: () => pasteClipboardComponents()
      });
      menuItems.push({ separator: true });
      menuItems.push({ label: "Novo", children: [
        { label: "Card", action: () => sheet._addComponent("custom-card", { template: { customLabel: "Card", text: "" } }) }
      ]});
      if (selectedCount) {
        if (selectedGroup || completeGroup) {
          menuItems.push({
            label: "Salvar na Biblioteca…",
            action: () => saveSelectionToLibrary("", selectedGroup?.id ?? completeGroup?.id ?? "")
          });
        } else if (selectedCount === 1) {
          menuItems.push({
            label: "Salvar na Biblioteca…",
            action: () => saveSelectionToLibrary(selectedIds[0], "")
          });
        }
        menuItems.push({ separator: true });
        menuItems.push({ label: "Agrupar seleção", disabled: selectedCount < 2, action: () => sheet._groupSelection($(root)) });
        menuItems.push({ label: "Criar vínculo", disabled: selectedCount < 2, action: () => sheet._createComponentLink(selectedIds) });
        menuItems.push({ label: "Desagrupar", disabled: !canUngroup, action: () => sheet._ungroupSelection($(root)) });
        menuItems.push({ separator: true });
        if (component && selectedCount === 1) {
          const componentId = String(component.dataset.id);
          const sourceComponent = sheet._currentLayout?.components?.find(item => String(item.id) === componentId);
          menuItems.push({
            label: sourceComponent?.locked ? "Desbloquear componente" : "Bloquear componente",
            action: () => sheet._toggleLayerState("component", componentId, "locked")
          });
          menuItems.push({
            label: sourceComponent?.hidden ? "Mostrar componente" : "Ocultar componente",
            action: () => sheet._toggleLayerState("component", componentId, "hidden")
          });
        } else if (selectedGroup) {
          const id = String(selectedGroup.id);
          menuItems.push({
            label: selectedGroup.locked ? "Desbloquear grupo" : "Bloquear grupo",
            action: () => sheet._toggleLayerState("group", id, "locked")
          });
          menuItems.push({
            label: selectedGroup.hidden ? "Mostrar grupo" : "Ocultar grupo",
            action: () => sheet._toggleLayerState("group", id, "hidden")
          });
        }
        if (selectedCount === 1 || selectedGroup) menuItems.push({ label: "Propriedades", action: openComponentInspector });
        menuItems.push({ label: "Duplicar", action: () => sheet._duplicateComponents(selectedIds) });
        menuItems.push({ label: "Trazer para frente", action: () => sheet._changeLayer("front") });
        menuItems.push({ label: "Enviar para trás", action: () => sheet._changeLayer("back") });
        menuItems.push({ separator: true });
        menuItems.push({ label: "Excluir", danger: true, action: () => sheet._deleteComponents(selectedIds) });
      } else {
        menuItems.push({
          label: "Selecionar tudo",
          action: () => setSelection(elements().filter(element => !element.hidden).map(element => element.dataset.id))
        });
      }

      showUniversalContextMenu(event, menuItems, {
        ariaLabel: "Ações do Canvas",
        ownerId: interactionOwnerId,
        onError: error => globalThis.ui?.notifications?.warn?.(String(error?.message ?? error))
      });
    });
    let lastCursorTarget = null;
    const processPointerMove = event => {
      if (gesture?.pointerId != null && event.pointerId !== gesture.pointerId) return;
      if(!gesture){
        if(sheet._mode==="appearance"){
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
      if (!gesture.historyCaptured) { gesture.historyEntry = sheet._captureHistory(); gesture.historyCaptured = true; }
      const excluded = gesture.type === "group-resize"
        ? new Set((membersByGroupId.get(String(gesture.group?.id)) ?? []).map(element => element.dataset.id))
        : new Set(gesture.starts.map(s => s.el.dataset.id));
      const targets=otherRects(excluded); clearGuides();
      if(gesture.type==="move"||gesture.type==="group-move"){
        const moveRects = gesture.type === "group-move"
          ? [...gesture.starts, ...(gesture.groupStart ? [gesture.groupStart] : []), ...(gesture.nestedManualGroupStarts ?? []).map(item => item.start).filter(Boolean)]
          : gesture.starts;
        const moveBounds = boundsOf(moveRects);
        const minX = moveBounds.left, minY = moveBounds.top, maxR = moveBounds.right, maxB = moveBounds.bottom;
        let mx=l.snap?Math.round((minX+dx)/l.grid)*l.grid-minX:dx,my=l.snap?Math.round((minY+dy)/l.grid)*l.grid-minY:dy;
        if(l.smart){
          const sourceRects=gesture.starts.map(s=>({x:s.x,y:s.y,w:s.w,h:s.h}));
          if(gesture.type==="group-move"&&gesture.groupStart)sourceRects.push({...gesture.groupStart});
          for (const item of gesture.nestedManualGroupStarts ?? []) if (item.start) sourceRects.push({ ...item.start });
          const aligned=alignMove(sourceRects.map(r=>({x:r.x,y:r.y,w:r.w,h:r.h})),mx,my,targets);
          mx=aligned.dx;my=aligned.dy;
        }
        mx=clamp(mx,-minX,l.width-maxR);my=clamp(my,-minY,l.height-maxB);
        for(const s of gesture.starts){s.el.style.left=`${s.x+mx}px`;s.el.style.top=`${s.y+my}px`;}
        if(gesture.type==="group-move"&&gesture.group){
          if (gesture.group.boundsMode === "manual") {
            setManualGroupFrame(gesture.group, { ...gesture.groupStart, x: gesture.groupStart.x + mx, y: gesture.groupStart.y + my });
            syncGroupFrameVisual(gesture.group);
          } else {
            gesture.group.x=gesture.groupStart.x+mx;
            gesture.group.y=gesture.groupStart.y+my;
          }
          if (gesture.groupLayoutOriginStart) gesture.group.layoutOrigin={x:gesture.groupLayoutOriginStart.x+mx,y:gesture.groupLayoutOriginStart.y+my};
          for(const item of gesture.nestedManualGroupStarts??[]){
            if(item.start){setManualGroupFrame(item.group,{...item.start,x:item.start.x+mx,y:item.start.y+my});syncGroupFrameVisual(item.group);}
            if(item.layoutOriginStart)item.group.layoutOrigin={x:item.layoutOriginStart.x+mx,y:item.layoutOriginStart.y+my};
          }
        }
        const distance = Math.round(Math.hypot(mx, my));
        sizeReadout.textContent = `${distance} px`;
        sizeReadout.hidden = false;
        sizeReadout.style.left = `${clamp(minX + mx + 8, 4, l.width - 100)}px`;
        sizeReadout.style.top = `${clamp(minY + my - 30, 4, l.height - 32)}px`;
      } else if (gesture.type === "group-resize") {
        const d = gesture.direction, start = gesture.groupStart;
        let box = { ...start };
        if (d.includes("e")) box.w = start.w + dx;
        if (d.includes("s")) box.h = start.h + dy;
        if (d.includes("w")) { box.x = start.x + dx; box.w = start.w - dx; }
        if (d.includes("n")) { box.y = start.y + dy; box.h = start.h - dy; }
        box.w = Math.max(40, box.w); box.h = Math.max(40, box.h);
        if (l.snap) {
          if (d.includes("w")) box.x = Math.round(box.x / l.grid) * l.grid;
          if (d.includes("n")) box.y = Math.round(box.y / l.grid) * l.grid;
          if (d.includes("e")) box.w = Math.round((box.x + box.w) / l.grid) * l.grid - box.x;
          if (d.includes("s")) box.h = Math.round((box.y + box.h) / l.grid) * l.grid - box.y;
        }
        if (l.smart) box = alignResize(box, targets, d);
        box = clampCanvasResizeRect(box, l, 40, 40);
        box = { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) };
        box = clampCanvasResizeRect(box, l, 40, 40);
        setManualGroupFrame(gesture.group, box);
        syncGroupFrameVisual(gesture.group);
        sizeReadout.textContent = `Moldura: ${box.w} × ${box.h} px`;
        sizeReadout.hidden = false;
        sizeReadout.style.left = `${clamp(box.x + box.w - 180, 4, l.width - 184)}px`;
        sizeReadout.style.top = `${Math.max(4, box.y - 34)}px`;
      } else {
        const s=gesture.starts[0],d=gesture.direction;let box={x:s.x,y:s.y,w:s.w,h:s.h};
        if(d.includes("e"))box.w=s.w+dx;if(d.includes("s"))box.h=s.h+dy;
        if(d.includes("w")){box.x=s.x+dx;box.w=s.w-dx;}if(d.includes("n")){box.y=s.y+dy;box.h=s.h-dy;}
        box.w=Math.max(20,box.w);box.h=Math.max(20,box.h);
        if(l.snap){if(d.includes("w"))box.x=Math.round(box.x/l.grid)*l.grid;if(d.includes("n"))box.y=Math.round(box.y/l.grid)*l.grid;if(d.includes("e"))box.w=Math.round((box.x+box.w)/l.grid)*l.grid-box.x;if(d.includes("s"))box.h=Math.round((box.y+box.h)/l.grid)*l.grid-box.y;}
        if(l.smart){
          box=alignResize(box,targets,d);
        }
        // Stored component dimensions use a 10 px unit even when position snapping is off.
        if (!l.snap) {
          const fixedRight = box.x + box.w, fixedBottom = box.y + box.h;
          box.w = Math.max(20, normalizeNexusComponentDimension(box.w, 20));
          box.h = Math.max(20, normalizeNexusComponentDimension(box.h, 20));
          if (d.includes("w")) box.x = fixedRight - box.w;
          if (d.includes("n")) box.y = fixedBottom - box.h;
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
      if (gesture?.pointerId != null && event.pointerId !== gesture.pointerId) return;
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
    const finish=async(event)=>{if (gesture?.pointerId != null && event?.pointerId != null && event.pointerId !== gesture.pointerId) return; if (gesture && pointerMoveFrame) { cancelAnimationFrame(pointerMoveFrame); pointerMoveFrame = 0; const latest = latestPointerMove; latestPointerMove = null; const finalMove = latest?.pointerId === gesture.pointerId ? latest : (["pointerup", "pointercancel"].includes(event?.type) && event.pointerId === gesture.pointerId ? event : null); if (finalMove) processPointerMove(finalMove); } if(event?.pointerId != null && canvas.hasPointerCapture?.(event.pointerId)) { try { canvas.releasePointerCapture(event.pointerId); } catch(_error) {} } clearInteractionCursor(); if(!gesture){sheet._nexusInteractionActive=false;delete canvas.dataset.nexusGestureActive;return;}if(gesture.type==="marquee")selectionBox.hidden=true; sheet._suppressComponentClickUntil = gesture.moved ? performance.now() + 260 : 0;if(gesture.group && gesture.type==="group-move" && gesture.group.boundsMode!=="manual"){const bounds=boundsOf(gesture.starts.map(s=>rectOf(s.el)));gesture.group.x=bounds.left;gesture.group.y=bounds.top;gesture.group.w=bounds.right-bounds.left;gesture.group.h=bounds.bottom-bounds.top;}const shouldSave = gesture.moved && gesture.type !== "marquee"; const touchedIds = shouldSave ? gesture.starts.map(item => item.el.dataset.id) : []; gesture=null;sheet._nexusInteractionActive=false;delete canvas.dataset.nexusGestureActive;sizeReadout.hidden=true;clearGuides();renderGroups();setSelection([...sheet._selectedIds], sheet._selectedGroupId ?? null);scheduleConnectedCorners();if(shouldSave){await saveAfterGesture(touchedIds);sheet._refreshBoundComponents?.();}};
    listen(canvas,"pointerup",finish);listen(canvas,"pointercancel",finish);listen(canvas,"lostpointercapture",event => { if (gesture && event.pointerId === gesture.pointerId) void finish(event); });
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
    let keyboardMoveHistoryEntry = null;
    let keyboardMoveGroupStateSnapshots = [];
    let keyboardMoveTouched = new Set();
    let keyboardMoveFrame = 0;
    let keyboardMoveDeltaX = 0;
    let keyboardMoveDeltaY = 0;
    let keyboardMoveElements = [];
    let keyboardMoveAllElements = [];
    let keyboardMoveStarts = [];
    let keyboardMoveLayout = null;
    let keyboardMoveGroup = null;
    let keyboardMoveGroupStart = null;
    let keyboardMoveGroupLayoutOriginStart = null;
    let keyboardMoveNestedGroupStarts = [];
    let keyboardMovePending = false;
    const beginKeyboardMove = () => {
      if (keyboardMoveHistoryCaptured) return true;

      keyboardMoveAllElements = elements();
      const selectedGroup = groupsById.get(String(sheet._selectedGroupId ?? ""));
      const selectedGroupMembers = selectedGroup
        ? membersByGroupId.get(String(selectedGroup.id)) ?? []
        : [];
      const completeSelectedGroup = selectedGroupMembers.length > 0
        && selectedGroupMembers.every(el => sheet._selectedIds?.has(el.dataset.id));

      if (completeSelectedGroup) {
        if (selectedGroup.locked || hasLockedDescendantGroup(selectedGroup.id) || selectedGroupMembers.some(el => isComponentEffectivelyLocked(el))) return false;
        keyboardMoveGroup = selectedGroup;
        keyboardMoveElements = selectedGroupMembers;
      } else {
        keyboardMoveGroup = null;
        keyboardMoveElements = keyboardMoveAllElements.filter(el =>
          sheet._selectedIds?.has(el.dataset.id) && !isComponentEffectivelyLocked(el)
        );
      }
      if (!keyboardMoveElements.length) return false;

      keyboardMoveHistoryEntry = sheet._captureHistory();
      keyboardMoveGroupStateSnapshots = (sheet._activeGroups ?? []).map(group => ({
        group,
        state: captureGroupState(group)
      }));
      canvas.dataset.nexusGestureActive = "true";
      keyboardMoveHistoryCaptured = true;
      keyboardMoveTouched = new Set();
      keyboardMoveStarts = keyboardMoveElements.map(el => ({
        el,
        ...rectOf(el),
        inlineStyle: { left: el.style.left, top: el.style.top, width: el.style.width, height: el.style.height }
      }));
      keyboardMoveGroupStart = keyboardMoveGroup
        ? groupFrameRects.get(String(keyboardMoveGroup.id))
          ?? resolveGroupFrameRect(keyboardMoveGroup, keyboardMoveStarts.map(({ el, ...rect }) => rect))
        : null;
      keyboardMoveGroupLayoutOriginStart = keyboardMoveGroup?.layoutOrigin
        && Number.isFinite(Number(keyboardMoveGroup.layoutOrigin.x))
        && Number.isFinite(Number(keyboardMoveGroup.layoutOrigin.y))
        ? { x: Number(keyboardMoveGroup.layoutOrigin.x), y: Number(keyboardMoveGroup.layoutOrigin.y) }
        : null;
      keyboardMoveNestedGroupStarts = keyboardMoveGroup
        ? collectNestedManualGroupFrames(keyboardMoveGroup.id)
        : [];
      keyboardMoveLayout = layoutData();
      keyboardMoveDeltaX = 0;
      keyboardMoveDeltaY = 0;
      return true;
    };
    const applyKeyboardMoveFrame = () => {
      keyboardMoveFrame = 0;
      if (!keyboardMoveElements.length || !keyboardMovePending) return;
      keyboardMovePending = false;
      const moveRects = [...keyboardMoveStarts, ...(keyboardMoveGroupStart ? [keyboardMoveGroupStart] : []), ...keyboardMoveNestedGroupStarts.map(item => item.start).filter(Boolean)];
      const moveBounds = boundsOf(moveRects);
      const minX = moveBounds.left, minY = moveBounds.top, maxX = moveBounds.right, maxY = moveBounds.bottom;
      const dx = clamp(keyboardMoveDeltaX, -minX, keyboardMoveLayout.width - maxX);
      const dy = clamp(keyboardMoveDeltaY, -minY, keyboardMoveLayout.height - maxY);
      if (dx === 0 && dy === 0) return;
      for (const item of keyboardMoveStarts) {
        item.el.style.left = `${item.x + dx}px`;
        item.el.style.top = `${item.y + dy}px`;
        keyboardMoveTouched.add(item.el.dataset.id);
      }
      if (keyboardMoveGroup && keyboardMoveGroupStart && keyboardMoveGroup.boundsMode === "manual") {
        setManualGroupFrame(keyboardMoveGroup, {
          ...keyboardMoveGroupStart,
          x: keyboardMoveGroupStart.x + dx,
          y: keyboardMoveGroupStart.y + dy
        });
        syncGroupFrameVisual(keyboardMoveGroup);
      }
      if(keyboardMoveGroup&&keyboardMoveGroupLayoutOriginStart)keyboardMoveGroup.layoutOrigin={x:keyboardMoveGroupLayoutOriginStart.x+dx,y:keyboardMoveGroupLayoutOriginStart.y+dy};
      for(const item of keyboardMoveNestedGroupStarts){
        if(item.start){setManualGroupFrame(item.group,{...item.start,x:item.start.x+dx,y:item.start.y+dy});syncGroupFrameVisual(item.group);}
        if(item.layoutOriginStart)item.group.layoutOrigin={x:item.layoutOriginStart.x+dx,y:item.layoutOriginStart.y+dy};
      }
      syncGroupBounds(false);
    };
    const queueKeyboardMove = (dx, dy) => {
      if (!beginKeyboardMove()) return;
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
      if (!touched.length && keyboardMoveHistoryEntry && Array.isArray(sheet._undoStack)) {
        const historyIndex = sheet._undoStack.indexOf(keyboardMoveHistoryEntry);
        if (historyIndex >= 0) sheet._undoStack.splice(historyIndex, 1);
      }
      keyboardMoveHistoryCaptured = false;
      keyboardMoveHistoryEntry = null;
      keyboardMoveGroupStateSnapshots = [];
      keyboardMoveTouched = new Set();
      keyboardMoveElements = [];
      keyboardMoveAllElements = [];
      keyboardMoveStarts = [];
      keyboardMoveLayout = null;
      keyboardMoveGroup = null;
      keyboardMoveGroupStart = null;
      keyboardMoveGroupLayoutOriginStart = null;
      keyboardMoveNestedGroupStarts = [];
      keyboardMovePending = false;
      keyboardMoveDeltaX = 0;
      keyboardMoveDeltaY = 0;
      delete canvas.dataset.nexusGestureActive;
      if (touched.length) {
        renderGroups();
        setSelection([...sheet._selectedIds], sheet._selectedGroupId ?? null);
        scheduleConnectedCorners();
        try { await saveAfterGesture(touched); }
        finally { restoreCanvasKeyboardFocus(); }
      }
    };
    const cancelKeyboardMove = () => {
      if (keyboardMoveFrame) cancelAnimationFrame(keyboardMoveFrame);
      keyboardMoveFrame = 0;
      keyboardMovePending = false;
      if (keyboardMoveHistoryCaptured) {
        // Restore the exact inline geometry and group metadata captured before
        // the first key movement. Teardown must never persist a partial gesture.
        for (const item of keyboardMoveStarts) {
          if (item.inlineStyle) Object.assign(item.el.style, item.inlineStyle);
          else Object.assign(item.el.style, { left: `${item.x}px`, top: `${item.y}px` });
        }
        for (const snapshot of keyboardMoveGroupStateSnapshots) {
          restoreGroupState(snapshot.group, snapshot.state);
        }
        if (keyboardMoveHistoryEntry && Array.isArray(sheet._undoStack)) {
          const historyIndex = sheet._undoStack.indexOf(keyboardMoveHistoryEntry);
          if (historyIndex >= 0) sheet._undoStack.splice(historyIndex, 1);
        }
        renderGroups();
        setSelection([...sheet._selectedIds], sheet._selectedGroupId ?? null);
        scheduleConnectedCorners();
      }
      keyboardMoveHistoryCaptured = false;
      keyboardMoveHistoryEntry = null;
      keyboardMoveGroupStateSnapshots = [];
      keyboardMoveTouched = new Set();
      keyboardMoveElements = [];
      keyboardMoveAllElements = [];
      keyboardMoveStarts = [];
      keyboardMoveLayout = null;
      keyboardMoveGroup = null;
      keyboardMoveGroupStart = null;
      keyboardMoveGroupLayoutOriginStart = null;
      keyboardMoveNestedGroupStarts = [];
      keyboardMoveDeltaX = 0;
      keyboardMoveDeltaY = 0;
      delete canvas.dataset.nexusGestureActive;
    };
    const keyboardMoveKeyUp = event => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) void flushKeyboardMove();
    };
    const keyboardMoveBlur = () => { void flushKeyboardMove(); };
        const keyHandler=async event=>{
      const isTypingTarget = event.target?.matches?.("input,textarea,select,[contenteditable=true]") || event.target?.isContentEditable;
      const inlinePanel = sheet.element?.querySelector(".nexus-appearance-drawer");
      const focusedInPanel = !!inlinePanel?.contains(event.target) || isTargetInsideSheetFloatingUI(sheet, event.target);
      const liveCanvas = sheet.element?.querySelector?.(".nexus-canvas") ?? canvas;
      const activeElement = document.activeElement;
      const focusedInCanvas = !!liveCanvas && (activeElement === liveCanvas || liveCanvas.contains(activeElement)
        || (sheet._nexusCanvasKeyboardFocus && (activeElement === document.body || activeElement === document.documentElement)));
      if (sheet._mode !== "appearance") return;
      const editorPanelsOpen = hasOpenSheetEditorPanel(sheet);
      const controlledTokens = globalThis.canvas?.tokens?.controlled ?? [];
      const hasDirectlyActiveToken = controlledTokens.length > 0;
      if ((event.key === "Delete" || event.key === "Backspace") && editorPanelsOpen && isTypingTarget) { event.stopPropagation(); event.stopImmediatePropagation?.(); return; }
      if ((event.key === "Delete" || event.key === "Backspace") && editorPanelsOpen && !isTypingTarget) {
        if (hasDirectlyActiveToken) return;
        event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation?.();
        if (focusedInCanvas && sheet._selectedIds?.size) { await sheet._deleteComponents([...sheet._selectedIds]); restoreCanvasKeyboardFocus(); }
        return;
      }
      if ((event.key === "Delete" || event.key === "Backspace") && focusedInPanel && !isTypingTarget) { event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation?.(); return; }
      if (!focusedInCanvas || focusedInPanel || isTypingTarget) return;
      const groupResizeHandle = event.target?.closest?.("[data-group-resize]");
      if (groupResizeHandle) {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
        event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation?.();
        const group = groupsById.get(String(groupResizeHandle.dataset.groupId));
        if (!group || group.locked || hasLockedDescendantGroup(group.id)) return;
        let ancestorId = sheet._groupHierarchy?.parentById?.get(String(group.id)) ?? "";
        const visitedAncestors = new Set();
        while (ancestorId && !visitedAncestors.has(ancestorId)) {
          visitedAncestors.add(ancestorId);
          if (groupsById.get(ancestorId)?.locked) return;
          ancestorId = sheet._groupHierarchy?.parentById?.get(ancestorId) ?? "";
        }
        const members = membersByGroupId.get(String(group.id)) ?? [];
        if (members.some(element => isComponentEffectivelyLocked(element))) return;
        const start = groupFrameRects.get(String(group.id)) ?? resolveGroupFrameRect(group, members.map(rectOf));
        if (!start) return;
        const direction = groupResizeHandle.dataset.groupResize;
        const step = event.shiftKey ? 10 : 2;
        const box = { ...start };
        if (event.key === "ArrowRight" && direction.includes("e")) box.w += step;
        if (event.key === "ArrowLeft" && direction.includes("e")) box.w -= step;
        if (event.key === "ArrowLeft" && direction.includes("w")) { box.x -= step; box.w += step; }
        if (event.key === "ArrowRight" && direction.includes("w")) { box.x += step; box.w -= step; }
        if (event.key === "ArrowDown" && direction.includes("s")) box.h += step;
        if (event.key === "ArrowUp" && direction.includes("s")) box.h -= step;
        if (event.key === "ArrowUp" && direction.includes("n")) { box.y -= step; box.h += step; }
        if (event.key === "ArrowDown" && direction.includes("n")) { box.y += step; box.h -= step; }
        const next = clampCanvasResizeRect(box, layoutData(), 40, 40);
        if (next.x === start.x && next.y === start.y && next.w === start.w && next.h === start.h) return;
        sheet._captureHistory();
        setManualGroupFrame(group, next);
        syncGroupFrameVisual(group);
        await saveAfterGesture([]);
        renderGroups();
        setSelection([...sheet._selectedIds], sheet._selectedGroupId ?? null);
        scheduleConnectedCorners();
        return;
      }
      if (!focusedInCanvas || isTypingTarget) return;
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
      const insidePanel = sheet.element?.querySelector(".nexus-appearance-drawer")?.contains(event.target) === true || isTargetInsideSheetFloatingUI(sheet, event.target);
      const insideCanvas = canvas.contains(event.target);
      sheet._nexusCanvasKeyboardFocus = insideCanvas;
      if (root.contains(event.target) || insidePanel || insidePropertyPicker || insidePickerInput) { sheet._nexusInteractionActive = true; return; }
      if (isCanvasInteractionOwnedTarget(event.target, { root, ownerId: interactionOwnerId })) { sheet._nexusInteractionActive = false; return; }
      sheet._nexusInteractionActive = false;
      sheet._setSelection?.($(sheet.element ?? root), []);
    };
    listen(root,"pointerdown",activateInteraction,true);
    listen(document,"pointerdown",deactivateInteraction,true);
    const tokenDeletionGuardId = Hooks.on("preDeleteToken", tokenDocument => {
      if (sheet._mode !== "appearance" || !hasOpenSheetEditorPanel(sheet)) return;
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
    const cancelPointerGesture = () => {
      const active = gesture;
      if (pointerMoveFrame) { cancelAnimationFrame(pointerMoveFrame); pointerMoveFrame = 0; }
      latestPointerMove = null;
      if (!active) {
        clearGestureIntent();
        selectionBox.hidden = true;
        sizeReadout.hidden = true;
        clearGuides();
        clearInteractionCursor();
        return;
      }

      // Lifecycle teardown cancels an unfinished pointer gesture instead of
      // committing a partial drag/resize to the actor.
      gesture = null;
      for (const start of active.starts ?? []) {
        if (start.inlineStyle) Object.assign(start.el.style, start.inlineStyle);
        else Object.assign(start.el.style, { left: `${start.x}px`, top: `${start.y}px`, width: `${start.w}px`, height: `${start.h}px` });
      }
      restoreGroupState(active.group, active.groupStateStart);
      for (const item of active.nestedManualGroupStarts ?? []) restoreGroupState(item.group, item.groupStateStart);
      if (active.type === "marquee") setSelection([...active.original], active.originalGroupId);

      if (active.historyEntry && Array.isArray(sheet._undoStack)) {
        const historyIndex = sheet._undoStack.indexOf(active.historyEntry);
        if (historyIndex >= 0) sheet._undoStack.splice(historyIndex, 1);
      }
      if (active.pointerId != null && canvas.hasPointerCapture?.(active.pointerId)) {
        try { canvas.releasePointerCapture(active.pointerId); } catch (_error) {}
      }
      sheet._suppressComponentClickUntil = 0;
      clearGestureIntent();
      selectionBox.hidden = true;
      sizeReadout.hidden = true;
      clearGuides();
      clearInteractionCursor();
      renderGroups();
      setSelection([...sheet._selectedIds], sheet._selectedGroupId ?? null);
      scheduleConnectedCorners();
    };
    sheet._nexusKeyCleanup = () => {
      cancelPointerGesture();
      cancelKeyboardMove();
      if (cornerFrame) cancelAnimationFrame(cornerFrame);
      cornerFrame = 0;
      sizeReadout.remove();
      // The group renderer may have reattached observers while rolling back a gesture.
      // Dispose them with this Canvas lifecycle, including mode changes that skip re-rendering.
      sheet._nexusGroupObserverCleanup?.();
      sheet._nexusGroupObserverCleanup = null;
      listenerScope.abort();
      Hooks.off("preDeleteToken", tokenDeletionGuardId);
      clearComponentDragPreview();
    };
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
      await sheet._writeLayouts(layouts, active, { render: false });
      sheet._currentLayout = layouts[active];
      sheet._selectedGroupId = null;
      sheet._nexusDraggedComponentType = null;
      await sheet.render({ force: true });
    });
}
