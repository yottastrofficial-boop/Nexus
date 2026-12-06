/** Canonical interaction state for a NEXUS actor sheet. */
const asId = value => String(value ?? "").trim();
export function createSheetInteractionState({ getComponents = () => [], getGroups = () => [] } = {}) {
 let selectedIds=new Set(),selectedGroupId=null,focusedComponentId=null,revision=0;
 const componentIds=()=>new Set((getComponents()??[]).map(x=>asId(x?.id)).filter(Boolean));
 const groupIds=()=>new Set((getGroups()??[]).map(x=>asId(x?.id)).filter(Boolean));
 const normalize=value=>{const src=value instanceof Set?[...value]:Array.isArray(value)?value:value==null?[]:[value],valid=componentIds();return [...new Set(src.map(asId).filter(id=>id&&valid.has(id)))];};
 const snapshot=()=>Object.freeze({selectedIds:[...selectedIds],selectedGroupId,focusedComponentId,revision});
 const api={
  get selectedIds(){return new Set(selectedIds);},set selectedIds(value){selectedIds=new Set(normalize(value));focusedComponentId=selectedIds.size===1?[...selectedIds][0]:null;if(selectedGroupId&&!groupIds().has(selectedGroupId))selectedGroupId=null;revision++;},
  get selectedGroupId(){return selectedGroupId;},set selectedGroupId(value){const id=asId(value);selectedGroupId=id&&groupIds().has(id)?id:null;revision++;},
  get focusedComponentId(){return focusedComponentId;},set focusedComponentId(value){const valid=componentIds();if(selectedIds.size===1)focusedComponentId=[...selectedIds][0];else if(selectedIds.size>1)focusedComponentId=null;else{const id=asId(value);focusedComponentId=id&&valid.has(id)?id:null;}revision++;},
  get revision(){return revision;},
  setSelection(ids,{groupId=null,targetId=undefined}={}){selectedIds=new Set(normalize(ids));const group=asId(groupId);selectedGroupId=group&&groupIds().has(group)?group:null;if(selectedIds.size===1)focusedComponentId=[...selectedIds][0];else if(selectedIds.size>1)focusedComponentId=null;else{const target=asId(targetId);focusedComponentId=target&&componentIds().has(target)?target:null;}revision++;return snapshot();},
  reconcile(){selectedIds=new Set(normalize(selectedIds));if(selectedGroupId&&!groupIds().has(selectedGroupId))selectedGroupId=null;const valid=componentIds();if(selectedIds.size===1)focusedComponentId=[...selectedIds][0];else if(selectedIds.size>1||(focusedComponentId&&!valid.has(focusedComponentId)))focusedComponentId=null;revision++;return snapshot();},
  snapshot,clear(){selectedIds.clear();selectedGroupId=null;focusedComponentId=null;revision++;return snapshot();}
 };return Object.freeze(api);
}
