import { getSheetUIComponent } from "./sheet-ui-components.js";
const C={buttons:".nexus-design-surface :is(button,.button,.ui-control,.control-tool)",panels:".nexus-design-surface :is(.nexus-panel-window,.nexus-tool-panel,.nexus-sidebar,.nexus-sidebar-right,.nexus-side-section,.nexus-library-panel)",containers:".nexus-design-surface :is(.nexus-component:not(.is-group-member),.nexus-sheet-element,.nexus-library-card)",highlights:'.nexus-design-surface :is(.is-selected,.is-active,.active,[aria-selected="true"],[aria-pressed="true"])',fields:'.nexus-design-surface :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]),select,textarea)'};

const S={":scope":"",":scope:hover":":hover",":scope:focus-visible":":focus-visible",":scope:active":":active",":scope.is-active":".is-active"};
const P=new Set("color background background-color border border-color border-width border-style border-radius box-shadow text-shadow outline outline-color outline-width outline-style outline-offset font-family font-size font-weight font-style letter-spacing line-height text-transform padding padding-inline padding-block margin margin-inline margin-block gap display width min-width max-width height min-height max-height flex flex-basis flex-grow flex-shrink flex-direction flex-wrap align-items align-self justify-content justify-self grid-template-columns grid-template-rows place-items text-align white-space word-break overflow-wrap cursor accent-color object-fit aspect-ratio vertical-align opacity filter backdrop-filter transform transform-origin transition transition-property transition-duration transition-timing-function transition-delay animation animation-name animation-duration animation-timing-function animation-delay animation-iteration-count animation-direction animation-fill-mode".split(" "));
const A=new Set(["nexus-pulse","nexus-float","nexus-glow"]),BAD=/url\s*\(|expression\s*\(|javascript\s*:|@import|@font-face|behavior\s*:|-moz-binding|<|>|\\|!important/i;
function decls(s){const out=[];for(const raw of s.split(";")){const x=raw.trim();if(!x)continue;const i=x.indexOf(":");if(i<1)return {ok:false,error:"Declaração inválida. Use propriedade: valor;"};const p=x.slice(0,i).trim().toLowerCase(),v=x.slice(i+1).trim();if(!P.has(p)&&!/^--nexus-user-[a-z0-9-]{1,40}$/.test(p))return {ok:false,error:"Propriedade não permitida: "+p};if(!v||v.length>180||BAD.test(v)||/[{};]/.test(v))return {ok:false,error:"Valor CSS inválido em "+p};if(p==="animation-name"&&!A.has(v))return {ok:false,error:"Use nexus-pulse, nexus-float ou nexus-glow."};out.push(p+": "+v);}return {ok:true,out};}
export function validateDesignCss(source){const css=String(source??"");if(css.length>4000)return {valid:false,css:"",error:"Limite de 4.000 caracteres por elemento."};if(BAD.test(css))return {valid:false,css:"",error:"URLs, imports, código executável e regras globais não são permitidos."};const clean=css.replace(/\/\*[\s\S]*?\*\//g,"").trim();if(!clean)return {valid:true,css:"",error:""};const re=/([^{}]+)\{([^{}]*)\}/g;let m,pos=0,blocks=[];while((m=re.exec(clean))){if(clean.slice(pos,m.index).trim())return {valid:false,css:"",error:"Estrutura inválida. Use apenas blocos :scope."};const sel=m[1].trim();if(!Object.hasOwn(S,sel))return {valid:false,css:"",error:"Seletor não permitido: "+sel};const parsed=decls(m[2]);if(!parsed.ok)return {valid:false,css:"",error:parsed.error};if(parsed.out.length)blocks.push(sel+" {\n  "+parsed.out.join(";\n  ")+";\n}");pos=re.lastIndex;}if(clean.slice(pos).trim()||!blocks.length)return {valid:false,css:"",error:"CSS incompleto. Use :scope { ... }."};return {valid:true,css:blocks.join("\n\n"),error:""};}
const CANVAS_COMPONENT='html.nexus-design-system .nexus-design-surface .nexus-sheet .nexus-canvas .nexus-component:not(.is-group-member):not(:has(.nexus-token-subcanvas))';
const CANVAS_STATE_EXCLUSIONS=':not(.is-selected):not(.is-active):not(.active):not([aria-selected="true"]):not([aria-pressed="true"])';
const CANVAS_CONTACT_SIDES=[
  ["nexus-component-touching-top","border-top-color"],
  ["nexus-component-touching-right","border-right-color"],
  ["nexus-component-touching-bottom","border-bottom-color"],
  ["nexus-component-touching-left","border-left-color"],
  ["nexus-component-contact-cut-top","border-top-color"],
  ["nexus-component-contact-cut-right","border-right-color"],
  ["nexus-component-contact-cut-bottom","border-bottom-color"],
  ["nexus-component-contact-cut-left","border-left-color"]
];
const CANVAS_CORNER_EXCLUSIONS=':not(.nexus-component-corner-square-tl):not(.nexus-component-corner-square-tr):not(.nexus-component-corner-square-br):not(.nexus-component-corner-square-bl)';
function buildCanvasContainerOverrides(css){
  const out=[];
  const re=/([^{}]+)\{([^{}]*)\}/g;
  let match;
  while((match=re.exec(css))){
    const suffix=S[match[1].trim()];
    if(suffix===undefined)continue;
    const parsed=decls(match[2]);
    if(!parsed.ok)continue;
    for(const declaration of parsed.out){
      const property=declaration.slice(0,declaration.indexOf(":"));
      let selector=CANVAS_COMPONENT+CANVAS_STATE_EXCLUSIONS+suffix;
      if(property==="background"||property==="background-color")selector+=':not([style*="--nexus-component-bg"])';
      if(property==="border"||property==="border-color")selector+=':not([style*="--nexus-component-border"])';
      if(property==="border-radius")selector+=':not([style*="--nexus-component-radius"])'+CANVAS_CORNER_EXCLUSIONS;
      out.push(selector+" { "+declaration+" !important; }");
      if(property==="border-color"){
        const value=declaration.slice(declaration.indexOf(":")+1).trim();
        out.push(selector+" { --nexus-component-border: "+value+" !important; }");
      }
      if(property==="border"||property==="border-color"){
        const contactSelector=CANVAS_COMPONENT+CANVAS_STATE_EXCLUSIONS+suffix;
        for(const [contactClass,sideProperty] of CANVAS_CONTACT_SIDES){
          out.push(contactSelector+"."+contactClass+" { "+sideProperty+": transparent !important; }");
        }
      }
      // Group frames and their member cards are part of the same visual
      // container system, but retain their own explicit per-element tokens.
      const groupTargets = [
        'html.nexus-design-system .nexus-design-surface .nexus-sheet .nexus-canvas .nexus-group-surface',
        'html.nexus-design-system .nexus-design-surface .nexus-sheet .nexus-canvas .nexus-component.is-group-member:not(.nexus-token-subcanvas)'
      ];
      for (let groupSelector of groupTargets) {
        groupSelector += CANVAS_STATE_EXCLUSIONS + suffix;
        const isGroupFrame = groupSelector.includes(".nexus-group-surface");
        if(!isGroupFrame && (property==="background"||property==="background-color")) groupSelector += ':not([style*="--nexus-component-bg"])';
        if(!isGroupFrame && (property==="border"||property==="border-color")) groupSelector += ':not([style*="--nexus-component-border"])';
        if(!isGroupFrame && property==="border-radius") groupSelector += ':not([style*="--nexus-component-radius"])'+CANVAS_CORNER_EXCLUSIONS;
        if(isGroupFrame && property==="border-radius") groupSelector += CANVAS_CORNER_EXCLUSIONS;
        out.push(groupSelector+" { "+declaration+" !important; }");
        if(property==="border-color"){
          const value=declaration.slice(declaration.indexOf(":")+1).trim();
          out.push(groupSelector+" { --nexus-group-border: "+value+" !important; --nexus-component-border: "+value+" !important; }");
        }
      }
    }
  }
  return out;
}
export function buildDesignCustomCss(raw={}){
  const out=[];
  for(const [cat,base] of Object.entries(C)){
    const v=validateDesignCss(raw?.[cat]);
    if(!v.valid||!v.css)continue;
    const re=/([^{}]+)\{([^{}]*)\}/g;
    let m;
    while((m=re.exec(v.css)))out.push(base+S[m[1].trim()]+" { "+m[2].trim().replace(/\n/g," ")+" }");
    if(cat==="containers")out.push(...buildCanvasContainerOverrides(v.css));
  }
  for(const n of A){
    if(!out.some(x=>new RegExp("animation-name:\\s*"+n).test(x)))continue;
    if(n==="nexus-pulse")out.push("@keyframes nexus-pulse {0%,100%{opacity:1}50%{opacity:.72}}");
    if(n==="nexus-float")out.push("@keyframes nexus-float {0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}");
    if(n==="nexus-glow")out.push("@keyframes nexus-glow {0%,100%{filter:drop-shadow(0 0 0 transparent)}50%{filter:drop-shadow(0 0 5px currentColor)}}");
  }
  return out.join("\n");
}


// Component-level CSS uses a separate selector grammar. The component
// registry supplies the only valid slot names; user CSS cannot escape the
// component root or target another component, the Foundry host, or the page.
const SHEET_COMPONENT_STYLE_STATES = new Set(["idle", "open", "closed", "checked", "unchecked", "selected", "disabled", "invalid", "loading", "pressed", "expanded", "collapsed", "readonly", "busy", "empty"]);

function parseSheetComponentCss(type, source) {
  const definition = getSheetUIComponent(type);
  if (!definition) return { valid: false, css: "", error: "Componente desconhecido." };
  if (definition.renderer !== "catalog") return { valid: false, css: "", error: "Este componente usa um renderizador legado e não aceita CSS individual do catálogo." };
  const css = String(source ?? "");
  if (css.length > 12000) return { valid: false, css: "", error: "Limite de 12.000 caracteres por componente." };
  if (BAD.test(css)) return { valid: false, css: "", error: "URLs, imports, código executável e regras globais não são permitidos." };
  const clean = css.trim();
  if (!clean) return { valid: true, css: "", error: "" };
  const slotNames = new Set(definition.slots);
  const re = /([^{}]+)\{([^{}]*)\}/g;
  const blocks = [];
  let match, position = 0;
  while ((match = re.exec(clean))) {
    if (clean.slice(position, match.index).trim()) return { valid: false, css: "", error: "Estrutura CSS inválida." };
    const selector = match[1].trim();
    let validSelector = false;
    const rootMatch = selector.match(/^:scope(?::(hover|focus-visible|active))?(\.is-active)?(?::state\(([a-z-]+)\))?(?::variant\((standard|outlined|filled|soft|ghost)\))?(?::size\((small|medium|large)\))?$/);
    if (rootMatch && (!rootMatch[3] || SHEET_COMPONENT_STYLE_STATES.has(rootMatch[3]))) validSelector = true;
    const slotMatch = selector.match(/^:slot\(([a-z0-9-]+)\)(?::(hover|focus-visible|active))?(?::state\(([a-z-]+)\))?(?::variant\((standard|outlined|filled|soft|ghost)\))?(?::size\((small|medium|large)\))?$/);
    if (slotMatch && slotNames.has(slotMatch[1]) && (!slotMatch[3] || SHEET_COMPONENT_STYLE_STATES.has(slotMatch[3]))) validSelector = true;
    if (!validSelector) return { valid: false, css: "", error: "Seletor, estado ou slot não permitido: " + selector };
    const parsed = decls(match[2]);
    if (!parsed.ok) return { valid: false, css: "", error: parsed.error };
    if (parsed.out.length) blocks.push(selector + " {\n  " + parsed.out.join(";\n  ") + ";\n}");
    position = re.lastIndex;
  }
  if (clean.slice(position).trim() || !blocks.length) return { valid: false, css: "", error: "CSS incompleto. Use :scope { ... } ou :slot(nome) { ... }." };
  return { valid: true, css: blocks.join("\n\n"), error: "" };
}

export function validateSheetUIComponentCss(type, source) {
  return parseSheetComponentCss(type, source);
}

function compileSheetComponentCss(css, root) {
  const output = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let match;
  while ((match = re.exec(css))) {
    const selector = match[1].trim();
    let target = root;
    if (selector.startsWith(":slot(")) {
      const slotMatch = selector.match(/^:slot\(([a-z0-9-]+)\)(?::(hover|focus-visible|active))?(?::state\(([a-z-]+)\))?(?::variant\((standard|outlined|filled|soft|ghost)\))?(?::size\((small|medium|large)\))?$/);
      if (!slotMatch) continue;
      target += ' [data-nexus-ui-slot="' + slotMatch[1] + '"]';
      if (slotMatch[2]) target += ":" + slotMatch[2];
      if (slotMatch[3]) target += '[data-state="' + slotMatch[3] + '"]';
      if (slotMatch[4]) target += '[data-variant="' + slotMatch[4] + '"]';
      if (slotMatch[5]) target += '[data-size="' + slotMatch[5] + '"]';
    } else {
      const rootMatch = selector.match(/^:scope(?::(hover|focus-visible|active))?(\.is-active)?(?::state\(([a-z-]+)\))?(?::variant\((standard|outlined|filled|soft|ghost)\))?(?::size\((small|medium|large)\))?$/);
      if (!rootMatch) continue;
      if (rootMatch[1]) target += ":" + rootMatch[1];
      if (rootMatch[2]) target += rootMatch[2];
      if (rootMatch[3]) target += '[data-state="' + rootMatch[3] + '"]';
      if (rootMatch[4]) target += '[data-variant="' + rootMatch[4] + '"]';
      if (rootMatch[5]) target += '[data-size="' + rootMatch[5] + '"]';
    }
    output.push(target + " { " + match[2].trim().replace(/\n/g, " ") + " }");
  }
  return output;
}

export function buildSheetUIComponentCss(componentStyles = {}, _componentOptions = {}) {
  // Keep the second argument for compatibility with existing callers. Variant/size
  // selectors are emitted for every supported state; instance overrides decide which apply.
  const output = [];
  for (const [type, source] of Object.entries(componentStyles ?? {})) {
    const definition = getSheetUIComponent(type);
    if (!definition || definition.renderer !== "catalog") continue;
    const validated = parseSheetComponentCss(type, source);
    if (!validated.valid || !validated.css) continue;
    const root = ':is(html.nexus-design-system .nexus-design-surface .nexus-sheet,html.nexus-design-system .nexus-design-studio.nexus-design-surface) .nexus-ui-component[data-nexus-ui-type="' + type + '"]';
    output.push(...compileSheetComponentCss(validated.css, root));
  }
  return output.join("\n");
}

export function buildSheetUIInstanceCss(components = [], scopeId = "") {
  const scope = String(scopeId);
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(scope) || !Array.isArray(components)) return "";
  const output = [];
  for (const component of components) {
    const type = String(component?.type ?? "");
    const id = String(component?.id ?? "");
    const definition = getSheetUIComponent(type);
    if (!definition || definition.renderer !== "catalog" || !/^[a-zA-Z0-9_-]{1,80}$/.test(id)) continue;
    const source = component?.ui?.appearance?.customCss;
    if (typeof source !== "string" || !source.trim()) continue;
    const validated = parseSheetComponentCss(type, source);
    if (!validated.valid || !validated.css) continue;
    const root = '[data-nexus-sheet-ui-scope="' + scope + '"] .nexus-component[data-id="' + id + '"].nexus-ui-component[data-nexus-ui-type="' + type + '"]';
    output.push(...compileSheetComponentCss(validated.css, root));
  }
  return output.join("\n");
}
