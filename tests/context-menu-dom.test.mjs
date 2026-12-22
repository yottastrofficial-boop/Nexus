import test from "node:test";
import assert from "node:assert/strict";
import { installMiniDom, fire, MiniDocument } from "./helpers/mini-dom.mjs";
import { showUniversalContextMenu } from "../scripts/core/context-menu.js";

const env = installMiniDom();
test.after(() => env.restore());
const { document } = env;

const open = (items, init = {}) => {
  const anchor = document.createElement("button");
  document.body.append(anchor);
  anchor.focus();
  const event = new MouseEvent("contextmenu", { clientX: 40, clientY: 60, ...init });
  event.target = anchor;
  const close = showUniversalContextMenu(event, items, { onError: init.onError ?? (() => {}) });
  const menu = () => document.body.querySelector(".nexus-universal-context-menu");
  return { anchor, close, menu, event };
};
const labels = menu => [...menu.querySelectorAll(":scope > .nexus-universal-context-entry > button")].map(b => b.textContent.replace("›", ""));
const cleanDocument = () => { document.body.replaceChildren(); document.activeElement = document.body; };

test("abre na posição do ponteiro, com roles ARIA, foco no primeiro item e evento consumido", () => {
  cleanDocument();
  const ui = open([{ label: "Abrir", action() {} }, { separator: true }, { label: "Excluir", danger: true, action() {} }]);
  const menu = ui.menu();
  assert.equal(menu.getAttribute("role"), "menu");
  assert.equal(menu.style.left, "40px");
  assert.equal(menu.style.top, "60px");
  assert.deepEqual(labels(menu), ["Abrir", "Excluir"]);
  assert.equal(menu.querySelectorAll('[role="separator"]').length, 1);
  assert.ok(menu.querySelector("button.is-danger"));
  assert.equal(document.activeElement.textContent, "Abrir");
  assert.equal(ui.event.defaultPrevented, true, "o menu nativo do navegador é suprimido");
});

test("clicar numa ação fecha o menu, executa a ação e devolve o foco", async () => {
  cleanDocument();
  let ran = 0;
  const ui = open([{ label: "Fazer", action: async () => { ran += 1; } }]);
  const button = ui.menu().querySelector("button");
  fire(button, "click");
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ran, 1);
  assert.equal(ui.menu(), null);
  assert.equal(document.activeElement, ui.anchor, "foco volta ao elemento de origem");
});

test("item desabilitado não dispara ação e não recebe foco por teclado", () => {
  cleanDocument();
  let ran = 0;
  const ui = open([{ label: "A", disabled: true, action: () => { ran += 1; } }, { label: "B", action() {} }]);
  const [a] = ui.menu().querySelectorAll("button");
  assert.equal(a.disabled, true);
  a.click();
  assert.equal(ran, 0);
  assert.equal(document.activeElement.textContent, "B", "o primeiro item habilitado recebe foco");
});

test("erro dentro da ação é reportado e o menu continua fechado", async () => {
  cleanDocument();
  const errors = [];
  const ui = open([{ label: "Falha", action: () => { throw new Error("boom"); } }], { onError: error => errors.push(error.message) });
  fire(ui.menu().querySelector("button"), "click");
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(errors, ["boom"]);
  assert.equal(ui.menu(), null);
});

test("Escape, clique fora e Tab cancelam sem executar a ação e removem os listeners do document", () => {
  for (const cancel of [
    () => fire(document.body, "keydown", { key: "Escape" }),
    () => fire(document.body, "pointerdown", {}),
    () => fire(document.body, "keydown", { key: "Tab" })
  ]) {
    cleanDocument();
    let ran = 0;
    const before = { down: document.listenerCount("pointerdown"), key: document.listenerCount("keydown") };
    const ui = open([{ label: "X", action: () => { ran += 1; } }]);
    assert.equal(document.listenerCount("pointerdown"), before.down + 1);
    assert.equal(document.listenerCount("keydown"), before.key + 1);
    cancel();
    assert.equal(ui.menu(), null);
    assert.equal(ran, 0);
    assert.equal(document.listenerCount("pointerdown"), before.down, "sem listener de ponteiro residual");
    assert.equal(document.listenerCount("keydown"), before.key, "sem listener de teclado residual");
  }
});

test("clique dentro do menu não o cancela", () => {
  cleanDocument();
  const ui = open([{ label: "X", action() {} }]);
  fire(ui.menu().querySelector("button"), "pointerdown", {});
  assert.ok(ui.menu());
});

test("setas, Home e End navegam pelos itens habilitados", () => {
  cleanDocument();
  const ui = open([{ label: "A", action() {} }, { label: "B", disabled: true, action() {} }, { label: "C", action() {} }]);
  const key = k => fire(document.activeElement, "keydown", { key: k });
  key("ArrowDown"); assert.equal(document.activeElement.textContent, "C");
  key("ArrowDown"); assert.equal(document.activeElement.textContent, "A");
  key("ArrowUp"); assert.equal(document.activeElement.textContent, "C");
  key("Home"); assert.equal(document.activeElement.textContent, "A");
  key("End"); assert.equal(document.activeElement.textContent, "C");
  ui.close();
});

test("submenus: abrem por clique e seta direita, fecham com seta esquerda, e executam a ação filha", async () => {
  cleanDocument();
  let ran = "";
  const ui = open([{ label: "Novo", children: [{ label: "Pasta", action: () => { ran = "pasta"; } }, { label: "Card", action() {} }] }, { label: "Outro", action() {} }]);
  const parent = ui.menu().querySelector("button.has-submenu");
  const submenu = ui.menu().querySelector(".nexus-universal-context-submenu");
  assert.equal(submenu.hidden, true);
  assert.equal(parent.getAttribute("aria-expanded"), "false");
  fire(parent, "keydown", { key: "ArrowRight" });
  assert.equal(submenu.hidden, false);
  assert.equal(parent.getAttribute("aria-expanded"), "true");
  assert.equal(document.activeElement.textContent, "Pasta");
  fire(document.activeElement, "keydown", { key: "ArrowLeft" });
  assert.equal(submenu.hidden, true);
  assert.equal(document.activeElement, parent);
  fire(parent, "click");
  assert.equal(submenu.hidden, false);
  fire(submenu.querySelector("button"), "click");
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ran, "pasta");
  assert.equal(ui.menu(), null);
});

test("abrir um segundo menu fecha o anterior (um único menu ativo por documento)", () => {
  cleanDocument();
  const first = open([{ label: "Primeiro", action() {} }]);
  const second = open([{ label: "Segundo", action() {} }]);
  assert.equal(document.body.querySelectorAll(".nexus-universal-context-menu").length, 1);
  assert.equal(second.menu().querySelector("button").textContent, "Segundo");
  first.close();
  assert.equal(document.body.querySelectorAll(".nexus-universal-context-menu").length, 1, "fechar um cleanup obsoleto não derruba o menu novo");
});

test("o cleanup é idempotente e entradas inválidas são ignoradas", () => {
  cleanDocument();
  const ui = open([null, { label: 42 }, { label: "Válido", action() {} }]);
  assert.deepEqual(labels(ui.menu()), ["Válido"]);
  ui.close(); ui.close();
  assert.equal(ui.menu(), null);
  assert.throws(() => showUniversalContextMenu(null, []), /obrigatórios/);
});

test("separador vira role=separator, não recebe foco e não conta como item", () => {
  cleanDocument();
  const ui = open([{ label: "A", action() {} }, { separator: true }, { label: "B", action() {} }]);
  const separator = ui.menu().querySelector('[role="separator"]');
  assert.ok(separator, "o separador é exposto como separador acessível");
  assert.equal(separator.querySelector("button"), null);
  assert.equal(ui.menu().querySelectorAll('[role="menuitem"]').length, 2);
});

test("o menu abre no documento da janela de origem do evento (janela destacada), não no principal", () => {
  cleanDocument();
  const popout = new MiniDocument();
  popout.defaultView = { innerWidth: 500, innerHeight: 400, requestAnimationFrame: callback => callback() };
  const anchor = popout.createElement("button");
  popout.body.append(anchor);
  const event = new MouseEvent("contextmenu", { clientX: 10, clientY: 10 });
  event.target = anchor;
  const close = showUniversalContextMenu(event, [{ label: "Item", action() {} }], { onError() {} });
  assert.ok(popout.body.querySelector(".nexus-universal-context-menu"), "aberto no documento do evento");
  assert.equal(document.body.querySelector(".nexus-universal-context-menu"), null, "nada no documento principal");
  close();
  assert.equal(popout.body.querySelector(".nexus-universal-context-menu"), null);
});

test("a largura vem do CSS (tokens --nexus-popup-*), não de estilo em linha no menu nem no submenu", () => {
  cleanDocument();
  const ui = open([{ label: "Mais", children: [{ label: "Interno", action() {} }] }, { label: "Abrir", action() {} }]);
  const menu = ui.menu();
  assert.equal(menu.style.width, "", "menu sem largura em linha");
  assert.equal(menu.style.maxWidth, "", "menu sem largura máxima em linha");
  assert.equal(menu.style.position, "fixed", "posicionamento funcional continua em linha (janelas destacadas)");
  fire(menu.querySelector("button"), "click");
  const submenu = menu.querySelector(".nexus-universal-context-submenu");
  assert.ok(submenu && !submenu.hidden, "submenu aberto");
  assert.equal(submenu.style.width, "", "submenu sem largura em linha");
});
