import test from "node:test";
import assert from "node:assert/strict";
import { createNexusPropertyResolver } from "../scripts/core/property-resolver.js";

const getPath = (root, path) => String(path).split(".").reduce((value, key) => value?.[key], root);
const normalizePropertyPath = path => String(path ?? "").trim().replace(/^\{\{\s*|\s*\}\}$/g, "").replace(/^@/, "").replace(/^(?:actor\.)?system\./, "");
const createResolver = overrides => createNexusPropertyResolver({
  evaluateExpression: (source, resolve) => {
    const match = String(source).match(/^([a-zA-Z0-9_.-]+)\s*\+\s*(\d+(?:\.\d+)?)$/);
    if (!match) return null;
    const value = resolve(match[1]);
    return value === undefined ? null : Number(value) + Number(match[2]);
  },
  evaluateFormula: (source, resolve) => {
    const match = String(source).match(/^([a-zA-Z0-9_.-]+)\s*\+\s*(\d+(?:\.\d+)?)$/);
    if (!match) return null;
    const value = resolve(match[1]);
    return value === undefined ? null : Number(value) + Number(match[2]);
  },
  resolveFormulaIdentifier: value => String(value ?? ""),
  normalizePropertyPath,
  getDefaultTokenImage: () => "token.webp",
  getPath,
  getRulebookPropertyValue: () => ({ matched: false }),
  resolveAliasPath: (_actor, path) => ({ path, alias: null, suffix: "" }),
  getCustomAliasData: actor => actor.flags?.nexus?.customData ?? {},
  evaluateAliasExpression: (_actor, expression, depth) => depth > 8 ? null : null,
  ...overrides
});

test("resolve propriedades comuns sem alterar caminhos nem valores", () => {
  const resolver = createResolver();
  const actor = { system: { attributes: { for: { value: 4 } } } };
  assert.deepEqual(resolver.resolve(actor, "attributes.for.value"), {
    value: 4, path: "attributes.for.value", alias: null
  });
});

test("preserva zero e metadados retornados pelo schema canônico", () => {
  const resolver = createResolver({
    getRulebookPropertyValue: (_actor, path) => path === "resources.pv.value"
      ? { matched: true, value: 0, readOnly: false, sourcePath: path }
      : { matched: false }
  });
  const result = resolver.resolve({ system: {} }, "resources.pv.value");
  assert.equal(result.value, 0);
  assert.equal(result.virtual, true);
  assert.equal(result.readOnly, false);
  assert.equal(result.sourcePath, "resources.pv.value");
});

test("avalia expressões persistidas com resolução contextual e mantém sua origem", () => {
  const resolver = createResolver();
  const actor = {
    system: { attributes: { for: { value: 5 } } },
    flags: { nexus: { propertyExpressions: { "resources": { "pv": { "value": "{{ attributes.for.value + 2 }}" } } } } }
  };
  const result = resolver.resolve(actor, "resources.pv.value");
  assert.equal(result.value, 7);
  assert.equal(result.expression, true);
  assert.equal(result.formula, "{{ attributes.for.value + 2 }}");
  assert.equal(result.sourcePath, "resources.pv.value");
});

test("resolve aliases personalizados sem confundir false com ausência", () => {
  const resolver = createResolver({
    resolveAliasPath: () => ({
      path: "",
      alias: { key: "custom.enabled", type: "boolean", label: "Habilitado" },
      suffix: "value"
    })
  });
  const actor = { flags: { nexus: { customData: { custom: { enabled: false } } } } };
  const result = resolver.resolve(actor, "custom.enabled");
  assert.equal(result.value, false);
  assert.equal(result.alias.label, "Habilitado");
});

test("resolve caminhos virtuais do retrato e token por dependência injetada", () => {
  const resolver = createResolver();
  const actor = { img: "portrait.webp", prototypeToken: { ring: { colors: { ring: "#123456" } } } };
  assert.equal(resolver.resolve(actor, "identity.portrait.img").value, "portrait.webp");
  assert.equal(resolver.resolve(actor, "identity.token.img").value, "token.webp");
  assert.equal(resolver.resolve(actor, "identity.token.border").value, "#123456");
});

test("rejeita dependências incompletas ao construir o resolver", () => {
  assert.throws(() => createNexusPropertyResolver(), /Dependência obrigatória/);
});
