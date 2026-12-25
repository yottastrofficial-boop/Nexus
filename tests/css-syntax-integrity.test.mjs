import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

// Um caractere solto (aspas, chave) faz o navegador descartar TODO o CSS seguinte sem erro visível.
// Este teste faz uma varredura léxica de cada folha de estilo: comentários, strings, chaves e parênteses.
function scan(css) {
  const problems = [];
  let depth = 0, paren = 0, line = 1, i = 0;
  const stack = [];
  while (i < css.length) {
    const c = css[i], n = css[i + 1];
    if (c === "/" && n === "*") { const end = css.indexOf("*/", i + 2); if (end < 0) { problems.push(`comentário não fechado (linha ${line})`); break; } line += css.slice(i, end).split("\n").length - 1; i = end + 2; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < css.length && css[j] !== c && css[j] !== "\n") j += css[j] === "\\" ? 2 : 1;
      if (css[j] !== c) { problems.push(`string não fechada na linha ${line}: ${css.slice(i, i + 40).split("\n")[0]}`); i = j; continue; }
      i = j + 1; continue;
    }
    if (c === "\n") line++;
    if (c === "{") { depth++; stack.push(line); }
    else if (c === "}") { depth--; stack.pop(); if (depth < 0) { problems.push(`'}' sobrando na linha ${line}`); depth = 0; } }
    else if (c === "(") paren++;
    else if (c === ")") { paren--; if (paren < 0) { problems.push(`')' sobrando na linha ${line}`); paren = 0; } }
    else if (c === ";" && paren > 0) problems.push(`';' dentro de parênteses na linha ${line}`);
    i++;
  }
  if (depth !== 0) problems.push(`${depth} bloco(s) não fechado(s); último aberto perto da linha ${stack.at(-1)}`);
  if (paren !== 0) problems.push(`parênteses desbalanceados (${paren})`);
  return problems;
}

for (const file of readdirSync(new URL("../styles/", import.meta.url)).filter(name => name.endsWith(".css"))) {
  test(`styles/${file} não tem aspas, chaves ou parênteses soltos`, () => {
    assert.deepEqual(scan(readFileSync(new URL(`../styles/${file}`, import.meta.url), "utf8")), []);
  });
}

test("a varredura detecta o defeito que quebrou o Estúdio (aspas solta antes de um seletor)", () => {
  assert.ok(scan(":is(\n  .a\n') :is(.b) button {\n  color: red;\n}\n.c { color: blue; }").length > 0);
  assert.deepEqual(scan(".a{content:'}'} .b{color:red}"), []);
});
