import { buildGroupHierarchy } from "./group-hierarchy.js";
import { resolveGroupFrameRect } from "./group-frame-geometry.js";
export const GROUP_LAYOUT_MODES = Object.freeze(["free","horizontal","vertical","grid"]);
export const GROUP_KINDS = Object.freeze(["folder","container","section"]);

export function normalizeGroupPresentation(group = {}) {
  const kind = GROUP_KINDS.includes(group.kind) ? group.kind : "container";
  return {
    ...group, kind,
    layoutMode: GROUP_LAYOUT_MODES.includes(group.layoutMode) ? group.layoutMode : "free",
    gap: group.gap === undefined ? 8 : Math.min(120,Math.max(0,Number(group.gap)||0)),
    padding: group.padding === undefined ? 8 : Math.min(120,Math.max(0,Number(group.padding)||0)),
    columns: Math.min(12,Math.max(1,Math.trunc(Number(group.columns)||2))),
    align: ["start","center","end"].includes(group.align) ? group.align : "start",
    showHeader: group.showHeader === undefined ? kind === "section" : group.showHeader === true,
    title: String(group.title ?? group.name ?? "Grupo").slice(0,48)
  };
}
const getBounds=(groupId,tree,componentMap)=>{
  const group=tree.groupById.get(String(groupId));if(!group)return null;
  const rects=(tree.descendants.get(String(groupId))??[]).map(id=>componentMap.get(String(id))).filter(Boolean)
    .map(c=>({x:Number(c.x)||0,y:Number(c.y)||0,w:Math.max(1,Number(c.w)||1),h:Math.max(1,Number(c.h)||1)}));
  return resolveGroupFrameRect(group,rects);
};
const shiftGroupSubtree=(groupId,dx,dy,tree)=>{
  const stack=[String(groupId)],visited=new Set();
  while(stack.length){
    const id=stack.pop();if(!id||visited.has(id))continue;visited.add(id);
    const group=tree.groupById.get(id);if(!group)continue;
    if(group.boundsMode==="manual"&&[group.x,group.y,group.w,group.h].every(v=>Number.isFinite(Number(v)))&&Number(group.w)>0&&Number(group.h)>0){
      group.x=Number(group.x)+dx;group.y=Number(group.y)+dy;
    }
    if(group.layoutOrigin&&Number.isFinite(Number(group.layoutOrigin.x))&&Number.isFinite(Number(group.layoutOrigin.y))){
      group.layoutOrigin={x:Number(group.layoutOrigin.x)+dx,y:Number(group.layoutOrigin.y)+dy};
    }
    for(const childId of tree.children.get(id)??[])stack.push(String(childId));
  }
};
export function applyGroupLayouts(groups=[],components=[]){
  const nextGroups=(Array.isArray(groups)?groups:[]).map(normalizeGroupPresentation);
  const nextComponents=(Array.isArray(components)?components:[]).map(component=>({...component}));
  const tree=buildGroupHierarchy(nextGroups,nextComponents);
  const componentMap=new Map(nextComponents.map(c=>[String(c.id),c]));
  const depth=id=>tree.depthById.get(String(id))??0;
  for(const group of [...nextGroups].sort((a,b)=>depth(b.id)-depth(a.id))){
    if(group.layoutMode==="free")continue;
    const directIds=tree.directComponents.get(String(group.id))??[];
    const childIds=tree.children.get(String(group.id))??[];
    const items=[
      ...directIds.map(id=>{const c=componentMap.get(String(id));return c?{type:"component",id:String(id),bounds:{x:Number(c.x)||0,y:Number(c.y)||0,w:Math.max(1,Number(c.w)||1),h:Math.max(1,Number(c.h)||1)}}:null;}),
      ...childIds.map(id=>({type:"group",id:String(id),bounds:getBounds(id,tree,componentMap)}))
    ].filter(item=>item?.bounds);
    if(!items.length)continue;
    const gap=group.gap,padding=group.padding,header=group.showHeader?28:0;
    if(!group.layoutOrigin||!Number.isFinite(Number(group.layoutOrigin.x))||!Number.isFinite(Number(group.layoutOrigin.y))){
      group.layoutOrigin=items.reduce((o,item)=>({x:Math.min(o.x,item.bounds.x),y:Math.min(o.y,item.bounds.y)}),{x:Infinity,y:Infinity});
    }
    const startX=Number(group.layoutOrigin.x)+padding,startY=Number(group.layoutOrigin.y)+padding+header;
    const move=(item,x,y)=>{
      const dx=x-item.bounds.x,dy=y-item.bounds.y;
      if(item.type==="component"){
        const c=componentMap.get(item.id);if(c){c.x=Math.round((Number(c.x)||0)+dx);c.y=Math.round((Number(c.y)||0)+dy);}
      }else{
        for(const componentId of tree.descendants.get(item.id)??[]){
          const c=componentMap.get(String(componentId));if(c){c.x=Math.round((Number(c.x)||0)+dx);c.y=Math.round((Number(c.y)||0)+dy);}
        }
        shiftGroupSubtree(item.id,dx,dy,tree);
      }
      item.bounds={...item.bounds,x,y};
    };
    if(group.layoutMode==="horizontal"){
      const maxHeight=items.reduce((m,item)=>Math.max(m,item.bounds.h),0);let x=startX;
      for(const item of items){const y=startY+(group.align==="center"?(maxHeight-item.bounds.h)/2:group.align==="end"?maxHeight-item.bounds.h:0);move(item,x,y);x+=item.bounds.w+gap;}
    }else if(group.layoutMode==="vertical"){
      const maxWidth=items.reduce((m,item)=>Math.max(m,item.bounds.w),0);let y=startY;
      for(const item of items){const x=startX+(group.align==="center"?(maxWidth-item.bounds.w)/2:group.align==="end"?maxWidth-item.bounds.w:0);move(item,x,y);y+=item.bounds.h+gap;}
    }else{
      const columns=Math.min(group.columns,items.length),rows=Math.ceil(items.length/columns);
      const widths=Array.from({length:columns},(_,column)=>items.reduce((m,item,index)=>index%columns===column?Math.max(m,item.bounds.w):m,0));
      const heights=Array.from({length:rows},(_,row)=>items.slice(row*columns,(row+1)*columns).reduce((m,item)=>Math.max(m,item.bounds.h),0));
      const xPositions=[],yPositions=[];let x=startX,y=startY;
      for(let column=0;column<columns;column++){xPositions[column]=x;x+=widths[column]+gap;}
      for(let row=0;row<rows;row++){yPositions[row]=y;y+=heights[row]+gap;}
      items.forEach((item,index)=>{
        const column=index%columns,row=Math.floor(index/columns);
        const tx=xPositions[column]+(group.align==="center"?(widths[column]-item.bounds.w)/2:group.align==="end"?widths[column]-item.bounds.w:0);
        const ty=yPositions[row]+(group.align==="center"?(heights[row]-item.bounds.h)/2:group.align==="end"?heights[row]-item.bounds.h:0);
        move(item,tx,ty);
      });
    }
  }
  return {groups:nextGroups,components:nextComponents};
}
