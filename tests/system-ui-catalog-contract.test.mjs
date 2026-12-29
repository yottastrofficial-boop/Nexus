import test from "node:test";
import assert from "node:assert/strict";
import { SYSTEM_UI_COMPONENTS, SYSTEM_UI_COMPONENT_CATEGORIES, SYSTEM_UI_PROP_CLASSIFICATION } from "../scripts/core/system-ui-components.js";

const GROUPS = ["colors", "dimensions", "spacing", "borders", "effects", "content", "structure", "state", "behavior"];
const EXPECTED_IDS = ["button", "icon-button", "slider", "button-group", "text-field", "textarea", "avatar", "chip", "checkbox", "radio", "switch", "select", "panel", "accordion", "card", "menu", "tabs", "dialog", "popover", "tooltip", "alert", "badge", "progress", "divider", "window", "floating-panel"];

test("catálogo mantém os 26 ids estáveis e nenhuma prop desaparece", () => {
  assert.deepEqual(Object.keys(SYSTEM_UI_COMPONENTS), EXPECTED_IDS);
  const names = new Set(Object.values(SYSTEM_UI_COMPONENTS).flatMap(def => Object.keys(def.props)));
  assert.equal(names.size, 75, "72 originais + container, border e tabStyle (estrutura, aditivas)");
  assert.deepEqual([...names].sort(), Object.keys(SYSTEM_UI_PROP_CLASSIFICATION).sort());
});

test("toda prop tem role, group e razão válidos; behavior não entra em grupos visuais", () => {
  for (const [id, def] of Object.entries(SYSTEM_UI_COMPONENTS)) {
    for (const [name, schema] of Object.entries(def.props)) {
      assert.ok(["style", "behavior"].includes(schema.role), `${id}.${name} role`);
      assert.ok(GROUPS.includes(schema.group), `${id}.${name} group`);
      assert.ok(SYSTEM_UI_PROP_CLASSIFICATION[name].reason.length > 5, `${name} reason`);
      if (schema.role === "behavior") assert.ok(["content", "structure", "state", "behavior"].includes(schema.group), `${id}.${name}`);
      else assert.ok(["colors", "dimensions", "spacing", "borders", "effects", "structure"].includes(schema.group), `${id}.${name}`);
      assert.ok(schema.type && "default" in schema, `${id}.${name} schema preservado`);
    }
  }
});

test("variant é behavior (seletor da cascata) e size é style", () => {
  for (const def of Object.values(SYSTEM_UI_COMPONENTS)) {
    if (def.props.variant) assert.equal(def.props.variant.role, "behavior");
    if (def.props.size) assert.equal(def.props.size.role, "style");
  }
});

test("metadados de renderização, HTML e demo estão válidos e famílias intactas", () => {
  assert.equal(Object.keys(SYSTEM_UI_COMPONENT_CATEGORIES).length, 8);
  for (const [id, def] of Object.entries(SYSTEM_UI_COMPONENTS)) {
    assert.ok(Object.hasOwn(SYSTEM_UI_COMPONENT_CATEGORIES, def.category), id);
    assert.ok(["generic", "custom"].includes(def.renderer), id);
    assert.equal(def.html.root, `[data-nexus-system-ui="${id}"]`);
    assert.ok(def.html.tag);
    assert.ok(def.variants.includes(def.demo.defaultVariant), `${id} defaultVariant`);
    assert.deepEqual(def.demo.variants, def.variants);
    assert.ok(Object.isFrozen(def.props));
  }
});

test("somente props style com global declaram token global", () => {
  for (const def of Object.values(SYSTEM_UI_COMPONENTS)) for (const schema of Object.values(def.props)) {
    if (schema.global) assert.equal(schema.role, "style");
  }
  assert.equal(SYSTEM_UI_COMPONENTS.button.props.borderRadius.global, "layout.radius");
  assert.equal(SYSTEM_UI_COMPONENTS.button.props.color.global, undefined);
  assert.equal(SYSTEM_UI_COMPONENTS.accordion.props.cornerRadius.global, undefined);
  assert.equal(SYSTEM_UI_COMPONENTS.avatar.props.shape.role, "style");
  for (const key of ["min", "max", "step", "showValue"]) assert.equal(SYSTEM_UI_COMPONENTS.slider.props[key].role, "behavior");
  assert.equal(SYSTEM_UI_COMPONENTS.slider.props.thickness.role, "style");
  for (const key of ["src", "alt", "initials"]) assert.equal(SYSTEM_UI_COMPONENTS.avatar.props[key].role, "behavior");
});

test("o catálogo é dono dos rótulos: toda prop e todo valor de enum tem rótulo em português", async () => {
  const { SYSTEM_UI_PROP_LABELS, SYSTEM_UI_CHOICE_LABELS } = await import("../scripts/core/system-ui-components.js");
  const missingProps = new Set(), missingValues = new Set();
  for (const [id, def] of Object.entries(SYSTEM_UI_COMPONENTS)) for (const [name, schema] of Object.entries(def.props)) {
    if (!SYSTEM_UI_PROP_LABELS[name]) missingProps.add(`${id}.${name}`);
    for (const value of schema.values ?? []) if (!SYSTEM_UI_CHOICE_LABELS[value]) missingValues.add(`${id}.${name}=${value}`);
  }
  assert.deepEqual([...missingProps], []);
  assert.deepEqual([...missingValues], []);
});
