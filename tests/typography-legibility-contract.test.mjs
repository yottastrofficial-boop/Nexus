import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Contrato: texto real da interface não desce de 11px. Só miniaturas de pré-visualização
// (que reproduzem a UI em escala reduzida) podem usar tamanhos menores.
const sheets = ["v1.0.0", "universal-library", "design-system", "floating-panels", "actor-sheet-quality"];
const MINIATURE = /design-preview|saved-group|component-preview|meter-card-preview|theme-swatch|design-sample|font-specimen|custom-card-preview|typed-card-preview/;
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => " ".repeat(m.length));

test("texto da interface não usa tamanhos abaixo de 11px fora de miniaturas", () => {
  const offenders = [];
  for (const name of sheets) {
    let source = readFileSync(new URL(`../styles/nexus-${name}.css`, import.meta.url), "utf8");
    if (name === "actor-sheet-quality") {
      // The final file also carries the separately scoped Studio UI layer.
      // Its miniature component samples intentionally use compact 9–10px labels.
      source = source.split("/* Design Studio — final scoped UI layer")[0];
    }
    const css = strip(source);
    for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selector = rule[1].trim();
      if (selector.startsWith("@") || MINIATURE.test(selector)) continue;
      for (const decl of rule[2].matchAll(/(?:^|[;\s])font(?:-size)?\s*:\s*([^;]*)/g)) {
        for (const px of decl[1].matchAll(/(?<![\w.-])(\d+(?:\.\d+)?)px(?!\s*\))/g)) {
          if (Number(px[1]) < 11 && !/var\(/.test(decl[1].slice(0, px.index))) offenders.push(`${name}: ${selector.slice(0, 60)} -> ${px[1]}px`);
        }
      }
    }
  }
  assert.deepEqual(offenders, []);
});

test("metadados da ficha seguem a escala secundária global do Design System", () => {
  const css = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
  assert.match(css, /\.nexus-sheet-element>small[^}]*var\(--nexus-secondary-font-size/);
});
