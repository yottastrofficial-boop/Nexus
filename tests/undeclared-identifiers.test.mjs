import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

// Identificadores inexistentes só falham em tempo de execução (ReferenceError). Este teste
// analisa o escopo de cada módulo da ficha e aponta arquivo e linha. Usa o acorn embutido no
// Node (`--expose-internals`), sem dependências. Se o Node não expuser o acorn, o teste FALHA
// (a verificação não é opcional; o CI usa Node 22, onde ele existe). Quem precisar pular de
// propósito em outra versão do Node define NEXUS_SKIP_IDENTIFIER_CHECK=1: aí o teste é
// registrado como "skipped" com o motivo explícito.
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

const optOut = process.env.NEXUS_SKIP_IDENTIFIER_CHECK === "1";
const analyzerUnavailable = t => {
  if (optOut) return t.skip("Verificação de identificadores pulada de propósito (NEXUS_SKIP_IDENTIFIER_CHECK=1).");
  assert.fail(`O acorn embutido não está acessível neste Node (${process.version}). A verificação de identificadores é obrigatória; `
    + "use um Node com `--expose-internals` compatível ou defina NEXUS_SKIP_IDENTIFIER_CHECK=1 para pular conscientemente.");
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
    { id: "ok-arguments-newtarget-importmeta", code: "export function F() { return [arguments.length, new.target, import.meta.url]; }" },
    { id: "ok-import-dinamico-e-classe-com-campos", code: "export class A { #p = 1; static s = 2; x = this.#p; static { A.s; } load() { return import('./x.js'); } }" },
    { id: "ok-escopo-de-parametros-padrao", code: "export const f = (a, b = a, c = () => a + b) => c();" },
    { id: "ok-atribuicao-por-destructuring", code: "export function f(o) { let a, b; ({ a, b: [b] } = o); return a; }" },
    { id: "ok-funcao-em-bloco-e-var-elevada", code: "export function f() { { function g() {} g(); } if (1) { var x = 2; } return x; }" },
    { id: "ok-nomes-em-strings-e-regex", code: "export const r = /naoDeclarado/.test('naoDeclarado');" },
    { id: "erro-referencia", code: "export function f() {\n  return naoDeclarado + 1;\n}" },
    { id: "erro-dentro-de-callback", code: "export function f(items) {\n  return items.map(item => item + prefixo);\n}" },
    { id: "erro-escopo-de-bloco", code: "export function f() {\n  { const interno = 1; }\n  return interno;\n}" },
    { id: "erro-atribuicao", code: "export function f() {\n  semDeclarar = 1;\n}" },
    { id: "erro-incremento", code: "export function f() {\n  contador++;\n}" },
    { id: "erro-atribuicao-composta", code: "export function f() {\n  total += 1;\n}" },
    { id: "erro-heranca", code: "export class A extends Base {}" },
    { id: "erro-chave-computada-e-atalho", code: "export const o = { [chave]: 1,\n  semDeclarar };" },
    { id: "erro-template", code: "export const f = () => `${semDeclarar}`;" },
    { id: "erro-uso-de-funcao-nao-importada", code: "import { a } from './a.js';\nexport const f = () => a(translate(1));" }
  ];
  const results = analyze(cases);
  if (!results) return analyzerUnavailable(t);
  const byId = Object.fromEntries(results.map(result => [result.id, result]));
  for (const { id } of cases.filter(item => item.id.startsWith("ok-"))) assert.deepEqual(byId[id].problems, [], id);
  assert.deepEqual(names(byId["erro-referencia"].problems), ["naoDeclarado@2"]);
  assert.deepEqual(names(byId["erro-dentro-de-callback"].problems), ["prefixo@2"]);
  assert.deepEqual(names(byId["erro-escopo-de-bloco"].problems), ["interno@3"]);
  assert.deepEqual(names(byId["erro-atribuicao"].problems), ["semDeclarar@2"]);
  assert.deepEqual(names(byId["erro-uso-de-funcao-nao-importada"].problems), ["translate@2"]);
  assert.deepEqual(names(byId["erro-incremento"].problems), ["contador@2"]);
  assert.deepEqual(names(byId["erro-atribuicao-composta"].problems), ["total@2"]);
  assert.deepEqual(names(byId["erro-heranca"].problems), ["Base@1"]);
  assert.deepEqual(names(byId["erro-chave-computada-e-atalho"].problems), ["chave@1", "semDeclarar@2"]);
  assert.deepEqual(names(byId["erro-template"].problems), ["semDeclarar@1"]);
});

const listScripts = dir => readdirSync(dir).sort().flatMap(name => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? listScripts(path) : name.endsWith(".js") ? [path] : [];
});

test("nenhum módulo JavaScript do sistema (scripts/**) referencia identificadores inexistentes", t => {
  const files = listScripts(join(root, "scripts"));
  const label = path => path.slice(root.length).replaceAll("\\", "/");
  const results = analyze(files.map(path => ({ id: label(path), code: readFileSync(path, "utf8") })));
  if (!results) return analyzerUnavailable(t);
  const failures = results.flatMap(result => result.error
    ? [`${result.id}: não foi possível analisar (${result.error})`]
    : result.problems.map(problem => `${result.id}:${problem.line} — '${problem.name}' não está declarado`));
  assert.deepEqual(failures, [], `Identificadores inexistentes:\n${failures.join("\n")}`);
  assert.equal(results.length, files.length);
  assert.ok(files.length > 100, "a varredura cobre o sistema inteiro, não só a ficha");
});

test("sem --expose-internals o analisador sinaliza indisponibilidade (e a suíte falha em vez de pular)", () => {
  const run = spawnSync(process.execPath, [analyzer], { input: JSON.stringify({ sources: [{ id: "x", code: "export const a = 1;" }] }), encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(JSON.parse(run.stdout).unavailable, true);
});

test("a verificação é parte da suíte: o analisador roda de verdade neste ambiente", t => {
  if (optOut) return t.skip("Opt-out explícito (NEXUS_SKIP_IDENTIFIER_CHECK=1).");
  assert.notEqual(analyze([{ id: "x", code: "export const a = 1;" }]), null, "acorn embutido disponível");
});
