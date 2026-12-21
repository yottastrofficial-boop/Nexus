// Detecta referências a identificadores inexistentes (ReferenceError em tempo de execução)
// em módulos ES, sem dependências: usa o acorn que acompanha o Node, exposto por
// `node --expose-internals`. Faz análise de escopo de verdade (var/let/const, funções,
// classes, parâmetros, desestruturação, catch, imports); não procura nomes específicos.
//
// Uso como CLI (lê JSON de stdin: { sources: [{ id, code }] }; escreve JSON em stdout):
//   node --expose-internals tests/helpers/undeclared-identifiers.mjs
import { createRequire } from "node:module";
import vm from "node:vm";

const require = createRequire(import.meta.url);

/** Globais do navegador usados pelos módulos do sistema (além dos de ECMAScript). */
const BROWSER_GLOBALS = [
  "window", "document", "navigator", "location", "history", "screen", "performance", "console",
  "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "structuredClone",
  "requestAnimationFrame", "cancelAnimationFrame", "requestIdleCallback", "cancelIdleCallback",
  "getComputedStyle", "getSelection", "matchMedia", "innerWidth", "innerHeight", "devicePixelRatio",
  "scrollX", "scrollY", "customElements", "localStorage", "sessionStorage", "fetch", "alert", "confirm", "prompt",
  "atob", "btoa", "open", "crypto", "URL", "URLSearchParams", "Blob", "File", "FileReader", "FormData",
  "Headers", "Request", "Response", "Image", "Audio", "TextEncoder", "TextDecoder", "AbortController",
  "AbortSignal", "MutationObserver", "ResizeObserver", "IntersectionObserver", "DOMParser", "DOMRect",
  "DOMPoint", "DOMException", "DocumentFragment", "ShadowRoot", "Element", "Node", "NodeList", "NodeFilter",
  "Range", "Selection", "Text", "Comment", "Attr", "Event", "CustomEvent", "KeyboardEvent", "MouseEvent",
  "PointerEvent", "DragEvent", "FocusEvent", "InputEvent", "ClipboardEvent", "WheelEvent", "DataTransfer",
  "CSS", "CSSStyleSheet", "XMLSerializer", "WebSocket", "BroadcastChannel", "Notification", "ImageData",
  "OffscreenCanvas", "createImageBitmap", "MessageEvent", "ErrorEvent", "ProgressEvent", "Option"
];

/** Globais do Foundry VTT V14 referenciados pelo código da ficha. */
const FOUNDRY_GLOBALS = [
  "foundry", "game", "ui", "canvas", "CONFIG", "CONST", "Hooks", "$", "jQuery", "Actor", "Item", "Token",
  "Scene", "User", "Folder", "ChatMessage", "Roll", "Macro", "fromUuid", "fromUuidSync", "Handlebars",
  "loadTemplates", "renderTemplate", "FilePicker", "TextEditor", "Dialog", "ApplicationV2", "DragDrop",
  // Operadores de atualização (ForcedDeletion/ForcedReplacement). A existência de `_replace` como
  // global está registrada como pendente de confirmação no Foundry real (ver docs/NEXUS_SHEET_JAVASCRIPT_FIXES_2026-12-20.md).
  "_del", "_replace"
];

export const buildGlobalNames = () => {
  const ecmascript = vm.runInNewContext("Object.getOwnPropertyNames(globalThis)");
  const names = new Set([...ecmascript, ...BROWSER_GLOBALS, ...FOUNDRY_GLOBALS]);
  return name => names.has(name) || /^HTML[A-Za-z]*Element$/.test(name) || /^SVG[A-Za-z]*Element$/.test(name);
};

export const loadAcorn = () => {
  try { return require("internal/deps/acorn/acorn/dist/acorn"); } catch { return null; }
};

const SKIP_KEYS = new Set(["type", "start", "end", "loc", "range"]);
const isNode = value => value && typeof value === "object" && typeof value.type === "string";

/** Nomes ligados por um padrão de declaração. */
const patternNames = (node, out = []) => {
  switch (node?.type) {
    case "Identifier": out.push(node.name); break;
    case "ObjectPattern": node.properties.forEach(p => patternNames(p.type === "RestElement" ? p.argument : p.value, out)); break;
    case "ArrayPattern": node.elements.forEach(e => e && patternNames(e, out)); break;
    case "RestElement": patternNames(node.argument, out); break;
    case "AssignmentPattern": patternNames(node.left, out); break;
  }
  return out;
};

/**
 * @param {string} code Código-fonte do módulo ES.
 * @param {{ acorn: object, isGlobal: (name: string) => boolean }} options
 * @returns {{ name: string, line: number }[]}
 */
export function findUndeclaredIdentifiers(code, { acorn, isGlobal }) {
  const ast = acorn.parse(code, { ecmaVersion: "latest", sourceType: "module", locations: true });
  const problems = [];
  const newScope = parent => ({ names: new Set(), parent });
  const isDeclared = (scope, name) => { for (let s = scope; s; s = s.parent) if (s.names.has(name)) return true; return false; };
  const reference = (node, scope) => {
    if (!isDeclared(scope, node.name) && !isGlobal(node.name)) problems.push({ name: node.name, line: node.loc.start.line });
  };

  // `var` sobe até a função; não entra em funções aninhadas.
  const collectVars = (node, target) => {
    if (!isNode(node)) return;
    if (/^Function|^Arrow/.test(node.type)) return;
    if (node.type === "VariableDeclaration" && node.kind === "var") node.declarations.forEach(d => patternNames(d.id).forEach(n => target.names.add(n)));
    for (const key of Object.keys(node)) {
      if (SKIP_KEYS.has(key)) continue;
      const value = node[key];
      if (Array.isArray(value)) value.forEach(child => collectVars(child, target));
      else collectVars(value, target);
    }
  };
  // let/const/class/function/import declarados diretamente em uma lista de instruções.
  const collectLexical = (statements, scope) => {
    for (const raw of statements) {
      const statement = raw?.type === "ExportNamedDeclaration" || raw?.type === "ExportDefaultDeclaration" ? raw.declaration ?? raw : raw;
      if (!statement) continue;
      if (statement.type === "VariableDeclaration" && statement.kind !== "var") statement.declarations.forEach(d => patternNames(d.id).forEach(n => scope.names.add(n)));
      else if ((statement.type === "ClassDeclaration" || statement.type === "FunctionDeclaration") && statement.id) scope.names.add(statement.id.name);
      else if (statement.type === "ImportDeclaration") statement.specifiers.forEach(s => scope.names.add(s.local.name));
    }
  };

  const visitPattern = (node, scope, asReference) => {
    switch (node?.type) {
      case "Identifier": if (asReference) reference(node, scope); break;
      case "ObjectPattern":
        node.properties.forEach(p => {
          if (p.type === "RestElement") return visitPattern(p.argument, scope, asReference);
          if (p.computed) visit(p.key, scope);
          visitPattern(p.value, scope, asReference);
        });
        break;
      case "ArrayPattern": node.elements.forEach(e => e && visitPattern(e, scope, asReference)); break;
      case "RestElement": visitPattern(node.argument, scope, asReference); break;
      case "AssignmentPattern": visitPattern(node.left, scope, asReference); visit(node.right, scope); break;
      default: visit(node, scope);
    }
  };

  const visitFunction = (node, scope) => {
    const inner = newScope(scope);
    if (node.type === "FunctionExpression" && node.id) inner.names.add(node.id.name);
    if (node.type !== "ArrowFunctionExpression") inner.names.add("arguments");
    node.params.forEach(p => patternNames(p).forEach(n => inner.names.add(n)));
    node.params.forEach(p => visitPattern(p, inner, false));
    if (node.body.type === "BlockStatement") {
      collectVars(node.body, inner);
      collectLexical(node.body.body, inner);
      node.body.body.forEach(statement => visit(statement, inner));
    } else visit(node.body, inner);
  };

  const visitClass = (node, scope) => {
    const inner = newScope(scope);
    if (node.id) inner.names.add(node.id.name);
    visit(node.superClass, inner);
    for (const member of node.body.body) {
      if (member.type === "StaticBlock") {
        const block = newScope(inner);
        collectVars({ type: "BlockStatement", body: member.body }, block);
        collectLexical(member.body, block);
        member.body.forEach(statement => visit(statement, block));
        continue;
      }
      if (member.computed) visit(member.key, inner);
      visit(member.value, inner);
    }
  };

  const visit = (node, scope) => {
    if (!isNode(node)) return;
    switch (node.type) {
      case "Identifier": reference(node, scope); return;
      case "FunctionDeclaration": case "FunctionExpression": case "ArrowFunctionExpression": visitFunction(node, scope); return;
      case "ClassDeclaration": case "ClassExpression": visitClass(node, scope); return;
      case "BlockStatement": {
        const block = newScope(scope);
        collectLexical(node.body, block);
        node.body.forEach(statement => visit(statement, block));
        return;
      }
      case "ForStatement": case "ForInStatement": case "ForOfStatement": {
        const loop = newScope(scope);
        const head = node.init ?? node.left;
        if (head?.type === "VariableDeclaration" && head.kind !== "var") head.declarations.forEach(d => patternNames(d.id).forEach(n => loop.names.add(n)));
        if (node.type === "ForStatement") { visit(node.init, loop); visit(node.test, loop); visit(node.update, loop); }
        else {
          if (node.left.type === "VariableDeclaration") node.left.declarations.forEach(d => visitPattern(d.id, loop, false));
          else visitPattern(node.left, loop, true);
          visit(node.right, loop);
        }
        visit(node.body, loop);
        return;
      }
      case "CatchClause": {
        const clause = newScope(scope);
        if (node.param) { patternNames(node.param).forEach(n => clause.names.add(n)); visitPattern(node.param, clause, false); }
        visit(node.body, clause);
        return;
      }
      case "SwitchStatement": {
        visit(node.discriminant, scope);
        const block = newScope(scope);
        collectLexical(node.cases.flatMap(c => c.consequent), block);
        node.cases.forEach(c => { visit(c.test, block); c.consequent.forEach(statement => visit(statement, block)); });
        return;
      }
      case "VariableDeclaration":
        node.declarations.forEach(d => { visitPattern(d.id, scope, false); visit(d.init, scope); });
        return;
      case "MemberExpression": visit(node.object, scope); if (node.computed) visit(node.property, scope); return;
      case "Property": if (node.computed) visit(node.key, scope); visit(node.value, scope); return;
      case "AssignmentExpression": visitPattern(node.left, scope, true); visit(node.right, scope); return;
      case "UnaryExpression":
        // `typeof naoDeclarado` é seguro e não lança.
        if (node.operator === "typeof" && node.argument.type === "Identifier" && !isDeclared(scope, node.argument.name)) return;
        visit(node.argument, scope);
        return;
      case "LabeledStatement": visit(node.body, scope); return;
      case "BreakStatement": case "ContinueStatement": case "MetaProperty": case "ImportDeclaration": case "ExportAllDeclaration": return;
      case "ExportNamedDeclaration":
        if (node.declaration) visit(node.declaration, scope);
        else if (!node.source) node.specifiers.forEach(s => reference(s.local, scope));
        return;
      case "ExportDefaultDeclaration": visit(node.declaration, scope); return;
      case "PropertyDefinition": case "MethodDefinition": return; // tratados em visitClass
    }
    for (const key of Object.keys(node)) {
      if (SKIP_KEYS.has(key)) continue;
      const value = node[key];
      if (Array.isArray(value)) value.forEach(child => visit(child, scope));
      else visit(value, scope);
    }
  };

  const moduleScope = newScope(null);
  collectVars({ type: "BlockStatement", body: ast.body }, moduleScope);
  collectLexical(ast.body, moduleScope);
  ast.body.forEach(statement => visit(statement, moduleScope));
  return problems;
}

// Modo CLI.
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const acorn = loadAcorn();
  if (!acorn) { process.stdout.write(JSON.stringify({ unavailable: true })); process.exit(0); }
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const { sources } = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  const isGlobal = buildGlobalNames();
  const results = sources.map(({ id, code }) => {
    try { return { id, problems: findUndeclaredIdentifiers(code, { acorn, isGlobal }) }; }
    catch (error) { return { id, error: String(error?.message ?? error) }; }
  });
  process.stdout.write(JSON.stringify({ results }));
}
