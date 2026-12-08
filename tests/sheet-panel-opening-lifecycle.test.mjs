import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../scripts/sheets/actor-sheet-v1.0.0.js", import.meta.url), "utf8");
const windowSource = readFileSync(new URL("../scripts/sheets/panel-window.js", import.meta.url), "utf8");
const listenerSource = readFileSync(new URL("../scripts/sheets/actor-sheet-listeners.js", import.meta.url), "utf8");
const mountStart = source.indexOf("  _mountFloatingUI(html) {");
const closeStart = source.indexOf("  _onClose(options)", mountStart);
assert.ok(mountStart >= 0 && closeStart > mountStart, "A montagem do portal e o teardown da ficha devem existir");
const mount = source.slice(mountStart, closeStart);

test("cada ficha mantém um registro próprio de aberturas pendentes", () => {
  assert.match(mount, /this\._nexusPanelOpenPromises \?\?= new Map\(\)/);
  assert.match(mount, /const pendingOpen = this\._nexusPanelOpenPromises\.get\(key\)/);
});

test("solicitações repetidas aguardam a mesma renderização do painel", () => {
  assert.match(mount, /if \(pendingOpen\) await pendingOpen/);
  assert.match(mount, /if \(this\._nexusPanelWindows\.get\(key\) !== current\) return null/);
});

test("uma nova janela aguarda a geração anterior antes de reutilizar a mesma chave", () => {
  assert.match(mount, /if \(pendingOpen\) \{\s*await pendingOpen;\s*return openPanel\(key, \{ focus \}\);/s);
  assert.match(mount, /this\._nexusPanelOpenPromises\.set\(key, opening\)/);
});

test("somente a promessa que possui a chave pode limpar o estado pendente", () => {
  assert.match(mount, /finally\(\(\) => \{\s*if \(this\._nexusPanelOpenPromises\.get\(key\) === opening\) \{\s*this\._nexusPanelOpenPromises\.delete\(key\)/s);
});

test("restaurar uma janela sem foco não rouba o foco do usuário", () => {
  assert.match(mount, /if \(focus\) \{\s*focusPanelWindow\(instance\);\s*syncRailFocus\(false\);\s*\}/s);
});

test("o fechamento da ficha libera as promessas pendentes", () => {
  const teardown = source.slice(closeStart, source.indexOf("  _activateCanvas(html)", closeStart));
  assert.match(teardown, /this\._nexusPanelOpenPromises\?\.clear\?\.\(\)/);
});

test("janelas removem listeners locais e globais no ciclo de vida", () => {
  assert.match(windowSource, /this\._enterContent\.removeEventListener\("keydown", this\._enterHandler, true\)/);
  assert.match(windowSource, /window\.removeEventListener\("keydown", this\._escapeHandler, true\)/);
  assert.match(windowSource, /this\.sheet\?\._onPanelWindowClosed\(this\.panelKey, this\)/);
});

test("group member actions remain delegated after the component inspector is reparented", () => {
  assert.match(listenerSource, /const groupMemberPanel = currentRoot\?\.querySelector\(\x27\[data-tool-panel="component"\]\x27\)/);
  assert.match(listenerSource, /groupMemberPanel\?\.addEventListener\("click"/);
  assert.doesNotMatch(listenerSource, /html\.on\("click", "\[data-group-member-(?:select|remove|move)\]"/);
});
