import test from "node:test";
import assert from "node:assert/strict";
import {
  createEmptySystemUI, resolveSystemUIProp, resolveSystemUIComponent, setSystemUIOverride,
  clearSystemUIOverride, resetSystemUILevel, getSystemUIGlobalTokens
} from "../scripts/core/system-ui-resolver.js";

const R = (ui, id, prop, opts) => resolveSystemUIProp(ui, id, prop, opts);
const build = (...steps) => steps.reduce((ui, [t, p, v]) => setSystemUIOverride(ui, t, p, v), createEmptySystemUI());

test("sem override: valor padrão do catálogo, origem default", () => {
  assert.deepEqual(R(createEmptySystemUI(), "button", "minHeight"), { prop: "minHeight", role: "style", cascaded: true, value: 36, origin: "default" });
});
test("global: borderRadius herda layout.radius; props sem mapeamento não herdam", () => {
  const globals = getSystemUIGlobalTokens({ layout: { radius: "sharp" } });
  assert.deepEqual(globals, { "layout.radius": 2, "layout.density": 1 });
  const ui = createEmptySystemUI();
  assert.equal(R(ui, "button", "borderRadius", { globals }).origin, "global");
  assert.equal(R(ui, "button", "borderRadius", { globals }).value, 2);
  assert.equal(R(ui, "button", "minHeight", { globals }).origin, "default");
});
test("família afeta todos os componentes da família e não outras", () => {
  const ui = build([{ level: "family", familyId: "actions" }, "borderRadius", 20]);
  assert.equal(R(ui, "button", "borderRadius").value, 20);
  assert.equal(R(ui, "icon-button", "borderRadius").origin, "family");
  assert.equal(R(ui, "card", "borderRadius").origin, "default");
});
test("valor de família incompatível com o schema do componente é ignorado", () => {
  const ui = build([{ level: "family", familyId: "actions" }, "color", "success"]);
  assert.equal(R(ui, "button", "color").value, "success");
  assert.equal(R(ui, "icon-button", "color").value, "success");
  assert.equal(R(ui, "button-group", "color").value, "primary");
  assert.equal(R(ui, "button-group", "color").origin, "default");
});
test("componente vence família; variante vence componente", () => {
  const ui = build(
    [{ level: "family", familyId: "actions" }, "borderRadius", 20],
    [{ level: "component", componentId: "button" }, "borderRadius", 12],
    [{ level: "variant", componentId: "button", variant: "outlined" }, "borderRadius", 4]
  );
  assert.deepEqual([R(ui, "button", "borderRadius", { variant: "outlined" }).value, R(ui, "button", "borderRadius", { variant: "outlined" }).origin], [4, "variant"]);
  assert.equal(R(ui, "button", "borderRadius", { variant: "text" }).origin, "component");
  assert.equal(R(ui, "button", "borderRadius").value, 12);
  assert.equal(R(ui, "icon-button", "borderRadius").value, 20);
});
test("cascata é por propriedade", () => {
  const ui = build(
    [{ level: "family", familyId: "actions" }, "color", "error"],
    [{ level: "component", componentId: "button" }, "borderRadius", 12]
  );
  const resolved = resolveSystemUIComponent(ui, "button");
  assert.equal(resolved.origins.color, "family");
  assert.equal(resolved.origins.borderRadius, "component");
  assert.equal(resolved.origins.minHeight, "default");
});
test("alterar o nível geral não apaga overrides específicos", () => {
  let ui = build([{ level: "component", componentId: "button" }, "color", "success"]);
  ui = setSystemUIOverride(ui, { level: "family", familyId: "actions" }, "color", "error");
  assert.equal(R(ui, "button", "color").value, "success");
  assert.equal(R(ui, "icon-button", "color").value, "error");
});
test("override igual ao padrão continua override", () => {
  const ui = build([{ level: "component", componentId: "button" }, "minHeight", 36]);
  assert.equal(R(ui, "button", "minHeight").origin, "component");
  assert.deepEqual(ui.components.button.props, { minHeight: 36 });
});
test("restaurar propriedade remove só o override daquele nível", () => {
  let ui = build(
    [{ level: "family", familyId: "actions" }, "color", "error"],
    [{ level: "component", componentId: "button" }, "color", "success"]
  );
  ui = clearSystemUIOverride(ui, { level: "component", componentId: "button" }, "color");
  assert.equal(R(ui, "button", "color").origin, "family");
  assert.equal(R(ui, "button", "color").value, "error");
  assert.deepEqual(ui.components, {});
});
test("restaurar nível limpa só aquele nível", () => {
  let ui = build(
    [{ level: "family", familyId: "actions" }, "color", "error"],
    [{ level: "component", componentId: "button" }, "borderRadius", 3],
    [{ level: "variant", componentId: "button", variant: "text" }, "borderRadius", 1]
  );
  const afterVariant = resetSystemUILevel(ui, { level: "variant", componentId: "button", variant: "text" });
  assert.equal(R(afterVariant, "button", "borderRadius", { variant: "text" }).value, 3);
  const afterComponent = resetSystemUILevel(ui, { level: "component", componentId: "button" });
  assert.equal(R(afterComponent, "button", "borderRadius", { variant: "text" }).value, 1);
  assert.equal(R(afterComponent, "button", "color").origin, "family");
  const afterFamily = resetSystemUILevel(ui, { level: "family", familyId: "actions" });
  assert.equal(R(afterFamily, "button", "color").origin, "default");
  assert.equal(R(afterFamily, "button", "borderRadius").value, 3);
});
test("props de comportamento ficam fora da cascata e não aceitam override", () => {
  assert.deepEqual(R(createEmptySystemUI(), "button", "disabled"), { prop: "disabled", role: "behavior", cascaded: false, value: undefined, origin: null });
  const ui = setSystemUIOverride(createEmptySystemUI(), { level: "component", componentId: "button" }, "disabled", true);
  assert.deepEqual(ui, createEmptySystemUI());
  assert.equal("disabled" in resolveSystemUIComponent(ui, "button").values, false);
});
test("componente/prop/variante desconhecidos: null ou ignorados; valores inválidos recusados", () => {
  assert.equal(R(createEmptySystemUI(), "ghost", "color"), null);
  assert.equal(R(createEmptySystemUI(), "button", "nope"), null);
  assert.deepEqual(setSystemUIOverride(createEmptySystemUI(), { level: "component", componentId: "button" }, "color", "pink"), createEmptySystemUI());
  assert.deepEqual(setSystemUIOverride(createEmptySystemUI(), { level: "variant", componentId: "button", variant: "x" }, "color", "error"), createEmptySystemUI());
  const ui = { ...createEmptySystemUI(), components: { button: { props: {}, variants: { ghost: { props: { color: "error" } } } } } };
  assert.equal(R(ui, "button", "color", { variant: "ghost" }).origin, "default");
});
test("funções são puras: entrada nunca é mutada", () => {
  const ui = build([{ level: "component", componentId: "button" }, "color", "error"]);
  const frozen = JSON.stringify(ui);
  setSystemUIOverride(ui, { level: "family", familyId: "actions" }, "color", "success");
  clearSystemUIOverride(ui, { level: "component", componentId: "button" }, "color");
  resetSystemUILevel(ui, { level: "component", componentId: "button" });
  resolveSystemUIComponent(ui, "button", { variant: "text" });
  assert.equal(JSON.stringify(ui), frozen);
});
