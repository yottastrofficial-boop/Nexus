// Garante que o layout estrutural da Biblioteca tenha um único dono na cascata.
// Causa raiz original (1.0.0.255–258): várias camadas declaravam grid-template-columns /
// grid-column para os mesmos elementos; a última carregada vencia (coluna única) enquanto
// outra posicionava filhos em 3 colunas, criando trilhas implícitas e esmagando a área central.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync(new URL("../system.json", import.meta.url), "utf8"));
const MARKER = "NEXUS Library — AUTHORITATIVE EXPLORER LAYOUT";
const TARGETS = ["nexus-library-panel", "nexus-library-shell", "nexus-library-body", "nexus-library-workspace",
  "nexus-library-section-tabs", "nexus-library-section-panel", "nexus-library-main", "nexus-library-details",
  "nexus-library-sidebar-resizer", "nexus-library-inspector-resizer", "nexus-library-operation-footer"];
const STRUCTURAL = /^(display|grid-template-columns|grid-template-rows|grid-column|grid-row|grid-area|grid-auto-[a-z]+)$/;

const stripComments = s => s.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " "));
function rules(source) {
  const out = []; const s = stripComments(source);
  let i = 0, depth = 0, start = 0, atStack = [];
  const heads = [];
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (c === "{") { heads.push({ head: s.slice(start, k).trim(), open: k }); start = k + 1; }
    else if (c === "}") {
      const h = heads.pop();
      const body = s.slice(h.open + 1, k);
      if (!h.head.startsWith("@") && !/\{/.test(body)) {
        out.push({ head: h.head, body, line: s.slice(0, h.open).split("\n").length,
          at: heads.map(x => x.head).filter(x => x.startsWith("@")).join(" ") });
      }
      start = k + 1;
    } else if (c === ";" && heads.length === 0) start = k + 1;
  }
  return out;
}
const lastCompound = sel => sel.trim().split(/[\s>+~]+/).pop();
const declsOf = body => [...body.matchAll(/([\w-]+)\s*:\s*([^;]+);?/g)].map(m => [m[1].trim(), m[2].trim()]);

const violations = []; let authoritativeRules = [];
for (const file of manifest.styles) {
  const source = readFileSync(new URL("../" + file, import.meta.url), "utf8");
  const markerAt = source.indexOf(MARKER);
  const markerLine = markerAt >= 0 ? source.slice(0, markerAt).split("\n").length : Infinity;
  for (const r of rules(source)) {
    const owned = file.endsWith("nexus-universal-library.css") && r.line >= markerLine;
    if (owned) { authoritativeRules.push(r); continue; }
    for (const sel of r.head.split(",")) {
      const compound = lastCompound(sel);
      const hit = TARGETS.find(t => new RegExp("\\." + t + "(?![\\w-])").test(compound));
      for (const [prop] of declsOf(r.body)) {
        const containerTarget = /library-(panel|shell|body|workspace)(?![\w-])/.test(compound) || /resizer/.test(compound);
        const isDisplay = prop === "display";
        if (hit && STRUCTURAL.test(prop) && (containerTarget || !/^grid-template-/.test(prop)) && !(isDisplay && (/\[hidden\]/.test(sel) || !containerTarget)))
          violations.push(`${file}:${r.line} ${sel.trim()} declara ${prop}`);
        if (/^--nexus-library-(navigation|inspector|sidebar)-width$/.test(prop))
          violations.push(`${file}:${r.line} declara ${prop} fora do bloco autoritativo`);
      }
    }
  }
}
assert.ok(authoritativeRules.length > 10, "O bloco autoritativo do layout da Biblioteca deve existir.");
assert.deepEqual(violations, [], "Layout estrutural da Biblioteca deve ter um único dono:\n" + violations.join("\n"));

const matching = (sel, at = "") => authoritativeRules.filter(r => r.head.split(",").some(x => x.trim().endsWith(sel)) && r.at === at);
const find = (sel, at = "") => ({ body: matching(sel, at).map(r => r.body).join(";") });
const prop = (rule, name) => declsOf(rule.body).find(([p]) => p === name)?.[1];
assert.match(prop(find(".nexus-library-body"), "grid-template-columns"), /^var\(--nexus-library-navigation-width\) 6px minmax\(0, 1fr\)$/);
assert.match(prop(find(".nexus-library-workspace"), "grid-template-columns"), /^minmax\(0, 1fr\) 6px var\(--nexus-library-inspector-width\)$/);
assert.equal(prop(find(".nexus-library-application"), "--nexus-library-navigation-width"), "200px");
assert.equal(prop(find(".nexus-library-application"), "--nexus-library-inspector-width"), "200px");
assert.equal(prop(find(".nexus-library-details"), "grid-column"), "3");
assert.equal(prop(find(".nexus-library-main"), "grid-column"), "1");
assert.notEqual(prop(find(".nexus-library-sidebar-resizer"), "display"), "none", "Divisores devem estar visíveis no desktop.");
// Camadas responsivas por largura do próprio painel (container query), não da viewport.
assert.ok(authoritativeRules.some(r => /@container nexus-library \(max-width: 759px\)/.test(r.at)));
assert.ok(authoritativeRules.some(r => /@container nexus-library \(max-width: 559px\)/.test(r.at)));
// Soma mínima das colunas laterais no desktop deixa a área central com espaço positivo.
const minDesktopPanel = 760, nav = 200, insp = 200, resizers = 12;
assert.ok(minDesktopPanel - nav - insp - resizers >= 340, "Área central precisa de ≥340px no menor painel de 3 colunas.");

console.log("NEXUS Library layout cascade ownership: OK");
