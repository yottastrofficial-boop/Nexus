import test from "node:test";
import assert from "node:assert/strict";
import { matchesAliasSearch } from "../scripts/sheets/alias-search.js";

test("data property search matches labels and identifiers", () => {
  assert.equal(matchesAliasSearch("Pontos de Vida", "resources.pv.value", "vida"), true);
  assert.equal(matchesAliasSearch("Pontos de Vida", "resources.pv.value", "resources.pv"), true);
});

test("data property search ignores case and surrounding whitespace", () => {
  assert.equal(matchesAliasSearch("Furtividade", "skills.stealth.value", "  FURTIVIDADE "), true);
});

test("empty data property search keeps all options", () => {
  assert.equal(matchesAliasSearch("Força", "attributes.for.value", ""), true);
  assert.equal(matchesAliasSearch("Força", "attributes.for.value", "inexistente"), false);
});
