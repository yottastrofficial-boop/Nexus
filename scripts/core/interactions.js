/**
 * Interaction Engine do NEXUS: fluxos com múltiplos Triggers, condições e Actions.
 * O motor não avalia JavaScript arbitrário.
 */
import { INTERACTION_EVENTS, INTERACTION_MODIFIERS, INTERACTION_ACTIONS, INTERACTION_OPERATORS } from "./logic-events.js";
export { INTERACTION_EVENTS, INTERACTION_MODIFIERS, INTERACTION_ACTIONS, INTERACTION_OPERATORS } from "./logic-events.js";
const normalizeModifiers = raw => [...new Set((Array.isArray(raw) ? raw : String(raw ?? "").split("+")).map(value => String(value).trim().toLowerCase()).filter(value => INTERACTION_MODIFIERS.includes(value)))].sort((a,b) => INTERACTION_MODIFIERS.indexOf(a) - INTERACTION_MODIFIERS.indexOf(b));
import { NEXUS_SKILLS } from "./skills.js";
import { normalizeNexusPropertyPath } from "./property-paths.js";
import { evaluateNexusFormula, evaluateNexusCondition, evaluateNexusExpression } from "./formula-engine.js";

const LEGACY = {
  roll: { event:"click", type:"roll", config:c=>({formula:c.rollFormula??""}) },
  "toggle-component": { event:"click", type:"toggle", config:c=>({targetId:c.actionTargetId??""}) }
};
const newId = prefix => `${prefix}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2,9)}`}`;
export const normalizeInteractionPropertyPath = raw => {
  const path=String(raw??"").trim().replace(/^\{\{\s*/, "").replace(/\s*\}\}$/, "").replace(/^@/, "").replace(/^actor\./, "").replace(/^system\./, "");
  return path && /^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(path) && !path.split(".").some(k=>["__proto__","prototype","constructor"].includes(k)) ? path : "";
};
const safePath = normalizeInteractionPropertyPath;
const normalizeTrigger = (t,i) => {
  const event=String(t?.event??t??"");
  return INTERACTION_EVENTS.includes(event) ? {id:String(t?.id??`trigger-${i+1}`),event,modifiers:normalizeModifiers(t?.modifiers),key:String(t?.key??"").slice(0,40),durationMs:Math.max(100,Math.min(5000,Number(t?.durationMs)||600))} : null;
};
const legacyConditionExpression = condition => {
  const path=safePath(condition?.path);
  if(!path)return "";
  const reference="@"+path, operator=INTERACTION_OPERATORS.includes(condition.operator)?condition.operator:"equals";
  const value=String(condition.value??"");
  if(operator==="isEmpty")return `isEmpty(${reference})`;
  if(operator==="isNotEmpty")return `isNotEmpty(${reference})`;
  if(operator==="contains")return `contains(${reference}, ${JSON.stringify(value)})`;
  const symbols={equals:"==",notEquals:"!=",greaterThan:">",greaterOrEqual:">=",lessThan:"<",lessOrEqual:"<="};
  const right=["greaterThan","greaterOrEqual","lessThan","lessOrEqual"].includes(operator)&&value.trim()!==""&&Number.isFinite(Number(value))
    ? String(Number(value))
    : ["true","false"].includes(value.toLowerCase()) ? value.toLowerCase() : JSON.stringify(value);
  return `${reference} ${symbols[operator]??"=="} ${right}`;
};
const normalizeCondition = (c,i) => {
  if(!c || typeof c!=="object")return null;
  const path=safePath(c.path)??"";
  const operator=INTERACTION_OPERATORS.includes(c.operator)?c.operator:"equals";
  const value=String(c.value??"");
  const expression=String(c.expression??"").trim().slice(0,500)||legacyConditionExpression({path,operator,value});
  return {id:String(c.id??`condition-${i+1}`),expression,path,operator,value};
};
const normalizeAction = (a,i) => {
  if(!a || !INTERACTION_ACTIONS.includes(a.type))return null;
  const config=a.config && typeof a.config==="object" && !Array.isArray(a.config)?{...a.config}:{};
  for(const key of ["path","targetPath"])if(config[key]!==undefined)config[key]=safePath(config[key]);
  return {id:String(a.id??`action-${i+1}`),name:String(a.name??"").trim().slice(0,60),type:a.type,enabled:a.enabled!==false,config};
};
export function normalizeInteraction(raw) {
  if(!raw || typeof raw!=="object")return null;
  const source=Array.isArray(raw.triggers)?raw.triggers:[raw.trigger].filter(Boolean);
  const execution=raw.execution??{};
  return {
    id:String(raw.id??newId("interaction")),name:String(raw.name??"Novo fluxo").slice(0,60),enabled:raw.enabled!==false,
    triggers:source.map(normalizeTrigger).filter(Boolean),
    conditions:(Array.isArray(raw.conditions)?raw.conditions:[]).map(normalizeCondition).filter(Boolean),
    conditionJoin:raw.conditionJoin==="any"?"any":"all",
    actions:(Array.isArray(raw.actions)?raw.actions:[]).map(normalizeAction).filter(Boolean),
    execution:{mode:"sequential",onError:execution.onError==="continue"?"continue":"stop"}
  };
}
export function normalizeComponentRepresentation(raw) {
  if (!raw || typeof raw !== "object") return { enabled: false, sourcePath: "", rules: [] };
  const rules = (Array.isArray(raw.rules) ? raw.rules : []).slice(0, 32).map((rule, index) => ({
    id: String(rule?.id ?? ("representation-rule-" + (index + 1))),
    name: String(rule?.name ?? ("Regra " + (index + 1))).trim().slice(0, 60),
    condition: String(rule?.condition ?? "").trim().slice(0, 500),
    content: rule?.content === undefined ? "" : String(rule.content).slice(0, 1000),
    icon: String(rule?.icon ?? "").slice(0, 120),
    label: String(rule?.label ?? "").slice(0, 100),
    output: String(rule?.output ?? "").trim().slice(0, 500)
  }));
  return { enabled: raw.enabled === true, sourcePath: safePath(raw.sourcePath), rules };
}

function representationValueToString(value) {
  if (value === undefined || value === null) return "";
  if (["string", "number", "boolean"].includes(typeof value)) return String(value);
  if (Array.isArray(value)) return value.map(representationValueToString).filter(Boolean).join(", ");
  if (typeof value === "object") {
    for (const key of ["url", "href", "src", "value", "label", "name"]) {
      const candidate = value[key];
      if (candidate !== undefined && candidate !== null && ["string", "number", "boolean"].includes(typeof candidate)) return String(candidate);
    }
  }
  return "";
}

function interpolateRepresentationContent(template, resolveProperty) {
  const source = String(template ?? "");
  const tokenPattern = /\{\{\s*([^{}]+?)\s*\}\}|@([A-Za-z_][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)*)/g;
  return source.replace(tokenPattern, (token, wrappedExpression, barePath) => {
    const expression = String(wrappedExpression ?? (barePath ? "@" + barePath : "")).trim();
    if (/^icon:/i.test(expression)) return token;
    const imageToken = expression.match(/^image:\s*(.+)$/i);
    if (imageToken) {
      const reference = imageToken[1].trim(), path = safePath(reference);
      if (path && /^[\w@.-]+$/.test(reference)) {
        const display = reference.startsWith("@");
        const resolved = resolveProperty(path, { display, raw: !display });
        const imageSource = representationValueToString(resolved);
        if (imageSource) return "{{image:" + imageSource + "}}";
      }
      return token;
    }
    const directPath = safePath(expression);
    if (directPath && /^@?[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/.test(expression)) {
      const display = expression.startsWith("@");
      const direct = resolveProperty(directPath, { display, raw: !display });
      return direct !== undefined && direct !== null ? representationValueToString(direct) : "";
    }
    const evaluated = wrappedExpression ? evaluateNexusExpression(expression, resolveProperty) : null;
    return evaluated !== null && evaluated !== undefined ? representationValueToString(evaluated) : "";
  });
}
function representationConditionPasses(condition, resolveProperty) {
  const expression = String(condition ?? "").trim();
  if (!expression) return false;
  const evaluated = evaluateNexusCondition(expression, resolveProperty);
  if (typeof evaluated === "boolean") return evaluated;
  const wrapped = expression.match(/^\{\{\s*([^{}]+?)\s*\}\}$/);
  const reference = String(wrapped?.[1] ?? expression).trim();
  const directPath = safePath(reference);
  if (!directPath || !/^@?[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/.test(reference)) return false;
  const display = reference.startsWith("@");
  const value = resolveProperty(directPath, { display, raw: !display });
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) && value !== 0;
  if (typeof value === "string") return value.length > 0;
  return value !== undefined && value !== null;
}

export function evaluateComponentRepresentation(raw, resolveProperty, sourcePathOverride = "") {
  const config = normalizeComponentRepresentation(raw);
  const sourcePath = safePath(sourcePathOverride || config.sourcePath);
  if (!config.enabled || !sourcePath || typeof resolveProperty !== "function") return null;
  const sourceValue = resolveProperty(sourcePath);

  // Rules are evaluated in their saved order. A matching rule must never hide
  // the component's normal value merely because its interpolation is empty.
  for (const [index, rule] of config.rules.entries()) {
    if (!representationConditionPasses(rule.condition, resolveProperty)) continue;

    const calculated = rule.output ? evaluateNexusFormula(rule.output, resolveProperty) : null;
    let content = String(rule.content ?? "");
    if (content.trim()) {
      content = interpolateRepresentationContent(content, resolveProperty);
    } else {
      content = [rule.icon, rule.label, representationValueToString(calculated ?? sourceValue)]
        .filter(value => value !== undefined && value !== null && value !== "")
        .join(" ");
    }

    if (!String(content ?? "").trim()) {
      content = representationValueToString(calculated ?? sourceValue);
      if (!content) continue;
    }

    return {
      active: true,
      ruleId: rule.id,
      ruleIndex: index,
      sourcePath,
      sourceValue,
      content: String(content),
      icon: rule.icon,
      label: rule.label,
      value: calculated ?? sourceValue
    };
  }
  return null;
}

export function getComponentInteractions(component) {
  if(Array.isArray(component?.interactions))return component.interactions.map(normalizeInteraction).filter(Boolean);
  const legacy=LEGACY[component?.actionType];
  return legacy?[normalizeInteraction({id:"legacy-"+component.actionType,name:component.actionType==="roll"?"Rolagem":"Alternar componente",trigger:{event:legacy.event},actions:[{id:"legacy-action",type:legacy.type,config:legacy.config(component)}]})]:[];
}

/** True when a component needs keyboard focus for a keyboard, focus, or blur trigger. */
export function hasKeyboardInteraction(component) {
  return getComponentInteractions(component).some(flow =>
    flow.enabled &&
    flow.triggers.some(trigger => ["focus", "blur"].includes(trigger.event) || (["keyDown", "keyUp"].includes(trigger.event) && !!String(trigger.key ?? "").trim())) &&
    flow.actions.some(action => action.enabled)
  );
}
const getPath=(actor,path)=>{
  const normalized=normalizeNexusPropertyPath(path)||safePath(path);
  if(!normalized)return undefined;
  if(["name","img","uuid","id","_id"].includes(normalized))return actor?.[normalized];
  if(normalized==="identity.portrait.img")return actor?.img??"";
  if(normalized==="identity.token.img"||normalized==="token.img"){
    return actor?.system?.identity?.token?.img||actor?.prototypeToken?.texture?.src||actor?.prototypeToken?.img||actor?.img||"";
  }
  if(normalized.startsWith("prototypeToken."))return normalized.split(".").reduce((value,key)=>value?.[key],actor?.prototypeToken);
  const value=normalized.split(".").reduce((current,key)=>current?.[key],actor?.system??{});
  return value&&typeof value==="object"&&Object.hasOwn(value,"value")?value.value:value;
};
const conditionPasses=(condition,actor)=>{
  const expression=String(condition?.expression??"").trim();
  if(expression){
    return evaluateNexusCondition(expression,identifier=>getPath(actor,identifier) ?? null)===true;
  }
  // Compatibility for flows saved before expression-based conditions.
  if(!condition?.path)return false;
  const actual=getPath(actor,condition.path), expected=condition.value, a=Number(actual), b=Number(expected);
  switch(condition.operator){
    case "notEquals":return String(actual??"")!==expected;
    case "greaterThan":return Number.isFinite(a)&&Number.isFinite(b)&&a>b;
    case "greaterOrEqual":return Number.isFinite(a)&&Number.isFinite(b)&&a>=b;
    case "lessThan":return Number.isFinite(a)&&Number.isFinite(b)&&a<b;
    case "lessOrEqual":return Number.isFinite(a)&&Number.isFinite(b)&&a<=b;
    case "contains":return String(actual??"").includes(expected);
    case "isEmpty":return actual===undefined||actual===null||actual==="";
    case "isNotEmpty":return actual!==undefined&&actual!==null&&actual!=="";
    default:return String(actual??"")===expected;
  }
};
export function interactionMatches(flow,eventName,context={}) {
  if (context.interactionId && flow?.id !== String(context.interactionId)) return false;
  const modifiers = normalizeModifiers(context.modifiers);
  const triggerMatches = flow?.triggers?.some(trigger =>
    trigger.event === eventName &&
    normalizeModifiers(trigger.modifiers).join("+") === modifiers.join("+") &&
    (!["keyDown", "keyUp"].includes(trigger.event) || !!String(trigger.key ?? "").trim()) &&
    (!trigger.key || String(context.key ?? "").toLocaleLowerCase() === String(trigger.key).toLocaleLowerCase()) &&
    (trigger.event !== "hold" || Number(context.durationMs ?? trigger.durationMs) >= trigger.durationMs)
  );
  if(!flow?.enabled||!triggerMatches)return false;
  const activeConditions=flow.conditions.filter(condition=>String(condition.expression??"").trim()||condition.path);
  if(!activeConditions.length)return true;
  const values=activeConditions.map(c=>conditionPasses(c,context.actor));
  return flow.conditionJoin==="any"?values.some(Boolean):values.every(Boolean);
}
export function getTriggeredActions(component,eventName="click",context={}) {
  const skippedInteractionIds = new Set(Array.isArray(context.skipInteractionIds) ? context.skipInteractionIds.map(String) : []);
  return getComponentInteractions(component).filter(flow=>!skippedInteractionIds.has(flow.id)&&interactionMatches(flow,eventName,context))
    .flatMap(flow=>flow.actions.filter(a=>a.enabled).map(a=>({...a,interactionId:flow.id})));
}
export async function executeTriggeredActions(component,eventName,executeAction,context={}) {
  if(typeof executeAction!=="function")return [];
  const results=[];
  const skippedInteractionIds = new Set(Array.isArray(context.skipInteractionIds) ? context.skipInteractionIds.map(String) : []);
  for(const flow of getComponentInteractions(component).filter(f=>!skippedInteractionIds.has(f.id)&&interactionMatches(f,eventName,context))){
    for(const action of flow.actions.filter(a=>a.enabled)){
      try{results.push(await executeAction(action,component,context));}
      catch(error){if(flow.execution.onError!=="continue")throw error;results.push({error});}
    }
  }
  return results;
}
export function createInteractionFlow() {
  return normalizeInteraction({id:newId("interaction"),name:"Novo fluxo",triggers:[],conditions:[],actions:[]});
}
export function instantiateInteractionTemplate(template) {
  const flow=normalizeInteraction(structuredClone(template?.flow??template));
  if(!flow)return createInteractionFlow();
  flow.id=newId("interaction");
  flow.triggers=flow.triggers.map(item=>({...item,id:newId("trigger")}));
  flow.conditions=flow.conditions.map(item=>({...item,id:newId("condition")}));
  flow.actions=flow.actions.map(item=>({...item,id:newId("action"),config:{...item.config}}));
  return flow;
}
export function getInteractionLibrary(actor) {
  let entries=[];
  try { entries=globalThis.game?.settings?.get?.("nexus","interactionLibrary")??[]; } catch {}
  if(!Array.isArray(entries)||!entries.length) entries=actor?.getFlag?.("nexus","interactionLibrary")??[];
  return Array.isArray(entries)?entries.filter(item=>item&&typeof item.id==="string"&&item.flow).map(item=>({id:item.id,name:String(item.name??item.flow.name??"Fluxo salvo"),flow:normalizeInteraction(item.flow)})).filter(item=>item.flow):[];
}
export async function saveInteractionToLibrary(actor,flow) {
  if(!flow)return [];
  const entries=getInteractionLibrary(actor);
  const entry={id:newId("library-flow"),name:String(flow.name??"Fluxo salvo").slice(0,60),flow:normalizeInteraction(structuredClone(flow))};
  entries.push(entry);
  const settings=globalThis.game?.settings;
  if(typeof settings?.set==="function") await settings.set("nexus","interactionLibrary",entries);
  else if(actor?.setFlag) await actor.setFlag("nexus","interactionLibrary",entries);
  return entries;
}
export async function deleteInteractionFromLibrary(actor, id) {
  if (!id) return getInteractionLibrary(actor);
  const entries = getInteractionLibrary(actor);
  const next = entries.filter(entry => entry.id !== id);
  if (next.length === entries.length) return entries;
  const settings = globalThis.game?.settings;
  if (typeof settings?.set === "function") await settings.set("nexus", "interactionLibrary", next);
  const actorEntries = actor?.getFlag?.("nexus", "interactionLibrary");
  if (Array.isArray(actorEntries) && actor?.setFlag) await actor.setFlag("nexus", "interactionLibrary", actorEntries.filter(entry => entry.id !== id));
  if (typeof settings?.set !== "function" && !Array.isArray(actorEntries) && actor?.setFlag) await actor.setFlag("nexus", "interactionLibrary", next);
  return next;
}
export function ensureEditableInteractions(component) {
  component.interactions=getComponentInteractions(component).map(flow=>structuredClone(flow));
  return component.interactions;
}
export function applyInteractionEditorChange(component,data,value) {  if (data.scope === "propertyPresentation" || data.scope === "propertyPresentationRule") {
    const current = normalizeComponentRepresentation(component.propertyPresentation ?? component.representation);
    if (data.scope === "propertyPresentation") {
      if (data.field === "enabled") current.enabled = !!value;
      else if (data.field === "sourcePath") current.sourcePath = safePath(value);
    } else {
      const rule = current.rules[Number(data.ruleIndex)];
      if (!rule) return false;
      if (data.field === "name") rule.name = String(value ?? "").trim().slice(0, 60);
      else if (data.field === "condition") rule.condition = String(value ?? "").trim().slice(0, 500);
      else if (data.field === "content") rule.content = String(value ?? "").slice(0, 1000);
    }
    component.propertyPresentation = current;
    return true;
  }
  if (data.scope === "representation" || data.scope === "representationRule") {
    const representation = normalizeComponentRepresentation(component.representation);
    if (data.scope === "representation") {
      if (data.field === "enabled") representation.enabled = !!value;
      else if (data.field === "sourcePath") representation.sourcePath = safePath(value);
      component.representation = representation;
      return true;
    }
    const rule = representation.rules[Number(data.ruleIndex)];
    if (!rule) return false;
    if (data.field === "condition") rule.condition = String(value ?? "").trim().slice(0, 500);
    else if (data.field === "icon") rule.icon = String(value ?? "").slice(0, 120);
    else if (data.field === "label") rule.label = String(value ?? "").slice(0, 100);
    else if (data.field === "output") rule.output = String(value ?? "").trim().slice(0, 500);
    component.representation = representation;
    return true;
  }
  const flow=ensureEditableInteractions(component).find(f=>f.id===data.interactionId);if(!flow)return false;
  const trigger=flow.triggers[Number(data.triggerIndex)],condition=flow.conditions[Number(data.conditionIndex)],action=flow.actions[Number(data.actionIndex)];
  if(data.scope==="flow"){
    if(data.field==="name")flow.name=String(value).slice(0,60);
    else if(data.field==="enabled")flow.enabled=!!value;
    else if(data.field==="conditionJoin")flow.conditionJoin=value==="any"?"any":"all";
    else if(data.field==="onError")flow.execution.onError=value==="continue"?"continue":"stop";
  }else if(data.scope==="trigger"&&trigger&&data.field==="event"){trigger.event=INTERACTION_EVENTS.includes(value)?value:"click";if(!["keyDown","keyUp"].includes(trigger.event))trigger.key="";}
  else if(data.scope==="trigger"&&trigger&&data.field==="modifiers")trigger.modifiers=normalizeModifiers(value);
  else if(data.scope==="trigger"&&trigger&&data.field==="key")trigger.key=String(value??"").slice(0,40);
  else if(data.scope==="condition"&&condition){
    if(data.field==="expression"){condition.expression=String(value??"").trim().slice(0,500);condition.path="";condition.operator="equals";condition.value="";}
    else if(data.field==="path"){condition.path=safePath(value)??"";condition.expression="";}
    else if(data.field==="operator"){condition.operator=INTERACTION_OPERATORS.includes(value)?value:"equals";condition.expression="";}
    else if(data.field==="value"){condition.value=String(value??"").slice(0,120);condition.expression="";}
  }else if(data.scope==="action"&&action){
    if(data.field==="name")action.name=String(value??"").trim().slice(0,60);
    else if(data.field==="type"){action.type=INTERACTION_ACTIONS.includes(value)?value:"roll";action.config=action.type==="roll"?{formula:"1d20"}:{};}
    else if(data.field==="enabled")action.enabled=!!value;
    else if(data.field.startsWith("config.")){
      const key=data.field.slice(7);action.config[key]=["path","targetPath"].includes(key)?safePath(value):String(value).slice(0,500);
    }
  }
  return true;
}
export function applyInteractionEditorCommand(component,command,data={}) {  if (["add-property-rule", "remove-property-rule", "move-property-rule"].includes(command)) {
    const presentation = normalizeComponentRepresentation(component.propertyPresentation ?? component.representation);
    const index = Number(data.ruleIndex);
    if (command === "add-property-rule") {
      presentation.enabled = true;
      presentation.sourcePath = safePath(data.sourcePath) || presentation.sourcePath;
      presentation.rules.push({ id: newId("property-rule"), name: "Regra " + (presentation.rules.length + 1), condition: "", content: "{{@" + (presentation.sourcePath || "identity.level") + "}}" });
    } else {
      if (index < 0 || index >= presentation.rules.length) return false;
      if (command === "remove-property-rule") presentation.rules.splice(index, 1);
      else {
        const target = index + Number(data.direction);
        if (target < 0 || target >= presentation.rules.length) return false;
        [presentation.rules[index], presentation.rules[target]] = [presentation.rules[target], presentation.rules[index]];
      }
    }
    component.propertyPresentation = presentation;
    return true;
  }
  if (["add-representation-rule","remove-representation-rule","move-representation-rule"].includes(command)) {
    const representation = normalizeComponentRepresentation(component.representation);
    const index = Number(data.ruleIndex);
    if (command === "add-representation-rule") {
      representation.rules.push({ id: newId("representation-rule"), condition: "", icon: "✦", label: "", output: "" });
    } else {
      if (index < 0 || index >= representation.rules.length) return false;
      if (command === "remove-representation-rule") representation.rules.splice(index, 1);
      else {
        const target = index + Number(data.direction);
        if (target < 0 || target >= representation.rules.length) return false;
        [representation.rules[index], representation.rules[target]] = [representation.rules[target], representation.rules[index]];
      }
    }
    component.representation = representation;
    return true;
  }
  const flows=ensureEditableInteractions(component),flow=flows.find(f=>f.id===data.interactionId);
  if(command==="add-flow"){flows.push(createInteractionFlow());return true;}
  if(command==="add-library-flow"&&data.template){flows.push(instantiateInteractionTemplate(data.template));return true;}
  if(command==="duplicate-flow"&&flow){
    const copy=structuredClone(flow);copy.id=newId("interaction");copy.name=(flow.name||"Fluxo")+" (cópia)";
    copy.triggers=copy.triggers.map(item=>({...item,id:newId("trigger")}));
    copy.conditions=copy.conditions.map(item=>({...item,id:newId("condition")}));
    copy.actions=copy.actions.map(item=>({...item,id:newId("action"),config:{...item.config}}));
    flows.push(copy);return true;
  }
  if(command==="remove-flow"&&flow){component.interactions=flows.filter(f=>f.id!==flow.id);return true;}
  if(!flow)return false;
  if(command==="add-trigger")flow.triggers.push({id:newId("trigger"),event:"click"});
  else if(command==="remove-trigger")flow.triggers.splice(Number(data.triggerIndex),1);
  else if(command==="add-condition")flow.conditions.push({id:newId("condition"),expression:"",path:"",operator:"equals",value:""});
  else if(command==="remove-condition")flow.conditions.splice(Number(data.conditionIndex),1);
  else if(command==="add-action")flow.actions.push({id:newId("action"),type:"roll",enabled:true,config:{formula:"1d20"}});
  else if(command==="remove-action")flow.actions.splice(Number(data.actionIndex),1);
  else if(command==="move-action"){
    const from=Number(data.actionIndex),to=from+Number(data.direction);
    if(from<0||to<0||from>=flow.actions.length||to>=flow.actions.length)return false;
    [flow.actions[from],flow.actions[to]]=[flow.actions[to],flow.actions[from]];
  }else return false;
  return true;
}
const el=(tag,cls,txt)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(txt!==undefined)node.textContent=txt;return node;};
const bind=(input,scope,flowId,key,extra={})=>{input.dataset.interactionField="";input.dataset.interactionScope=scope;input.dataset.interactionId=flowId;input.dataset.interactionField=key;Object.entries(extra).forEach(([k,v])=>input.dataset[k]=String(v));};
const btn=(label,command,flowId,extra={})=>{const b=el("button","nexus-interaction-button",label);b.type="button";b.dataset.interactionAction=command;b.dataset.interactionId=flowId;b.setAttribute("aria-label",label);Object.entries(extra).forEach(([k,v])=>b.dataset[k]=String(v));return b;};
const iconBtn=(label,icon,command,flowId,extra={})=>{const b=btn("",command,flowId,extra);b.classList.add("is-icon");b.title=label;const glyph=el("i","fa-solid "+icon);glyph.setAttribute("aria-hidden","true");b.append(glyph);return b;};
const control=(type,value,options=[],aria="")=>{const input=el(type);if(type==="select")for(const [v,l] of options){const o=el("option","",l);o.value=v;input.append(o);}if(type==="checkbox")input.checked=!!value;else input.value=String(value??"");if(aria)input.setAttribute("aria-label",aria);return input;};
const field=(label,input,scope,id,key,extra={})=>{const wrap=el("label","nexus-interaction-field");if(label)wrap.append(el("span","",label));bind(input,scope,id,key,extra);wrap.append(input);return wrap;};
const events=[["click","Clique com botão esquerdo"],["doubleClick","Duplo clique"],["rightClick","Clique com botão direito"],["middleClick","Clique do meio"],["pointerDown","Pressionar botão"],["pointerUp","Soltar botão"],["hold","Segurar"],["hover","Passar o cursor"],["change","Alterar valor"],["submit","Enviar formulário"],["focus","Receber foco"],["blur","Perder foco"],["keyDown","Atalho personalizado"],["keyUp","Atalho personalizado (ao soltar)"],["interact","Interação encadeada"]];
const actions=[["roll","Rolagem"],["calculate","Calcular"],["update","Atualizar propriedade"],["open","Abrir"],["toggle","Alternar componente"],["interact","Interagir com componente"],["execute","Executar operação"]];
const operators=[["equals","Igual a"],["notEquals","Diferente de"],["greaterThan","Maior que"],["greaterOrEqual","Maior ou igual"],["lessThan","Menor que"],["lessOrEqual","Menor ou igual"],["contains","Contém"],["isEmpty","Está vazio"],["isNotEmpty","Não está vazio"]];
const buildActionConfig=(parent,flow,action,index,components)=>{
 const add=(label,key,value,opts=null)=>{const isFormula=key==="formula";const input=control(opts?"select":isFormula?"textarea":"input",value,opts??[],label);if(isFormula){input.dataset.rollFormulaInput="";input.rows=1;input.dataset.interactionAutogrow="";}else if(!opts)input.dataset.interactionPropertyInput="";const wrapped=field(isFormula?"":label,input,"action",flow.id,"config."+key,{actionIndex:index});parent.append(wrapped);if(key==="value"){input.dataset.interactionMediaInput="";const preview=el("div","nexus-data-media-preview");preview.dataset.interactionMediaPreview="";renderInteractionMediaPreview(preview,value);parent.append(preview);}};
 if(action.type==="roll"){if(action.config.mode==="skill")add("Perícia","skillKey",action.config.skillKey??"athletics",NEXUS_SKILLS.map(x=>[x.key,x.name]));else add("Fórmula","formula",action.config.formula??"1d20");}
 if(action.type==="calculate"){add("Fórmula","formula",action.config.formula??"");add("Salvar resultado em","targetPath",action.config.targetPath??"");}
 if(action.type==="update"){add("Propriedade","path",action.config.path??"");add("Operação","operation",action.config.operation??"set",[["set","Definir"],["add","Somar"],["subtract","Subtrair"]]);add("Valor","value",action.config.value??"0");}
 if(["open","toggle","interact"].includes(action.type)){add("Componente de destino","targetId",action.config.targetId??"",[["","Selecione"],...components.filter(x=>x.id!==flow.componentId).map(x=>[x.id,x.customLabel||x.type||x.id])]);if(action.type==="interact")add("Evento de destino","event",action.config.event??"interact",events);if(action.type==="open")add("UUID do documento (opcional)","uuid",action.config.uuid??"");}
 if(action.type==="execute"){add("Operação","operation",action.config.operation??"refresh-sheet",[["refresh-sheet","Atualizar ficha"],["notify","Notificação"]]);if(action.config.operation==="notify")add("Mensagem","message",action.config.message??"");}
};
const collectInteractionPropertyPaths=actor=>{
 const paths=new Set(["name","identity.level","identity.lineage","identity.legacy","resources.pv.value","resources.pv.max","resources.pm.value","resources.pm.max","resources.pe.value","resources.pe.max","combat.defense","combat.movement","combat.desl","combat.ddr","combat.mb","attributes.body","attributes.mind","attributes.soul"]);
 const walk=(value,prefix="",depth=0)=>{if(!value||typeof value!=="object"||depth>6)return;for(const [key,child] of Object.entries(value)){if(["__proto__","prototype","constructor"].includes(key))continue;const path=prefix?prefix+"."+key:key;if(["number","string","boolean"].includes(typeof child))paths.add(path);else if(child&&typeof child==="object"){if(Object.hasOwn(child,"value"))paths.add(path+".value");if(Object.hasOwn(child,"max"))paths.add(path+".max");walk(child,path,depth+1);}}};
 walk(actor?.system??{});return [...paths].filter(p=>/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(p)).sort((a,b)=>a.localeCompare(b,"pt-BR"));
};
/**
 * Detects duplicate NEXUS keyboard shortcuts in the current Canvas.
 * keyDown and keyUp are treated as separate phases; legacy modifier data remains supported.
 */
export function findInteractionShortcutConflicts(components = [], sourceComponentId, sourceFlowId, sourceTriggerId, sourceTrigger) {
  if (!sourceTrigger || !["keyDown", "keyUp"].includes(sourceTrigger.event) || !String(sourceTrigger.key ?? "").trim()) return [];
  const sourceComponent = (Array.isArray(components) ? components : []).find(item => String(item?.id) === String(sourceComponentId));
  const sourceFlow = getComponentInteractions(sourceComponent).find(flow => flow.id === sourceFlowId);
  if (sourceFlow && (!sourceFlow.enabled || !sourceFlow.actions.some(action => action.enabled))) return [];
  const key = String(sourceTrigger.key).toLocaleLowerCase();
  const modifiers = normalizeModifiers(sourceTrigger.modifiers).join("+");
  const candidates = Array.isArray(components) ? components : [];
  const conflicts = [];
  const seen = new Set();
  for (const candidate of candidates) {
    if (!candidate?.id) continue;
    for (const flow of getComponentInteractions(candidate)) {
      if (!flow.enabled || !flow.actions.some(action => action.enabled)) continue;
      for (const trigger of flow.triggers) {
        if (String(candidate.id) === String(sourceComponentId) &&
            flow.id === sourceFlowId && trigger.id === sourceTriggerId) continue;
        if (trigger.event !== sourceTrigger.event ||
            String(trigger.key ?? "").toLocaleLowerCase() !== key ||
            normalizeModifiers(trigger.modifiers).join("+") !== modifiers) continue;
        const identity = [candidate.id, flow.id, trigger.id].join(":");
        if (seen.has(identity)) continue;
        seen.add(identity);
        const label = String(candidate.customLabel || candidate.text || candidate.name || candidate.type || "Componente").trim();
        conflicts.push({ componentId: String(candidate.id), componentLabel: label, flowName: flow.name || "Fluxo sem nome", event: trigger.event });
      }
    }
  }
  return conflicts;
}
/**
 * Collects shortcut collisions for every keyboard trigger in one behavior.
 * Each entry represents one local trigger and its conflicting destinations.
 */
export function getInteractionFlowShortcutConflicts(components = [], componentId, flow) {
  if (!flow?.enabled || !Array.isArray(flow.actions) || !flow.actions.some(action => action.enabled)) return [];
  const triggers = Array.isArray(flow.triggers) ? flow.triggers : [];
  return triggers.flatMap(trigger => {
    const conflicts = findInteractionShortcutConflicts(components, componentId, flow.id, trigger.id, trigger);
    return conflicts.length ? [{ triggerId: trigger.id, event: trigger.event, key: trigger.key, modifiers: normalizeModifiers(trigger.modifiers), conflicts }] : [];
  });
}
/**
 * Returns compact, non-executing counts for the behavior card overview.
 */
export function getInteractionFlowSummary(flow) {
  const triggers = Array.isArray(flow?.triggers) ? flow.triggers : [];
  const conditions = Array.isArray(flow?.conditions) ? flow.conditions : [];
  const actions = Array.isArray(flow?.actions) ? flow.actions : [];
  const configuredConditions = conditions.filter(condition =>
    String(condition?.expression ?? "").trim() ||
    String(condition?.path ?? "").trim() ||
    String(condition?.value ?? "").trim()
  );
  return {
    triggerCount: triggers.length,
    conditionCount: configuredConditions.length,
    actionCount: actions.length
  };
}
/**
 * Reports objectively incomplete flow configuration without executing expressions.
 */
export function getInteractionFlowIssues(flow) {
  const issues = [];
  const triggers = Array.isArray(flow?.triggers) ? flow.triggers : [];
  const conditions = Array.isArray(flow?.conditions) ? flow.conditions : [];
  const actionsList = Array.isArray(flow?.actions) ? flow.actions : [];
  if (!triggers.length) issues.push("Adicione ao menos um gatilho para iniciar o comportamento.");
  for (const trigger of triggers) {
    if (["keyDown", "keyUp"].includes(trigger?.event) && !String(trigger?.key ?? "").trim()) {
      issues.push("Defina a tecla do gatilho de teclado."); break;
    }
  }
  if (!actionsList.length) issues.push("Adicione ao menos uma ação para o comportamento executar.");
  for (const [index, condition] of conditions.entries()) {
    const expression = String(condition?.expression ?? "").trim();
    const rawPath = String(condition?.path ?? "").trim();
    const path = safePath(rawPath);
    const value = String(condition?.value ?? "").trim();
    if (!expression && (rawPath || value)) {
      const operator = INTERACTION_OPERATORS.includes(condition?.operator) ? condition.operator : "equals";
      if (!path) issues.push("Regra " + (index + 1) + ": informe uma propriedade válida.");
      else if (!["isEmpty", "isNotEmpty"].includes(operator) && !value)
        issues.push("Regra " + (index + 1) + ": informe o valor esperado ou remova a regra.");
    }
  }
  for (const [index, action] of actionsList.entries()) {
    if (action?.enabled === false) continue;
    const config = action?.config && typeof action.config === "object" ? action.config : {};
    const prefix = "Ação " + (index + 1) + ": ";
    if (action?.type === "roll") {
      if (config.mode === "skill" && !String(config.skillKey ?? "").trim()) issues.push(prefix + "selecione uma perícia.");
      else if (config.mode !== "skill" && !String(config.formula ?? "").trim()) issues.push(prefix + "informe a fórmula da rolagem.");
    } else if (action?.type === "calculate") {
      if (!String(config.formula ?? "").trim()) issues.push(prefix + "informe a fórmula do cálculo.");
    } else if (action?.type === "update") {
      if (!safePath(config.path)) issues.push(prefix + "selecione uma propriedade de destino válida.");
      if (!["set", "add", "subtract"].includes(config.operation)) issues.push(prefix + "selecione uma operação válida.");
      if (config.value === undefined || config.value === null || String(config.value).trim() === "") issues.push(prefix + "informe o valor da atualização.");
    } else if (["toggle", "interact"].includes(action?.type)) {
      if (!String(config.targetId ?? "").trim()) issues.push(prefix + "selecione o componente de destino.");
    } else if (action?.type === "open") {
      if (!String(config.targetId ?? "").trim() && !String(config.uuid ?? "").trim()) issues.push(prefix + "selecione um componente ou informe um UUID de documento.");
    } else if (action?.type === "execute") {
      if (!["refresh-sheet", "notify"].includes(config.operation)) issues.push(prefix + "selecione uma operação válida.");
      else if (config.operation === "notify" && !String(config.message ?? "").trim()) issues.push(prefix + "escreva a mensagem da notificação.");
    }
  }
  return [...new Set(issues)];
}
/**
 * Consolidates existing static diagnostics into one behavior-card integrity state.
 * Disabled flows retain their diagnostics, but their visible state remains disabled.
 */
export function getInteractionFlowIntegrity(components = [], componentId, flow) {
  const issues = getInteractionFlowIssues(flow);
  const shortcutConflicts = getInteractionFlowShortcutConflicts(components, componentId, flow);
  const enabled = Boolean(flow?.enabled);
  return {
    state: !enabled ? "Desativado" : (issues.length || shortcutConflicts.length ? "Revisar" : "Regular"),
    enabled,
    issues,
    shortcutConflicts,
    issueCount: issues.length,
    shortcutConflictCount: shortcutConflicts.length
  };
}
export function renderInteractionEditor(container,component,components=[],library=[],actor=null){
 if(!container)return;
 container.classList.add("nexus-interaction-editor");
 const flows=getComponentInteractions(component);
 const componentId=String(component.id??"");
 const sameComponent=container.dataset.componentId===componentId;
 const previousExpanded=new Set(sameComponent?String(container.dataset.expandedInteractionIds??"").split(",").filter(Boolean):[]);
 const previousActive=sameComponent?(container.dataset.activeInteractionId??""):"";
 const activeId=flows.some(flow=>flow.id===previousActive)?previousActive:(flows[0]?.id??"");
 const shortcutConflictsByFlow=new Map(flows.map(flow=>[flow.id,getInteractionFlowShortcutConflicts(components,componentId,flow)]));
 if((!sameComponent || container.dataset.hasExpandedInteractionState!=="true") && activeId)previousExpanded.add(activeId);
 container.dataset.componentId=componentId;
 container.dataset.hasExpandedInteractionState="true";
 container.dataset.activeInteractionId=activeId;
 container.replaceChildren();

 const propertyListId="nexus-interaction-properties-"+String(component.id??"component").replace(/[^a-zA-Z0-9_-]/g,"-");
 const propertyList=el("datalist");
 propertyList.id=propertyListId;
 for(const path of collectInteractionPropertyPaths(actor)){
   const option=el("option");option.value=path;propertyList.append(option);
 }
 container.append(propertyList);

 const flowbar=el("div","nexus-interaction-flowbar");
 const flowCount=el("span","nexus-interaction-count",flows.length ? (flows.length+" "+(flows.length===1?"comportamento":"comportamentos")) : "Nenhum comportamento");
 const flowTools=el("div","nexus-interaction-flow-tools");
 const addFlowButton=btn("Adicionar comportamento","add-flow","",{componentId:String(component.id??"")});
 addFlowButton.classList.add("nexus-interaction-add-flow");
  addFlowButton.prepend(el("i","fa-solid fa-plus"));
  addFlowButton.setAttribute("title","Criar um novo comportamento");
 addFlowButton.title="Adicionar comportamento";
 addFlowButton.setAttribute("aria-label","Adicionar comportamento");
 flowTools.append(addFlowButton);
 if(library.length){
   const select=control("select","",[["","Inserir salvo…"],...library.map(item=>[item.id,item.name])],"Comportamento salvo");
   select.dataset.interactionLibrarySelect="";
   const insertSaved=btn("Inserir","add-library-flow","",{componentId:String(component.id??"")});
    insertSaved.classList.add("nexus-interaction-insert-saved");
    flowTools.append(select,insertSaved);
 }
 flowbar.append(flowCount,flowTools);
 container.append(flowbar);

 if(flows.length){
   const search=el("input","nexus-interaction-search");
   search.type="search";
   search.placeholder="Buscar comportamentos…";
   search.setAttribute("aria-label","Buscar comportamentos por nome, gatilho ou ação");
   search.value=String(container.dataset.interactionSearchQuery??"");
   const searchStatus=el("p","nexus-interaction-search-status");
   searchStatus.setAttribute("aria-live","polite");
   const applySearch=()=>{
     const query=search.value.trim().toLocaleLowerCase("pt-BR");
     container.dataset.interactionSearchQuery=search.value;
     let matches=0;
     for(const card of panels.querySelectorAll("[data-interaction-flow-panel]")){
       const flow=flows.find(item=>item.id===card.dataset.interactionFlowPanel);
       const shortcutConflicts=shortcutConflictsByFlow.get(flow?.id)??[];
       const conflictTerms=shortcutConflicts.flatMap(entry=>entry.conflicts.flatMap(item=>[item.componentLabel,item.flowName]));
       const searchable=[flow?.name,...(flow?.triggers??[]).map(item=>eventLabels.get(item.event)??item.event),
         ...(flow?.actions??[]).flatMap(item=>[item.name,actionLabels.get(item.type)??item.type]),
         shortcutConflicts.length?"atalho conflito conflitos":"",...conflictTerms]
         .filter(Boolean).join(" ").toLocaleLowerCase("pt-BR");
       const match=!query||searchable.includes(query);
       card.hidden=!match;
       if(match)matches++;
     }
     searchStatus.hidden=!query;
     searchStatus.textContent=query?matches+" de "+flows.length+" comportamentos encontrados":"";
   };
   search.addEventListener("input",applySearch);
   search.addEventListener("search",applySearch);
   search.addEventListener("keydown",event=>{
     if(event.key==="Escape"&&search.value){search.value="";applySearch();search.blur();}
   });
   const searchWrap=el("div","nexus-interaction-search-wrap");
   searchWrap.append(search,searchStatus);
   container.append(searchWrap);
 }
 if(!flows.length){
   const empty=el("div","nexus-interaction-empty-state");
   empty.append(el("strong","","Nenhum comportamento configurado"));
   empty.append(el("p","","Crie um comportamento, escolha como ele começa e defina o que deve executar."));
    empty.append(btn("Criar primeiro comportamento","add-flow","",{componentId:String(component.id??"")}));
   container.append(empty);
   return;
 }

 const panels=el("div","nexus-interaction-flows");
 const eventLabels=new Map(events);
 const actionLabels=new Map(actions);
 for(const flow of flows){
   const panel=el("details","nexus-interaction-flow");
   panel.dataset.interactionId=flow.id;
   panel.dataset.interactionFlowPanel=flow.id;
   panel.open=previousExpanded.has(flow.id);
   panel.addEventListener("toggle",()=>{
     const expanded=new Set(String(container.dataset.expandedInteractionIds??"").split(",").filter(Boolean));
     if(panel.open)expanded.add(flow.id);else expanded.delete(flow.id);
     container.dataset.expandedInteractionIds=[...expanded].join(",");
   });

   const summary=el("summary","nexus-interaction-flow-summary");
   const summaryMain=el("span","nexus-interaction-flow-summary-main");
   const summaryName=el("strong","nexus-interaction-flow-name",flow.name||"Novo comportamento");
   const summaryMeta=el("small","nexus-interaction-flow-meta");
   const flowSummary=getInteractionFlowSummary(flow);
   summaryMeta.textContent=[
     flowSummary.triggerCount+" "+(flowSummary.triggerCount===1?"gatilho":"gatilhos"),
     flowSummary.conditionCount+" "+(flowSummary.conditionCount===1?"condição":"condições"),
     flowSummary.actionCount+" "+(flowSummary.actionCount===1?"ação":"ações")
   ].join(" · ");
   summaryMeta.setAttribute("aria-label",summaryMeta.textContent);
   summaryMain.append(summaryName,summaryMeta);
   const integrity=getInteractionFlowIntegrity(components,componentId,flow);
   const flowIssues=integrity.issues;
   const shortcutConflicts=integrity.shortcutConflicts;
   const summaryState=el("span","nexus-interaction-flow-state",integrity.state);
   summaryState.classList.toggle("is-disabled",!integrity.enabled);
   summaryState.classList.toggle("has-issues",integrity.enabled && integrity.state==="Revisar");
   summaryState.classList.toggle("is-regular",integrity.state==="Regular");
   const integrityDetails=[];
   if(integrity.issueCount)integrityDetails.push(integrity.issueCount+" pendência(s) de configuração");
   if(integrity.shortcutConflictCount)integrityDetails.push(integrity.shortcutConflictCount+" conflito(s) de atalho");
   const integrityLabel=integrity.enabled
     ? integrity.state+(integrityDetails.length?": "+integrityDetails.join("; "):" — sem pendências")
     : "Desativado"+(integrityDetails.length?": "+integrityDetails.join("; "):"");
   summaryState.title=integrityLabel;
   summaryState.setAttribute("aria-label",integrityLabel);
   if(shortcutConflicts.length){
     const conflictSummary=el("span","nexus-interaction-shortcut-summary");
     conflictSummary.setAttribute("role","status");
     const conflictNames=shortcutConflicts.flatMap(entry=>(entry.conflicts??[]).map(conflict=>[conflict.componentLabel,conflict.flowName].filter(Boolean).join(" — ")));
     conflictSummary.textContent="Atalho em conflito com "+(conflictNames.join(", ")||"outro comportamento ativo");
     summaryMain.append(conflictSummary);
   }
   summary.append(summaryMain,summaryState);
   panel.append(summary);
   if(flowIssues.length){
     const issueBox=el("div","nexus-interaction-flow-issues");
     issueBox.setAttribute("role","status");
     const issueList=el("ul");
     issueList.append(el("li","","Configuração incompleta"));
     for(const message of flowIssues)issueList.append(el("li","",message));
     issueBox.append(issueList);
     panel.append(issueBox);
   }

   const flowContent=el("div","nexus-interaction-flow-content");
   const flowHead=el("div","nexus-interaction-flow-heading");
   const nameInput=control("input",flow.name??"Novo comportamento",[],"Nome do comportamento");
   nameInput.maxLength=60;
   nameInput.classList.add("nexus-interaction-flow-name-input");
   bind(nameInput,"flow",flow.id,"name");
   const enabled=control("checkbox",flow.enabled!==false,[],"Ativar comportamento");
   enabled.dataset.interactionScope="flow";enabled.dataset.interactionField="enabled";enabled.dataset.interactionId=flow.id;
   enabled.dataset.componentId=String(component.id??"");
   const enabledLabel=el("label","nexus-interaction-flow-enabled");
   enabledLabel.append(enabled,el("span","","Ativo"));
   const flowActions=el("div","nexus-interaction-flow-card-tools");
   flowActions.append(iconBtn("Salvar na biblioteca","fa-bookmark","save-flow",flow.id),iconBtn("Duplicar comportamento","fa-copy","duplicate-flow",flow.id),iconBtn("Excluir comportamento","fa-trash","remove-flow",flow.id));
   flowHead.append(nameInput,enabledLabel,flowActions);
   flowContent.append(flowHead);

   const triggerGroup=el("section","nexus-interaction-group nexus-interaction-trigger-group");
   const triggerHead=el("div","nexus-interaction-group-heading");
   triggerHead.append(el("h6","","Iniciar"));
   const addTrigger=btn("+ Adicionar","add-trigger",flow.id);addTrigger.title="Adicionar forma de iniciar";
   triggerHead.append(addTrigger);triggerGroup.append(triggerHead);
   for(const [index,trigger] of flow.triggers.entries()){
     const row=el("div","nexus-interaction-trigger-row");
     const eventSelect=control("select",trigger.event,events,"Iniciar ao");
     const eventField=field("",eventSelect,"trigger",flow.id,"event",{triggerIndex:index});
     eventField.classList.add("nexus-interaction-trigger-event");
     const duration=control("number",trigger.durationMs??600,[],"Duração mínima em milissegundos");
     duration.min="100";duration.max="5000";duration.step="50";
     const durationField=field("Tempo (ms)",duration,"trigger",flow.id,"durationMs",{triggerIndex:index});
     durationField.classList.add("nexus-interaction-trigger-duration");durationField.hidden=trigger.event!=="hold";
     const keyLabel=String(trigger.key??"");
     const modifiers=normalizeModifiers(trigger.modifiers).map(value=>({ctrl:"Ctrl",shift:"Shift",alt:"Alt",meta:"Meta"}[value]));
     const captureLabel=keyLabel?[...modifiers,keyLabel===" "?"Espaço":keyLabel].join(" + "):"Definir atalho…";
     const capture=btn(captureLabel,"capture-key",flow.id,{triggerIndex:index});
     capture.dataset.interactionScope="trigger";capture.dataset.interactionField="key";capture.dataset.capturedKey=trigger.key??"";
     capture.dataset.capturedModifiers=normalizeModifiers(trigger.modifiers).join("+");
     capture.title=trigger.key?"Alterar atalho":"Definir combinação de teclas";
     capture.hidden=!["keyDown","keyUp"].includes(trigger.event);
     capture.classList.add("nexus-interaction-keycap");
     capture.replaceChildren(el("span","nexus-interaction-keycap-label",captureLabel));
     capture.setAttribute("aria-label",captureLabel);
     const keyField=el("div","nexus-interaction-trigger-key");keyField.append(capture);keyField.hidden=capture.hidden;
     const tools=el("div","nexus-interaction-trigger-tools");
     const clearKey=iconBtn("Limpar atalho","fa-xmark","clear-key",flow.id,{triggerIndex:index});clearKey.hidden=!trigger.key;
     tools.append(clearKey,iconBtn("Remover","fa-trash","remove-trigger",flow.id,{triggerIndex:index}));
     row.append(eventField,durationField,keyField,tools);
     const conflicts=findInteractionShortcutConflicts(components,component.id,flow.id,trigger.id,trigger);
     if(conflicts.length)row.append(el("small","nexus-interaction-shortcut-conflict","Atalho em conflito com: "+conflicts.map(item=>item.componentLabel+" — "+item.flowName).join(", ")));
     triggerGroup.append(row);
   }
   flowContent.append(triggerGroup);

   const ruleGroup=el("section","nexus-interaction-group nexus-interaction-condition-group");
   const ruleHead=el("div","nexus-interaction-group-heading");
   ruleHead.append(el("h6","","Regras adicionais"));
   ruleHead.append(btn("+ Regra","add-condition",flow.id));
   ruleGroup.append(ruleHead);
   if(flow.conditions.length>1){
     const join=control("select",flow.conditionJoin, [["all","Todas devem corresponder"],["any","Qualquer uma corresponde"]],"Combinação das regras");
     ruleGroup.append(field("Aplicar",join,"flow",flow.id,"conditionJoin"));
   }
   for(const [index,condition] of flow.conditions.entries()){
     const row=el("div","nexus-interaction-condition-row");
     const parsed=(()=>{
       const expression=String(condition.expression??"").trim();
       const match=expression.match(/^@?([a-zA-Z0-9_.-]+)\s*(==|!=|>=|<=|>|<)\s*(.+)$/);
       if(!match)return null;
       const opMap={"==":"equals","!=":"notEquals",">":"greaterThan",">=":"greaterOrEqual","<":"lessThan","<=":"lessOrEqual"};
       let value=match[3].trim();
       try{value=JSON.parse(value);}catch{}
       return {path:match[1],operator:opMap[match[2]]??"equals",value:String(value)};
     })();
     const pathValue=condition.path||parsed?.path||"";
     const operatorValue=condition.path?condition.operator:(parsed?.operator??condition.operator);
     const conditionValue=condition.path?condition.value:(parsed?.value??condition.value);
     const pathInput=control("input",pathValue,[],"Propriedade a verificar");
     pathInput.placeholder="Nome da propriedade";
     pathInput.setAttribute("list",propertyListId);
     const pathField=field("",pathInput,"condition",flow.id,"path",{conditionIndex:index});
     pathField.classList.add("nexus-interaction-condition-property");
     const operator=control("select",operatorValue,operators,"Comparação");
     const operatorField=field("",operator,"condition",flow.id,"operator",{conditionIndex:index});
     operatorField.classList.add("nexus-interaction-condition-operator");
     const valueInput=control("input",conditionValue,[],"Valor esperado");
     valueInput.placeholder="Valor";
     const valueField=field("",valueInput,"condition",flow.id,"value",{conditionIndex:index});
     valueField.classList.add("nexus-interaction-condition-value");
     const remove=iconBtn("Remover regra","fa-trash","remove-condition",flow.id,{conditionIndex:index});
     row.append(pathField,operatorField,valueField,remove);
     if(condition.expression&&!parsed&&!condition.path){
       const advanced=el("details","nexus-interaction-condition-advanced");
       advanced.append(el("summary","","Expressão"));
       const expression=control("textarea",condition.expression,[],"Expressão avançada");
       expression.rows=2;expression.dataset.interactionAutogrow="";
       advanced.append(field("",expression,"condition",flow.id,"expression",{conditionIndex:index}));
       row.append(advanced);
     }
     ruleGroup.append(row);
   }
   flowContent.append(ruleGroup);

   const actionGroup=el("section","nexus-interaction-group nexus-interaction-actions");
   const actionHead=el("div","nexus-interaction-group-heading");
   actionHead.append(el("h6","","Executar"));
   actionHead.append(btn("+ Adicionar","add-action",flow.id));
   actionGroup.append(actionHead);
   actionGroup.append(el("p","nexus-interaction-sequence-hint","As ações são executadas de cima para baixo. Use as setas para alterar a ordem."));
   const sequence=el("ol","nexus-interaction-action-sequence");
   sequence.setAttribute("aria-label","Sequência de ações");
   for(const [index,action] of flow.actions.entries()){
     const item=el("li","nexus-interaction-action-step");
     const card=el("article","nexus-interaction-action");
     const head=el("div","nexus-interaction-action-head");
     const order=el("span","nexus-interaction-action-order","Etapa "+String(index+1));
     const actionTitle=control("input",action.name||(actionLabels.get(action.type)??"Ação"),[],"Nome da ação");
     actionTitle.className="nexus-interaction-action-title";
     bind(actionTitle,"action",flow.id,"name",{actionIndex:index});
     const type=control("select",action.type,actions,"Tipo");
     type.classList.add("nexus-interaction-action-type");
     bind(type,"action",flow.id,"type",{actionIndex:index});
     const tools=el("div","nexus-interaction-action-tools");
     const up=iconBtn("Mover para cima","fa-arrow-up","move-action",flow.id,{actionIndex:index,direction:-1});
     const down=iconBtn("Mover para baixo","fa-arrow-down","move-action",flow.id,{actionIndex:index,direction:1});
     up.disabled=index===0;down.disabled=index===flow.actions.length-1;
     tools.append(up,down,iconBtn("Remover","fa-trash","remove-action",flow.id,{actionIndex:index}));
     head.append(order,actionTitle,type,tools);card.append(head);
     const active=control("checkbox",action.enabled!==false,[],"Ativar ação");
     active.dataset.interactionScope="action";active.dataset.interactionField="enabled";active.dataset.interactionId=flow.id;
     active.dataset.actionIndex=String(index);active.dataset.componentId=String(component.id??"");
     const activeLabel=el("label","nexus-interaction-action-active");activeLabel.append(active,el("span","","Ativa"));card.append(activeLabel);
     const config=el("fieldset","nexus-interaction-action-config");
     config.append(el("legend","","Parâmetros da ação"));
     buildActionConfig(config,{...flow,componentId:component.id},action,index,components);
     for(const input of config.querySelectorAll("[data-interaction-field]")){
       if(["config.path","config.targetPath"].includes(input.dataset.interactionField))input.setAttribute("list",propertyListId);
     }
     card.append(config);item.append(card);sequence.append(item);
   }
   actionGroup.append(sequence);
   flowContent.append(actionGroup);

   const advanced=el("details","nexus-interaction-execution");
   advanced.append(el("summary","","Opções de execução"));
   const error=control("select",flow.execution.onError,[["stop","Interromper"],["continue","Continuar"]],"Se uma ação falhar");
   advanced.append(field("Falha em uma ação",error,"flow",flow.id,"onError"));
   flowContent.append(advanced);

   panel.append(flowContent);
   panels.append(panel);
 }
 container.append(panels);
 const activeSearch=container.querySelector(".nexus-interaction-search");
 if(activeSearch?.value)activeSearch.dispatchEvent(new Event("input"));
 for(const area of container.querySelectorAll("[data-interaction-autogrow]")){
   const lineHeight=Number.parseFloat(getComputedStyle(area).lineHeight)||18,maxHeight=lineHeight*5+14;
   area.style.height="auto";area.style.height=Math.min(area.scrollHeight,maxHeight)+"px";
   area.style.overflowY=area.scrollHeight>maxHeight?"auto":"hidden";
 }
}
export function renderInteractionMediaPreview(container, rawValue) {
  if (!container) return;
  container.replaceChildren();
  const source = String(rawValue ?? "").trim();
  const clean = source.split(/[?#]/)[0].toLowerCase();
  const dataType = source.match(/^data:(image|audio|video)\//i)?.[1]?.toLowerCase();
  const image = dataType === "image" || /\.(?:png|jpe?g|gif|apng|webp|avif|svg|bmp|tiff?|ico|heic|heif|jxl)$/i.test(clean);
  const audio = dataType === "audio" || /\.(?:mp3|ogg|wav|m4a|aac|flac|opus)$/i.test(clean);
  const video = dataType === "video" || /\.(?:mp4|webm|ogv|mov|m4v|mkv|avi|mpeg|mpg|3gp)$/i.test(clean);
  const safeProtocol = /^(https?:\/\/|data:(?:image|audio|video)\/)/i.test(source);
  const safeRelative = !/^[a-z][a-z0-9+.-]*:/i.test(source) && !/[{}]/.test(source);
  if (!source || !(image || audio || video) || !(safeProtocol || safeRelative)) { container.hidden = true; return; }
  const media = document.createElement(image ? "img" : audio ? "audio" : "video");
  media.className = "nexus-data-media-preview-content";
  if (image) { media.alt = "Prévia da mídia"; media.loading = "lazy"; }
  else { media.controls = true; media.preload = "metadata"; }
  media.src = source;
  container.append(media);
  container.hidden = false;
}
export function renderPropertyPresentationEditor(container, component, propertyPath = "") {
  if (!container) return;
  const config = normalizeComponentRepresentation(component?.propertyPresentation ?? component?.representation);
  const selectedPath = safePath(propertyPath || component?.dataPath || config.sourcePath);
  config.sourcePath = selectedPath;
  container.replaceChildren();
  container.dataset.componentId = String(component?.id ?? "");

  // Keep the empty editor intentionally minimal: adding a rule is the only
  // action needed before its condition and output fields become relevant.
  if (config.rules.length) {
    const rules = document.createElement("div");
    rules.className = "nexus-property-presentation-rules";
    config.rules.forEach((rule, index) => {
      const row = document.createElement("article"); row.className = "nexus-property-presentation-rule";
      const head = document.createElement("div"); head.className = "nexus-property-presentation-rule-head";
      const name = document.createElement("input");
      name.type = "text"; name.className = "nexus-property-presentation-rule-name";
      name.value = rule.name; name.maxLength = 60; name.setAttribute("aria-label", "Nome da regra");
      name.dataset.interactionScope = "propertyPresentationRule"; name.dataset.interactionField = "name";
      name.dataset.ruleIndex = String(index); name.dataset.componentId = String(component?.id ?? "");
      const controls = document.createElement("div"); controls.className = "nexus-property-presentation-rule-controls";
      const moveUp = document.createElement("button"); moveUp.type = "button"; moveUp.className = "nexus-icon-button"; moveUp.textContent = "↑"; moveUp.title = "Mover regra para cima"; moveUp.setAttribute("aria-label", moveUp.title); moveUp.disabled = index === 0;
      moveUp.dataset.interactionAction = "move-property-rule"; moveUp.dataset.direction = "-1"; moveUp.dataset.componentId = String(component?.id ?? ""); moveUp.dataset.ruleIndex = String(index);
      const moveDown = document.createElement("button"); moveDown.type = "button"; moveDown.className = "nexus-icon-button"; moveDown.textContent = "↓"; moveDown.title = "Mover regra para baixo"; moveDown.setAttribute("aria-label", moveDown.title); moveDown.disabled = index === config.rules.length - 1;
      moveDown.dataset.interactionAction = "move-property-rule"; moveDown.dataset.direction = "1"; moveDown.dataset.componentId = String(component?.id ?? ""); moveDown.dataset.ruleIndex = String(index);
      const remove = document.createElement("button"); remove.type = "button"; remove.className = "nexus-icon-button"; remove.textContent = "×"; remove.title = "Remover regra"; remove.setAttribute("aria-label", remove.title);
      remove.dataset.interactionAction = "remove-property-rule"; remove.dataset.componentId = String(component?.id ?? ""); remove.dataset.ruleIndex = String(index);
      controls.append(moveUp, moveDown, remove); head.append(name, controls);
      const condition = document.createElement("input"); condition.type = "text"; condition.className = "nexus-property-presentation-condition";
      condition.value = rule.condition; condition.setAttribute("aria-label", "Condição da regra");
      condition.dataset.interactionScope = "propertyPresentationRule"; condition.dataset.interactionField = "condition";
      condition.dataset.ruleIndex = String(index); condition.dataset.componentId = String(component?.id ?? "");
      const conditionField = document.createElement("label"); conditionField.className = "nexus-property-presentation-field";
      conditionField.append(document.createTextNode("Condição"), condition);
      const content = document.createElement("textarea"); content.rows = 2; content.value = rule.content || (rule.output ? "{{" + rule.output + "}}" : "");
      content.setAttribute("aria-label", "Conteúdo exibido"); content.dataset.interactionScope = "propertyPresentationRule";
      content.dataset.interactionField = "content"; content.dataset.ruleIndex = String(index); content.dataset.componentId = String(component?.id ?? "");
      const contentField = document.createElement("label"); contentField.className = "nexus-property-presentation-field";
      contentField.append(document.createTextNode("Valor / conteúdo exibido"), content);
      content.dataset.interactionMediaInput = "";
      const mediaPreview = document.createElement("div"); mediaPreview.className = "nexus-data-media-preview"; mediaPreview.dataset.interactionMediaPreview = "";
      renderInteractionMediaPreview(mediaPreview, content.value);
      row.append(head, conditionField, contentField, mediaPreview); rules.append(row);
    });
    container.append(rules);
  }

  const add = document.createElement("button");
  add.type = "button";
  add.className = "nexus-property-presentation-add";
  add.textContent = "＋ Adicionar regra";
  add.dataset.interactionAction = "add-property-rule";
  add.dataset.componentId = String(component?.id ?? "");
  add.dataset.sourcePath = selectedPath;
  container.append(add);
}
