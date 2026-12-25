import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describeInheritedSheetUIAppearance, applyInheritedSheetUIAppearanceLabels } from "../scripts/core/design-system.js";

// O Inspetor mostra o valor herdado do perfil, não só "Herdar do perfil".
const profile = { componentOptions: { button: { variant: "outlined", size: "large" } } };
assert.deepEqual(describeInheritedSheetUIAppearance(profile, "button"), { variant: "Contornado", size: "Grande" });
assert.deepEqual(describeInheritedSheetUIAppearance(profile, "switch"), { variant: "Padrão", size: "Médio" }, "Tipos sem padrão caem no fallback do sistema.");
assert.deepEqual(describeInheritedSheetUIAppearance(undefined, "button"), { variant: "Padrão", size: "Médio" });
assert.deepEqual(describeInheritedSheetUIAppearance({ componentOptions: { button: { variant: "x", size: "y" } } }, "button"), { variant: "Padrão", size: "Médio" }, "Valores inválidos não vazam para a interface.");

// A atualização usa o perfil efetivo atual: mudar o perfil muda o texto, sem reselecionar o componente.
function makeSection() {
  const options = { uiVariant: { value: "inherit", textContent: "" }, uiSize: { value: "inherit", textContent: "" } };
  return { options, querySelector: selector => options[/data-component-setting="(\w+)"/.exec(selector)?.[1]] ?? null };
}
const section = makeSection();
applyInheritedSheetUIAppearanceLabels(section, profile, "button");
assert.equal(section.options.uiVariant.textContent, "Herdar do perfil (Contornado)");
assert.equal(section.options.uiSize.textContent, "Herdar do perfil (Grande)");
const changed = { componentOptions: { button: { variant: "ghost", size: "small" } } };
applyInheritedSheetUIAppearanceLabels(section, changed, "button");
assert.equal(section.options.uiVariant.textContent, "Herdar do perfil (Discreto)");
assert.equal(section.options.uiSize.textContent, "Herdar do perfil (Pequeno)");
assert.doesNotThrow(() => applyInheritedSheetUIAppearanceLabels(null, profile, "button"));

// A ficha reaplica os rótulos quando o Design System anuncia mudança de perfil (aplicar, prévia ou limpar prévia).
const sheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const hook = sheet.slice(sheet.indexOf('Hooks.on("nexusDesignApplied"'), sheet.indexOf('"updateActor"'));
assert.match(hook, /applyInheritedSheetUIAppearanceLabels\(target\.section/);
console.log("inspector inherited appearance ok");
