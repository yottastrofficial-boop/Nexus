import { updateCanvasConnectedCorners, observeCanvasConnectedCorners } from "./canvas-connected-corners.js";
import { buildGroupHierarchy, isGroupEffectivelyHidden, isGroupEffectivelyLocked } from "../core/group-hierarchy.js";
import { resolveGroupFrameMap } from "../core/group-frame-geometry.js";
const readDimension=(value,fallback=0)=>{const parsed=Number.parseFloat(value);return Number.isFinite(parsed)?parsed:fallback;};
const getElementRect=element=>({x:readDimension(element.style.left),y:readDimension(element.style.top),w:Math.max(readDimension(element.style.width),element.offsetWidth||0),h:Math.max(readDimension(element.style.height),element.offsetHeight||0)});
const RESIZE_DIRECTIONS=["n","ne","e","se","s","sw","w","nw"];
const RESIZE_LABELS={n:"superior",ne:"superior direita",e:"direita",se:"inferior direita",s:"inferior",sw:"inferior esquerda",w:"esquerda",nw:"superior esquerda"};
/** Shared by the initial sheet render and every Canvas gesture re-render. */
export function renderCanvasGroups(sheet,root,{clampValue=(value,min,max)=>Math.min(max,Math.max(min,value))}={}){
  sheet?._nexusGroupObserverCleanup?.();sheet._nexusGroupObserverCleanup=null;
  const canvas=root?.querySelector?.(".nexus-canvas");
  if(!canvas)return {rendered:0,groups:[],hierarchy:null,membersByGroupId:new Map(),surfaces:new Map(),resizeHandlesById:new Map(),frameRects:new Map()};
  canvas.querySelectorAll(".nexus-group-container").forEach(container=>{container.querySelectorAll(".nexus-component").forEach(component=>canvas.append(component));container.remove();});
  canvas.querySelectorAll(".nexus-group-surface,.nexus-group-resize-handle").forEach(element=>element.remove());
  const components=[...canvas.querySelectorAll(".nexus-component")];
  const groups=Array.isArray(sheet?._currentLayout?.groups)?sheet._currentLayout.groups:[];
  sheet._activeGroups=groups;
  const hierarchy=buildGroupHierarchy(groups,components.map(element=>({id:element.dataset.id})));
  const elementById=new Map(components.map(element=>[String(element.dataset.id),element]));
  const membersByGroupId=new Map(groups.map(group=>[String(group.id),(hierarchy.descendants.get(String(group.id))??[]).map(id=>elementById.get(String(id))).filter(Boolean)]));
  const frameRects = resolveGroupFrameMap(
    groups,
    components.filter(element => !element.hidden).map(element => ({
      id: String(element.dataset.id),
      ...getElementRect(element)
    })),
    hierarchy
  );
  for(const element of components){
    element.classList.remove("is-group-member","is-group-inspecting","is-group-related","is-group-selected-member");
    delete element.dataset.groupId;
    element.style.removeProperty("--nexus-group-bg");element.style.removeProperty("--nexus-group-border");element.style.removeProperty("--nexus-group-radius");
    const ownerId=hierarchy.componentOwner.get(String(element.dataset.id)),owner=ownerId?hierarchy.groupById.get(ownerId):null;
    if(!owner)continue;
    element.dataset.groupId=ownerId;element.classList.add("is-group-member");
    element.style.setProperty("--nexus-group-bg",owner.backgroundColor??sheet._currentLayout?.cardColor??"#273443");
    element.style.setProperty("--nexus-group-border",owner.borderColor??"#52647b");
    element.style.setProperty("--nexus-group-radius",`${clampValue(Number(owner.borderRadius??8),0,32)}px`);
  }
  sheet._groupHierarchy=hierarchy;
  const depthOf=id=>hierarchy.depthById.get(String(id))??0;
  const maxDepth=groups.reduce((max,group)=>Math.max(max,depthOf(group.id)),0);
  const ordered=[...groups].sort((a,b)=>depthOf(a.id)-depthOf(b.id));
  const surfaces=new Map(),resizeHandlesById=new Map();
  for(const group of ordered){
    const members=(membersByGroupId.get(String(group.id))??[]).filter(element=>!element.hidden);
    if(!members.length)continue;
    const frame = frameRects.get(String(group.id));
    if (!frame) continue;
    const {x,y,w,h}=frame;if(group.boundsMode!=="manual")Object.assign(group,{x,y,w,h});
    const effectivelyHidden=isGroupEffectivelyHidden(group.id,hierarchy),effectivelyLocked=isGroupEffectivelyLocked(group.id,hierarchy);
    const surface=document.createElement("div");surface.className="nexus-group-surface";
    surface.classList.add("is-"+(["folder","container","section"].includes(group.kind)?group.kind:"container"));
    if(effectivelyHidden)surface.classList.add("is-layer-hidden");
    if(effectivelyLocked)surface.classList.add("is-locked");
    if(sheet._mode!=="appearance")surface.classList.add("is-static");
    surface.dataset.groupId=String(group.id);surface.dataset.groupDepth=String(depthOf(group.id));
    surface.dataset.parentGroupId=String(group.parentGroupId??"");
    if(depthOf(group.id)>0)surface.classList.add("is-nested");
    surface.hidden=effectivelyHidden;surface.setAttribute("role","group");
    surface.setAttribute("aria-label",`Grupo: ${String(group.name??"sem nome").slice(0,48)}`);
    surface.style.setProperty("--nexus-group-outline-offset",`${(maxDepth-depthOf(group.id))*2}px`);
    const baseZ=members.reduce((min,element)=>Math.min(min,Number(element.style.zIndex)||1),Infinity);
    Object.assign(surface.style,{left:`${x}px`,top:`${y}px`,width:`${w}px`,height:`${h}px`,zIndex:String(Math.max(0,baseZ-1))});
    surface.style.setProperty("--nexus-group-bg",group.backgroundColor??sheet._currentLayout?.cardColor??"#273443");
    surface.style.setProperty("--nexus-group-border",group.borderColor??"#52647b");
    surface.style.setProperty("--nexus-group-radius",`${clampValue(Number(group.borderRadius??8),0,32)}px`);
    if(group.kind==="section"||group.showHeader===true){const heading=document.createElement("div");heading.className="nexus-group-heading";const title=document.createElement("span");title.textContent=String(group.title??group.name??"Grupo").slice(0,48);heading.append(title);surface.append(heading);}
    canvas.append(surface);surfaces.set(String(group.id),surface);
    if(sheet._mode!=="appearance"||effectivelyLocked||effectivelyHidden)continue;
    const positions={n:[x+w/2,y],ne:[x+w,y],e:[x+w,y+h/2],se:[x+w,y+h],s:[x+w/2,y+h],sw:[x,y+h],w:[x,y+h/2],nw:[x,y]};
    const handles=[];
    for(const direction of RESIZE_DIRECTIONS){
      const handle=document.createElement("button");handle.type="button";handle.className=`nexus-group-resize-handle is-${direction}`;
      handle.dataset.groupId=String(group.id);handle.dataset.groupResize=direction;handle.hidden=true;handle.tabIndex=-1;
      handle.setAttribute("aria-label",`Redimensionar moldura do grupo ${String(group.name??"sem nome").slice(0,48)} pela alça ${RESIZE_LABELS[direction]}`);
      handle.title=`Redimensionar pela borda ${RESIZE_LABELS[direction]}`;
      handle.style.left=`${positions[direction][0]}px`;handle.style.top=`${positions[direction][1]}px`;
      canvas.append(handle);handles.push(handle);
    }
    resizeHandlesById.set(String(group.id),handles);
  }
  sheet._groupSurfaces=surfaces;sheet._groupResizeHandles=resizeHandlesById;
  updateCanvasConnectedCorners(canvas);sheet._nexusGroupObserverCleanup=observeCanvasConnectedCorners(canvas);
  return {rendered:surfaces.size,groups,hierarchy,membersByGroupId,surfaces,resizeHandlesById,frameRects};
}
