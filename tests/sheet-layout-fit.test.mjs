import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { computeCanvasFitScale, installCanvasFit } from "../scripts/sheets/canvas-fit.js";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const designCss = read("styles/nexus-design-system.css");
const legacyCss = read("styles/nexus-v1.0.0.css");
const template = read("templates/actors/actor-sheet.hbs");
const sheetSource = read("scripts/sheets/actor-sheet-v1.0.0.js");

// --- Fixed logical Canvas ---------------------------------------------------
assert.equal(computeCanvasFitScale({ viewportWidth: 1000, viewportHeight: 1000, canvasWidth: 800, canvasHeight: 800 }), 1);
assert.equal(computeCanvasFitScale({ viewportWidth: 780, viewportHeight: 700, canvasWidth: 800, canvasHeight: 800 }), 1, "A viewport menor deve gerar rolagem, não escala.");
assert.equal(computeCanvasFitScale({ viewportWidth: 10, viewportHeight: 10, canvasWidth: 800, canvasHeight: 800 }), 1);
assert.equal(computeCanvasFitScale({ viewportWidth: 0, viewportHeight: 700, canvasWidth: 800, canvasHeight: 800 }), 1);
const values = {};
const canvas = { style: { setProperty: (key, value) => { values[key] = value; } } };
const cleanup = installCanvasFit({ querySelector: selector => selector === ".nexus-canvas" ? canvas : null });
assert.equal(values["--nexus-fit-scale"], "1");
cleanup();
assert.equal(typeof installCanvasFit({ querySelector: () => null }), "function");
assert.match(sheetSource, /position: \{ width: 816, height: 874 \}/);
assert.match(sheetSource, /window: \{ resizable: false \}/);
assert.match(sheetSource, /layout\.width = 800;\s*layout\.height = 800;/);
assert.match(template, /data-layout-width="800" data-layout-height="800"[\s\S]*?style="width:800px;height:800px;/);
assert.match(designCss, /\.nexus-sheet \.nexus-canvas-scroll\s*\{[^}]*padding:\s*0 !important[^}]*overflow:\s*auto !important/);
assert.match(designCss, /nexus-canvas[\s\S]*?width:800px!important[\s\S]*?height:800px!important[\s\S]*?transform:none!important/);

// --- Grid: each mode has exactly one workspace column ------------------------
const rules = css => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(match => ({ selector: match[1].trim(), body: match[2] }));
for (const [name, css] of [["design", designCss], ["legacy", legacyCss]]) {
  for (const rule of rules(css)) {
    if (!/\.nexus-workspace(?![-\w])/.test(rule.selector) || /nexus-workspace-clean/.test(rule.selector)) continue;
    if (!/\[data-mode="(play|config)"\]|\.nexus-sheet \.nexus-workspace\s*$/.test(rule.selector) && !/^html\.nexus-design-system \.nexus-sheet \.nexus-workspace$/.test(rule.selector)) continue;
    const columns = rule.body.match(/grid-template-columns:\s*([^;]+);/)?.[1] ?? "";
    assert.doesNotMatch(columns, /\d+px/, `${name}: modo padrão/configuração não pode reservar coluna lateral (${rule.selector})`);
  }
}
assert.doesNotMatch(template, /class="[^"]*nexus-sidebar-right/, "O modelo não possui trilho lateral permanente");

// --- Native sidebar container must stay unpainted ---------------------------
for (const [name, css] of [["design", designCss], ["legacy", legacyCss]]) {
  for (const rule of rules(css)) {
    const parts = rule.selector.split(",").map(part => part.trim());
    const paintsContainer = parts.some(part => /#sidebar$/.test(part) || /#sidebar \.sidebar-tabs$/.test(part) || /#sidebar-tabs$/.test(part) && false);
    if (!paintsContainer) continue;
    assert.doesNotMatch(rule.body, /(^|;|\s)(background|background-color|box-shadow|border-radius|overflow|display|width|position)\s*:/, `${name}: #sidebar (contêiner das abas flutuantes) não pode receber fundo/geometria (${rule.selector})`);
  }
}
console.log("NEXUS sheet layout fit and native sidebar container contract: OK");
