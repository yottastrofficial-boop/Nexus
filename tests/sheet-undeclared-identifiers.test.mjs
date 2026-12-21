import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

// Identificadores inexistentes só falham em tempo de execução (ReferenceError). Este teste
// analisa o escopo de cada módulo da ficha e aponta arquivo e linha. Usa o acorn embutido no
// Node (`--expose-internals`), sem dependências; se o Node não o expuser, o teste é pulado e
// isso aparece no relatório da suíte.
const root = fileURLToPath(new URL("../", import.meta.url));
const analyzer = fileURLToPath(new URL("./helpers/undeclared-identifiers.mjs", import.meta.url));

const analyze = sources => {
  const run = spawnSync(process.execPath, ["--expose-internals", analyzer], {
    input: JSON.stringify({ sources }), encoding: "utf8", maxBuffer: 64 * 1024 * 1024
  });
  assert.equal(run.status, 0, run.stderr);
  const output = JSON.parse(run.stdout);
  return output.unavailable ? null : output.results;
};

const names = problems => problems.map(problem => `${problem.name}@${problem.line}`);

test("o analisador entende escopo: reconhece declarações legítimas e aponta nomes inexistentes", t => {
  const cases = [
    { id: "ok-parametros-e-padroes", code: "export const f = (a, { b, c: [d] }, e = a + 1, ...rest) => a + b + d + e + rest.length;" },
    { id: "ok-var-hoisting-e-funcao", code: "export function f() { use(); var x = 1; function use() { return x; } }" },
    { id: "ok-let-const-class-import", code: "import { a } from './a.js'; const b = 1; class C extends a { m() { return b + C.name; } } export { C };" },
    { id: "ok-catch-for-label", code: "export function f(list) { outer: for (const item of list) { try { item(); } catch (error) { console.log(error); continue outer; } } for (let i = 0; i < 2; i++) i; }" },
    { id: "ok-chaves-de-objeto-e-membros", code: "const value = 1; export const o = { key: value, value, ['k' + value]: 2, other: o?.key.nested };" },
    { id: "ok-typeof-seguro", code: "export const f = () => typeof naoExiste === 'undefined';" },
    { id: "ok-globais", code: "export const f = () => [Math.max(1), document.body, foundry.utils, new HTMLDivElement(), globalThis];" },
    { id: "ok-funcao-nomeada-recursiva", code: "export const f = function fatorial(n) { return n ? n * fatorial(n - 1) : 1; };" },
    { id: "erro-referencia", code: "export function f() {\n  return naoDeclarado + 1;\n}" },
    { id: "erro-dentro-de-callback", code: "export function f(items) {\n  return items.map(item => item + prefixo);\n}" },
    { id: "erro-escopo-de-bloco", code: "export function f() {\n  { const interno = 1; }\n  return interno;\n}" },
    { id: "erro-atribuicao", code: "export function f() {\n  semDeclarar = 1;\n}" },
    { id: "erro-uso-de-funcao-nao-importada", code: "import { a } from './a.js';\nexport const f = () => a(translate(1));" }
  ];
  const results = analyze(cases);
  if (!results) return t.skip("O Node desta máquina não expõe o acorn embutido (--expose-internals).");
  const byId = Object.fromEntries(results.map(result => [result.id, result]));
  for (const { id } of cases.filter(item => item.id.startsWith("ok-"))) assert.deepEqual(byId[id].problems, [], id);
  assert.deepEqual(names(byId["erro-referencia"].problems), ["naoDeclarado@2"]);
  assert.deepEqual(names(byId["erro-dentro-de-callback"].problems), ["prefixo@2"]);
  assert.deepEqual(names(byId["erro-escopo-de-bloco"].problems), ["interno@3"]);
  assert.deepEqual(names(byId["erro-atribuicao"].problems), ["semDeclarar@2"]);
  assert.deepEqual(names(byId["erro-uso-de-funcao-nao-importada"].problems), ["translate@2"]);
});

test("os módulos JavaScript da ficha não referenciam identificadores inexistentes", t => {
  const dir = join(root, "scripts", "sheets");
  const files = readdirSync(dir).filter(name => name.endsWith(".js")).sort();
  const results = analyze(files.map(name => ({ id: name, code: readFileSync(join(dir, name), "utf8") })));
  if (!results) return t.skip("O Node desta máquina não expõe o acorn embutido (--expose-internals).");
  const failures = results.flatMap(result => result.error
    ? [`${result.id}: não foi possível analisar (${result.error})`]
    : result.problems.map(problem => `scripts/sheets/${result.id}:${problem.line} — '${problem.name}' não está declarado`));
  assert.deepEqual(failures, [], `Identificadores inexistentes na ficha:\n${failures.join("\n")}`);
  assert.equal(results.length, files.length);
});
