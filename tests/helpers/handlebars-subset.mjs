/**
 * Minimal Handlebars interpreter used ONLY by tests of templates/apps/design-studio.hbs.
 *
 * It is NOT Handlebars and NOT a browser. It evaluates the template's control flow and
 * interpolation against a context object so tests can check what the template would emit
 * for a given context. It exists so contract tests can fail when a component's preview
 * or controls disappear from the output, instead of grepping the template source.
 *
 * Supported subset (everything design-studio.hbs uses today):
 *   {{path}} (HTML-escaped), {{#if}}/{{else}}/{{else if}}, {{#unless}}, {{#each}} over
 *   arrays and objects, sub-expression (eq a b) / (or ..) / (and ..) / (not a), string,
 *   number and boolean literals, and "../" parent-context paths.
 *
 * Deliberate limitations — read before trusting a result:
 *   - Anything outside the subset THROWS (unknown helper, unknown block, partials, @data,
 *     triple-stash). A silent fallthrough would turn this into a string test.
 *   - "../" is resolved strictly by depth: each {{#each}} adds one level; {{#if}} and
 *     {{#unless}} add none (as in Handlebars). Handlebars' own edge cases are not replicated.
 *   - Truthiness follows JS, except that Handlebars treats an empty array as falsy; this
 *     helper does too. Missing paths evaluate to undefined and render as "".
 *   - No CSS, layout, event, focus or Foundry behaviour is evaluated. Passing output means
 *     "the template emits this markup for this context", never "it looks or works right
 *     in Foundry V14".
 */
const TOKEN = /\{\{\{([\s\S]*?)\}\}\}|\{\{([#\/]?)([\s\S]*?)\}\}/g;

function tokenize(source) {
  const tokens = [];
  let last = 0;
  let match;
  TOKEN.lastIndex = 0;
  while ((match = TOKEN.exec(source))) {
    if (match.index > last) tokens.push({ type: "text", value: source.slice(last, match.index) });
    if (match[1] !== undefined) {
      const body = match[1].trim();
      if (body !== "selectedSystemComponentPreview" && body !== "selectedSystemComponentPanels") {
        throw new Error("handlebars-subset: triple-stash is only allowed for the trusted component preview and bench panels");
      }
      tokens.push({ type: "rawvar", value: body });
    } else {
      const marker = match[2];
      const body = match[3].trim();
      if (marker === "#") tokens.push({ type: "open", value: body });
      else if (marker === "/") tokens.push({ type: "close", value: body });
      else if (body === "else" || body.startsWith("else if")) tokens.push({ type: "else", value: body });
      else if (/^[>!@&]/.test(body)) throw new Error("handlebars-subset: unsupported construct {{" + body + "}}");
      else tokens.push({ type: "var", value: body });
    }
    last = TOKEN.lastIndex;
  }
  if (last < source.length) tokens.push({ type: "text", value: source.slice(last) });
  return tokens;
}

function parse(tokens) {
  let index = 0;
  const block = () => {
    const nodes = [];
    while (index < tokens.length) {
      const token = tokens[index];
      if (token.type === "close" || token.type === "else") return nodes;
      index += 1;
      if (token.type === "text" || token.type === "var" || token.type === "rawvar") { nodes.push(token); continue; }
      const [kind, ...rest] = token.value.split(/\s+/);
      if (!["if", "unless", "each"].includes(kind)) throw new Error("handlebars-subset: unsupported block {{#" + kind + "}}");
      const branches = [{ expr: rest.join(" "), body: block() }];
      while (tokens[index]?.type === "else") {
        const elseToken = tokens[index];
        index += 1;
        const conditional = /^else if\s+(.*)$/.exec(elseToken.value);
        branches.push({ expr: conditional ? conditional[1] : null, body: block() });
      }
      if (tokens[index]?.type !== "close") throw new Error("handlebars-subset: unclosed {{#" + kind + "}}");
      index += 1;
      nodes.push({ type: "block", kind, branches });
    }
    return nodes;
  };
  const ast = block();
  if (index < tokens.length) throw new Error("handlebars-subset: unbalanced block close");
  return ast;
}

const escapeHtml = value => String(value ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");

function lookup(stack, path) {
  let depth = 0;
  let rest = path;
  while (rest.startsWith("../")) { depth += 1; rest = rest.slice(3); }
  if (depth >= stack.length) return undefined;
  let value = stack[depth];
  if (rest === "this" || rest === ".") return value;
  for (const part of rest.split(".")) {
    if (value === null || value === undefined) return undefined;
    value = value[part];
  }
  return value;
}

function splitArguments(text) {
  return text.match(/\((?:[^()]|\([^()]*\))*\)|"[^"]*"|\S+/g) ?? [];
}

function evaluate(stack, expression) {
  const text = expression.trim();
  if (/^".*"$/.test(text)) return text.slice(1, -1);
  if (/^-?\d+(\.\d+)?$/.test(text)) return Number(text);
  if (text === "true") return true;
  if (text === "false") return false;
  const call = /^\((\w+)\s+(.*)\)$/.exec(text);
  if (call) {
    const args = splitArguments(call[2]).map(arg => evaluate(stack, arg));
    switch (call[1]) {
      case "eq": return args[0] === args[1];
      case "or": return args.some(Boolean);
      case "and": return args.every(Boolean);
      case "not": return !args[0];
      default: throw new Error("handlebars-subset: unsupported helper (" + call[1] + ")");
    }
  }
  if (/\s/.test(text)) throw new Error("handlebars-subset: unsupported expression {{" + text + "}}");
  return lookup(stack, text);
}

const truthy = value => Array.isArray(value) ? value.length > 0 : Boolean(value);

function run(nodes, stack) {
  let output = "";
  for (const node of nodes) {
    if (node.type === "text") output += node.value;
    else if (node.type === "var") output += escapeHtml(evaluate(stack, node.value));
    else if (node.type === "rawvar") output += String(evaluate(stack, node.value) ?? "");
    else if (node.kind === "each") {
      const source = evaluate(stack, node.branches[0].expr);
      const items = Array.isArray(source) ? source : source && typeof source === "object" ? Object.values(source) : [];
      if (!items.length && node.branches[1]) output += run(node.branches[1].body, stack);
      for (const item of items) output += run(node.branches[0].body, [item, ...stack]);
    } else if (node.kind === "unless") {
      output += !truthy(evaluate(stack, node.branches[0].expr)) ? run(node.branches[0].body, stack) : (node.branches[1] ? run(node.branches[1].body, stack) : "");
    } else {
      for (const branch of node.branches) {
        if (branch.expr === null || truthy(evaluate(stack, branch.expr))) { output += run(branch.body, stack); break; }
      }
    }
  }
  return output;
}

export function compileHandlebarsSubset(source) {
  const ast = parse(tokenize(source));
  return context => run(ast, [context]);
}
