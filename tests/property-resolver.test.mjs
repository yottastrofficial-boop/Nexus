import test from "node:test";
import assert from "node:assert/strict";
import { createNexusPropertyResolver } from "../scripts/core/property-resolver.js";
import { getActorAliasCustomValue } from "../scripts/core/actor-aliases.js";

const getPath = (root, path) => String(path).split(".").reduce((value, key) => value?.[key], root);
const normalizePropertyPath = path => String(path ?? "").trim().replace(/^\{\{\s*|\s*\}\}$/g, "").replace(/^@/, "").replace(/^(?:actor\.)?system\./, "");
const createResolver = overrides => createNexusPropertyResolver({
  evaluateExpression: (source, resolve) => {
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
  getCustomAliasValue: (actor, alias) => getActorAliasCustomValue(actor.flags?.nexus?.customData ?? {}, alias),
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
      suffix: ""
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


test("calcula interpolação explícita e expressões do nome do Actor", () => {
  const resolver = createResolver();
  const actor = {
    name: "Nome base",
    system: { attributes: { for: { value: 4 } } },
    flags: { nexus: { propertyExpressions: { name: "{{ attributes.for.value + 1 }}" } } }
  };
  const inline = resolver.resolve(actor, "{{ attributes.for.value + 2 }}");
  const name = resolver.resolve(actor, "name");
  assert.equal(inline.value, 6);
  assert.equal(inline.expression, true);
  assert.equal(name.value, 5);
  assert.equal(name.sourcePath, "name");
  assert.equal(name.expression, true);
});

test("preserva precedência do schema canônico antes da resolução de aliases", () => {
  let aliasLookups = 0;
  const resolver = createResolver({
    getRulebookPropertyValue: () => ({ matched: true, value: false, readOnly: true }),
    resolveAliasPath: () => { aliasLookups++; return { path: "", alias: null, suffix: "" }; }
  });
  const result = resolver.resolve({ system: {} }, "resources.enabled.value");
  assert.equal(result.value, false);
  assert.equal(result.readOnly, true);
  assert.equal(aliasLookups, 0);
});

test("resolve alias com destino físico pelo valor contextual do destino", () => {
  const resolver = createResolver({
    resolveAliasPath: () => ({
      path: "attributes.for.value",
      alias: { key: "attributes.power", label: "Poder", targetPath: "attributes.for" },
      suffix: "value"
    })
  });
  const result = resolver.resolve({ system: { attributes: { for: { value: 8 } } } }, "attributes.power.value");
  assert.equal(result.value, 8);
  assert.equal(result.alias.label, "Poder");
});

test("usa o campo de exibição legado quando o caminho curto não existe", () => {
  const resolver = createResolver();
  const actor = { system: { resources: { pv: { exibicao: "Vitalidade" } } } };
  const result = resolver.resolve(actor, "resources.pv.exib");
  assert.equal(result.value, "Vitalidade");
  assert.equal(result.sourcePath, "resources.pv.exibicao");
});

test("IDs do Actor são somente leitura e caminhos inválidos falham sem acessar dados", () => {
  const resolver = createResolver();
  const actor = { id: "actor-1", system: {} };
  const id = resolver.resolve(actor, "id");
  const unsafe = resolver.resolve(actor, "__proto__.polluted");
  assert.equal(id.value, "actor-1");
  assert.equal(id.readOnly, true);
  assert.deepEqual(unsafe, { value: "", path: "" });
  assert.deepEqual(resolver.resolve(actor, "attributes.for.value", 9), { value: "", path: "" });
});

test("resolver usa payload legado quando a chave canônica do alias está em conflito", () => {
  const alias = { key: "custom.energy", legacyKeys: ["custom.old_energy"], type: "number" };
  const resolver = createResolver({
    resolveAliasPath: () => ({ path: "", alias, suffix: "" })
  });
  const actor = { flags: { nexus: { customData: { custom: { old_energy: 0 } } } } };
  const result = resolver.resolve(actor, "custom.energy");
  assert.equal(result.value, 0);
  assert.equal(result.alias, alias);
});

test("resolver lê campos de aliases personalizados por seu payload canônico", () => {
  const alias = { key: "custom.energy", legacyKeys: [], type: "resource" };
  const resolver = createResolver({
    resolveAliasPath: (_actor, path) => ({ path: "", alias, suffix: path.endsWith(".value") ? "value" : "" })
  });
  const actor = { flags: { nexus: { customData: { custom: { energy: { value: 12, max: 20 } } } } } };
  assert.equal(resolver.resolve(actor, "custom.energy.value").value, 12);
});


test("preserva objetos comuns como valores completos de propriedades", () => {
  const resolver = createResolver();
  const profile = { value: 12, label: "Veterano", metadata: { source: "module" } };
  const actor = { system: { custom: { profile } } };
  const resolved = resolver.resolve(actor, "custom.profile");

  assert.equal(resolved.value, profile);
  assert.deepEqual(resolved.value, {
    value: 12,
    label: "Veterano",
    metadata: { source: "module" }
  });
});

test("desembrulha somente o contêiner legado de armazenamento de alias", () => {
  const alias = { key: "custom.profile", label: "Perfil" };
  const resolver = createResolver({
    resolveAliasPath: () => ({ path: "", alias, suffix: "" }),
    getCustomAliasValue: () => ({ value: { rank: 3 }, label: "Perfil" })
  });
  const resolved = resolver.resolve({ system: {} }, "custom.profile");

  assert.deepEqual(resolved.value, { rank: 3 });
  assert.equal(resolved.alias, alias);
});


test("preserva null resolvido por alias em vez de recorrer ao valor físico homônimo", () => {
  const innerAlias = { key: "custom.inner", label: "Interno" };
  const outerAlias = { key: "custom.outer", label: "Externo" };
  const resolver = createResolver({
    resolveAliasPath: (_actor, path) => {
      if (path === "custom.outer") return { path: "custom.inner", alias: outerAlias, suffix: "" };
      if (path === "custom.inner") return { path: "", alias: innerAlias, suffix: "" };
      return { path, alias: null, suffix: "" };
    },
    getCustomAliasValue: (_actor, alias) => alias?.key === "custom.inner" ? null : undefined
  });
  const actor = {
    system: { custom: { inner: 99 } },
    flags: { nexus: { customData: { custom: { inner: null } } } }
  };

  const result = resolver.resolve(actor, "custom.outer");
  assert.equal(result.value, null);
  assert.equal(result.alias, outerAlias);
});


test("resolve percentual derivado de alias personalizado sem criar destino gravável", () => {
  const alias = { key: "resources.energy", category: "resources", label: "Energia" };
  const resolver = createResolver({
    resolveAliasPath: (_actor, path) => ({
      path: "",
      alias,
      suffix: path.endsWith(".percentage") ? "percentage" : ""
    }),
    getCustomAliasValue: () => ({ value: 12, max: 20 })
  });
  const result = resolver.resolve({ system: {} }, "resources.energy.percentage");

  assert.equal(result.value, 60);
  assert.equal(result.virtual, true);
  assert.equal(result.readOnly, true);
  assert.equal(result.alias, alias);
});

test("resolve percentual de alias nativo por value/max e protege máximo inválido", () => {
  const alias = {
    key: "resources.energy",
    category: "resources",
    targetPath: "resources.pe"
  };
  const resolver = createResolver({
    resolveAliasPath: () => ({ path: "resources.pe", alias, suffix: "percentage" })
  });
  const actor = { system: { resources: { pe: { value: 8, max: 16 } } } };
  const valid = resolver.resolve(actor, "resources.energy.percentage");
  assert.equal(valid.value, 50);
  assert.equal(valid.readOnly, true);

  actor.system.resources.pe.max = 0;
  const invalid = resolver.resolve(actor, "resources.energy.percentage");
  assert.equal(invalid.value, null);
  assert.equal(invalid.readOnly, true);
});


test("preserva metadados de leitura e destino ao resolver alias de propriedade derivada", () => {
  const alias = {
    key: "attributes.power",
    targetPath: "attributes.for.name",
    label: "Poder"
  };
  const resolver = createResolver({
    getRulebookPropertyValue: (_actor, path) => path === "attributes.for.name"
      ? { matched: true, value: "Força", readOnly: true }
      : { matched: false },
    resolveAliasPath: () => ({ path: "attributes.for.name", alias, suffix: "name" })
  });

  const resolved = resolver.resolve({ system: {} }, "attributes.power.name");
  assert.equal(resolved.value, "Força");
  assert.equal(resolved.path, "attributes.power.name");
  assert.equal(resolved.alias, alias);
  assert.equal(resolved.virtual, true);
  assert.equal(resolved.readOnly, true);
  assert.equal(resolved.sourcePath, undefined);
});

test("preserva destino físico de alias cujo valor é projetado por propriedade virtual", () => {
  const alias = {
    key: "identity.avatar",
    targetPath: "identity.portrait.img",
    label: "Retrato"
  };
  const resolver = createResolver({
    resolveAliasPath: () => ({ path: "identity.portrait.img", alias, suffix: "img" })
  });

  const resolved = resolver.resolve({ img: "portrait.webp", system: {} }, "identity.avatar.img");
  assert.equal(resolved.value, "portrait.webp");
  assert.equal(resolved.virtual, true);
  assert.equal(resolved.readOnly, undefined);
  assert.equal(resolved.sourcePath, "img");
});


test("recusa alias ambíguo sem recorrer ao caminho físico homônimo", () => {
  const resolver = createResolver({
    resolveAliasPath: () => ({ path: "", alias: null, suffix: "", ambiguous: true })
  });
  const actor = { system: { custom: { old: 99 } } };
  const result = resolver.resolve(actor, "custom.old");
  assert.deepEqual(result, { value: "", path: "", ambiguous: true });
});
