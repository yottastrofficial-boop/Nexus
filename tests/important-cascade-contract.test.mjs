import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Contrato: uma declaração `!important` não pode ser anulada por outra `!important` de mesmo
// seletor e mesma propriedade, no nível raiz, em folha posterior ou mais abaixo. Esse tipo de
// declaração nunca é aplicada e mascara o valor efetivo (ex.: largura 900px x 1120px da Biblioteca).
const ORDER = ["v1.0.0", "universal-library", "design-system", "floating-panels", "library-final-overrides", "actor-sheet-quality"];
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => " ".repeat(m.length));

const collect = () => {
  const seen = new Map();
  const dead = [];
  ORDER.forEach((name) => {
    const css = strip(readFileSync(new URL(`../styles/nexus-${name}.css`, import.meta.url), "utf8"));
    let depth = 0, start = 0;
    const rules = [];
    for (let i = 0; i < css.length; i += 1) {
      const ch = css[i];
      if (ch === "{") { if (depth === 0) { rules.push({ head: css.slice(start, i).trim(), bodyStart: i + 1 }); } depth += 1; }
      else if (ch === "}") { depth -= 1; if (depth === 0) { rules[rules.length - 1].body = css.slice(rules[rules.length - 1].bodyStart, i); start = i + 1; } }
    }
    for (const rule of rules) {
      if (rule.head.startsWith("@") || !rule.body || rule.body.includes("{")) continue;
      const selector = rule.head.replace(/\s+/g, " ");
      for (const decl of rule.body.split(";")) {
        if (!decl.includes("!important")) continue;
        const prop = decl.split(":")[0].trim();
        const key = `${selector}\u0000${prop}`;
        const id = `${name}:${rule.bodyStart}`;
        if (seen.has(key) && seen.get(key).id !== id) dead.push({ name: seen.get(key).name, selector: selector.slice(0, 80), prop, by: name });
        seen.set(key, { name, id });
      }
    }
  });
  return dead;
};

test("nenhuma declaração !important é anulada por outra de mesmo seletor e propriedade", () => {
  const dead = collect();
  const allowed = new Set(["html.nexus-design-system #chat-log .message-content\u0000background"]);
  const unexpected = dead.filter((d) => !allowed.has(`${d.selector}\u0000${d.prop}`));
  assert.deepEqual(unexpected.map((d) => `${d.name}→${d.by}: ${d.selector} { ${d.prop} }`), []);
});
