import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describeInheritedSheetUIAppearance } from "../scripts/core/design-system.js";

// O Inspetor mostra o valor herdado do perfil, não só "Herdar do perfil".
const profile = { componentOptions: { button: { variant: "outlined", size: "large" } } };
assert.deepEqual(describeInheritedSheetUIAppearance(profile, "button"), { variant: "Contornado", size: "Grande" });
assert.deepEqual(describeInheritedSheetUIAppearance(profile, "switch"), { variant: "Padrão", size: "Médio" }, "Tipos sem padrão caem no fallback do sistema.");
assert.deepEqual(describeInheritedSheetUIAppearance(undefined, "button"), { variant: "Padrão", size: "Médio" });
assert.deepEqual(describeInheritedSheetUIAppearance({ componentOptions: { button: { variant: "x", size: "y" } } }, "button"), { variant: "Padrão", size: "Médio" }, "Valores inválidos não vazam para a interface.");

const sheet = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
assert.match(sheet, /describeInheritedSheetUIAppearance\(game\.nexus\?\.design\?\.getEffectiveTheme\?\.\(\)\?\.profile/);
assert.match(sheet, /Herdar do perfil \(\$\{label\}\)/);
console.log("inspector inherited appearance ok");
