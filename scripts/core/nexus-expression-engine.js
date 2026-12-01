/**
 * Safe NEXUS expression/template engine.
 * Parses expressions into an AST; never evaluates arbitrary JavaScript.
 */
const MAX_EXPRESSION_LENGTH = 2048;
const MAX_TEMPLATE_LENGTH = 12000;
const MAX_AST_DEPTH = 32;
const MAX_NODES = 256;
const BLOCKED_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const FUNCTION_NAMES = new Set(["abs", "ceil", "floor", "round", "min", "max", "clamp", "uuid", "roll"]);

function tokenize(source) {
  const tokens = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '"' || ch === "'") {
      const quote = ch; let value = ""; i++;
      while (i < source.length && source[i] !== quote) {
        if (source[i] === "\\") {
          i++;
          const escaped = source[i];
          if (escaped === "n") value += "\n";
          else if (escaped === "t") value += "\t";
          else if (escaped === quote || escaped === "\\") value += escaped;
          else throw new SyntaxError("Escape inválido na expressão.");
          i++;
        } else value += source[i++];
      }
      if (source[i] !== quote) throw new SyntaxError("String não terminada.");
      i++; tokens.push({ type: "string", value }); continue;
    }
    const number = source.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i);
    if (number) { tokens.push({ type: "number", value: Number(number[0]) }); i += number[0].length; continue; }
    const identifier = source.slice(i).match(/^[a-zA-Z_$][\w$]*(?:\.[a-zA-Z_$][\w$]*)*/);
    if (identifier) {
      const value = identifier[0];
      if (value.split(".").some(part => BLOCKED_KEYS.has(part))) throw new SyntaxError("Acesso não permitido.");
      tokens.push({ type: "identifier", value }); i += value.length; continue;
    }
    const operator = ["===", "!==", ">=", "<=", "&&", "||", "==", "!=", "**", ">", "<", "+", "-", "*", "/", "%", "^", "!", "(", ")", ","]
      .find(item => source.startsWith(item, i));
    if (!operator) throw new SyntaxError("Símbolo inválido na expressão: " + ch);
    tokens.push({ type: "operator", value: operator }); i += operator.length;
  }
  tokens.push({ type: "eof", value: "" });
  return tokens;
}

const PRECEDENCE = Object.freeze({
  "||": 1, "&&": 2, "==": 3, "!=": 3, "===": 3, "!==": 3,
  ">": 4, "<": 4, ">=": 4, "<=": 4, "+": 5, "-": 5,
  "*": 6, "/": 6, "%": 6, "^": 7, "**": 7
});

function parse(source) {
  const tokens = tokenize(source);
  let cursor = 0, nodeCount = 0;
  const peek = () => tokens[cursor];
  const consume = () => tokens[cursor++];
  const expect = value => {
    if (peek().value !== value) throw new SyntaxError("Esperado '" + value + "'.");
    return consume();
  };
  const node = (type, data = {}, depth = 0) => {
    if (depth > MAX_AST_DEPTH || ++nodeCount > MAX_NODES) throw new SyntaxError("Expressão excede os limites.");
    return { type, ...data, depth };
  };
  function primary(depth = 0) {
    const token = consume();
    if (token.type === "number" || token.type === "string") return node("literal", { value: token.value }, depth);
    if (token.type === "identifier") {
      const name = token.value;
      if (peek().value === "(") {
        if (!FUNCTION_NAMES.has(name)) throw new SyntaxError("Função não permitida: " + name);
        consume(); const args = [];
        if (peek().value !== ")") {
          do { args.push(expression(0, depth + 1)); if (peek().value !== ",") break; consume(); } while (true);
        }
        expect(")");
        return node("call", { name, args }, depth);
      }
      if (name === "true" || name === "false" || name === "null") return node("literal", { value: name === "true" ? true : name === "false" ? false : null }, depth);
      return node("path", { path: name }, depth);
    }
    if (token.value === "(") { const result = expression(0, depth + 1); expect(")"); return result; }
    if (["!", "+", "-"].includes(token.value)) return node("unary", { operator: token.value, argument: primary(depth + 1) }, depth);
    throw new SyntaxError("Expressão incompleta.");
  }
  function expression(minimum = 0, depth = 0) {
    let left = primary(depth);
    while (true) {
      const operator = peek().value, precedence = PRECEDENCE[operator] ?? -1;
      if (precedence < minimum) break;
      consume();
      const right = expression(precedence + (["^", "**"].includes(operator) ? 0 : 1), depth + 1);
      left = node("binary", { operator, left, right }, depth);
    }
    return left;
  }
  const ast = expression();
  if (peek().type !== "eof") throw new SyntaxError("Conteúdo extra após a expressão.");
  return ast;
}

function safeGetPath(root, path) {
  if (!path || path.split(".").some(part => BLOCKED_KEYS.has(part) || part.startsWith("_"))) throw new Error("Caminho de propriedade inválido.");
  let value = root;
  for (const key of path.split(".")) {
    if (value == null) return undefined;
    if (typeof value === "object" && !Object.prototype.hasOwnProperty.call(value, key)) {
      // Foundry data models expose getters; allow own or inherited public accessors only for non-dangerous keys.
      if (!(key in value)) return undefined;
    }
    value = value[key];
    if (typeof value === "function") return undefined;
  }
  return value;
}

const FUNCTIONS = Object.freeze({
  abs: Math.abs, ceil: Math.ceil, floor: Math.floor, round: Math.round,
  min: Math.min, max: Math.max,
  clamp: (value, min, max) => Math.min(max, Math.max(min, value))
});

async function evaluateAst(ast, context, services = {}) {
  const resolvePath = async path => {
    if (typeof services.resolveReference === "function") {
      const result = await services.resolveReference(path, context);
      if (result !== undefined) return result;
    }
    return safeGetPath(context, path);
  };
  if (ast.type === "literal") return ast.value;
  if (ast.type === "path") return resolvePath(ast.path);
  if (ast.type === "unary") {
    const value = await evaluateAst(ast.argument, context, services);
    if (ast.operator === "!") return !value;
    if (ast.operator === "+") return Number(value);
    return -Number(value);
  }
  if (ast.type === "call") {
    const args = [];
    for (const argument of ast.args) args.push(await evaluateAst(argument, context, services));
    if (ast.name === "uuid") {
      if (typeof services.resolveUuid !== "function") throw new Error("Resolução UUID não configurada.");
      if (typeof args[0] !== "string" || args.length > 2 || (args[1] !== undefined && typeof args[1] !== "string")) throw new TypeError("uuid() espera UUID e caminho opcional.");
      return services.resolveUuid(args[0], args[1] ?? "", context);
    }
    if (ast.name === "roll") {
      if (typeof services.roll !== "function" || args.length !== 1 || typeof args[0] !== "string") throw new Error("Rolagem não configurada ou inválida.");
      return services.roll(args[0], context);
    }
    const fn = FUNCTIONS[ast.name];
    if (!fn) throw new Error("Função indisponível.");
    if (args.some(value => typeof value !== "number" || !Number.isFinite(value))) throw new TypeError("A função exige argumentos numéricos.");
    if (ast.name === "clamp" && args.length !== 3) throw new TypeError("clamp() exige três argumentos.");
    if (["abs", "ceil", "floor", "round"].includes(ast.name) && args.length !== 1) throw new TypeError(ast.name + "() exige um argumento.");
    if (["min", "max"].includes(ast.name) && !args.length) throw new TypeError(ast.name + "() exige ao menos um argumento.");
    return fn(...args);
  }
  if (ast.type === "binary") {
    const left = await evaluateAst(ast.left, context, services);
    if (ast.operator === "&&") return left && evaluateAst(ast.right, context, services);
    if (ast.operator === "||") return left || evaluateAst(ast.right, context, services);
    const right = await evaluateAst(ast.right, context, services);
    switch (ast.operator) {
      case "+": return typeof left === "string" || typeof right === "string" ? String(left ?? "") + String(right ?? "") : Number(left) + Number(right);
      case "-": return Number(left) - Number(right);
      case "*": return Number(left) * Number(right);
      case "/": return Number(left) / Number(right);
      case "%": return Number(left) % Number(right);
      case "^": case "**": return Number(left) ** Number(right);
      case ">": return left > right; case "<": return left < right;
      case ">=": return left >= right; case "<=": return left <= right;
      case "==": case "===": return left === right;
      case "!=": case "!==": return left !== right;
      default: throw new Error("Operador desconhecido.");
    }
  }
  throw new Error("AST inválida.");
}

export function createNexusExpressionEngine(services = {}) {
  const cache = new Map();
  const compile = source => {
    const text = String(source ?? "").trim();
    if (!text || text.length > MAX_EXPRESSION_LENGTH) throw new SyntaxError("Expressão vazia ou longa demais.");
    if (!cache.has(text)) {
      cache.set(text, parse(text));
      if (cache.size > 500) cache.delete(cache.keys().next().value);
    }
    return cache.get(text);
  };
  const evaluate = async (source, context = {}) => {
    const value = await evaluateAst(compile(source), context, services);
    if (typeof value === "number" && !Number.isFinite(value)) throw new RangeError("O resultado numérico não é finito.");
    return value;
  };
  const renderTemplate = async (template, context = {}) => {
    const source = String(template ?? "");
    if (source.length > MAX_TEMPLATE_LENGTH) throw new RangeError("Modelo de mensagem longo demais.");
    const pattern = /\\{\\{([\\s\\S]*?)\\}\\}/g;
    const matches = [...source.matchAll(pattern)];
    let output = "", cursor = 0;
    for (const match of matches) {
      output += source.slice(cursor, match.index);
      const expression = match[1].trim();
      try {
        const value = await evaluate(expression, context);
        output += value == null ? "" : String(value);
      } catch (error) {
        if (services.onError) services.onError(error, expression);
        output += services.keepInvalidExpressions ? match[0] : "";
      }
      cursor = match.index + match[0].length;
    }
    return output + source.slice(cursor);
  };
  return Object.freeze({ compile, evaluate, renderTemplate, clearCache: () => cache.clear() });
}
