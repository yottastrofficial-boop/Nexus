import test from "node:test";
import assert from "node:assert/strict";
import { installMiniDom, fire } from "./helpers/mini-dom.mjs";

const env = installMiniDom();
const { document } = env;
test.after(() => env.restore());

const build = () => {
  const root = document.createElement("div");
  root.innerHTML = '<ul class="list" data-x="1"><li class="a" data-library-resource-key="k1"><button type="button" data-fav>★</button></li><li class="b is-sel"><span>t</span></li></ul><input type="search" disabled>';
  document.body.append(root);
  return root;
};

test("seletores: classe, atributo, filho direto, :not, :is e listas", () => {
  const root = build();
  assert.equal(root.querySelectorAll("li").length, 2);
  assert.equal(root.querySelector("[data-library-resource-key]").className, "a");
  assert.equal(root.querySelector('[data-library-resource-key="k1"] > button').textContent, "★");
  assert.equal(root.querySelectorAll("li:not(.is-sel)").length, 1);
  assert.equal(root.querySelectorAll(":is(.a, .b) span").length, 1);
  assert.equal(root.querySelectorAll(".a, .b").length, 2);
  assert.equal(root.querySelector("input:disabled").type, "search");
  assert.equal(root.querySelector("button").closest("[data-x]").dataset.x, "1");
  assert.throws(() => root.querySelector("li:hover"), /não suportada/);
});

test("dataset, classList e atributos refletem uns aos outros", () => {
  const el = document.createElement("div");
  el.dataset.libraryProvider = "p"; el.dataset.selectedResource = "r";
  assert.equal(el.getAttribute("data-library-provider"), "p");
  assert.deepEqual(Object.keys(el.dataset), ["libraryProvider", "selectedResource"]);
  el.classList.add("x", "y"); assert.equal(el.classList.toggle("x"), false);
  assert.equal(el.className, "y"); el.className = "z"; assert.ok(el.classList.contains("z"));
  el.setAttribute("aria-pressed", "true"); assert.equal(el.getAttribute("aria-pressed"), "true");
  el.hidden = true; assert.ok(el.hasAttribute("hidden")); el.hidden = false; assert.ok(!el.hasAttribute("hidden"));
});

test("eventos: bubbling, stopPropagation, once, signal e contagem de listeners", () => {
  const root = build(); const calls = [];
  const button = root.querySelector("button");
  const controller = new AbortController();
  root.addEventListener("click", e => calls.push(["root", e.target.localName]), { signal: controller.signal });
  button.addEventListener("click", () => calls.push("button"), { once: true });
  assert.equal(root.listenerCount("click"), 1);
  fire(button, "click"); fire(button, "click");
  assert.deepEqual(calls, ["button", ["root", "button"], ["root", "button"]]);
  controller.abort();
  assert.equal(root.listenerCount("click"), 0);
  fire(button, "click");
  assert.equal(calls.length, 3, "listener removido pelo AbortSignal não dispara");
  const stop = (e) => e.stopPropagation(); button.addEventListener("click", stop);
  root.addEventListener("click", () => calls.push("late"));
  fire(button, "click"); assert.ok(!calls.includes("late"));
});

test("eventos propagam até o document quando o nó está conectado", () => {
  const root = build(); let seen = 0;
  document.addEventListener("keydown", () => { seen += 1; });
  fire(root.querySelector("button"), "keydown", { key: "Escape" });
  assert.equal(seen, 1);
});

test("CustomEvent do código real chega com detail e bubbling", () => {
  const root = build(); let detail = null;
  root.addEventListener("nexus-x", e => { detail = e.detail; });
  root.querySelector("li").dispatchEvent(new CustomEvent("nexus-x", { bubbles: true, detail: { a: 1 } }));
  assert.deepEqual(detail, { a: 1 });
});

test("árvore: replaceChildren, remove, fragment, innerHTML, clone e foco", () => {
  const root = build(); const ul = root.querySelector("ul");
  const frag = document.createDocumentFragment(); frag.append(document.createElement("li"), document.createElement("li"));
  ul.append(frag); assert.equal(ul.children.length, 4); assert.equal(frag.childNodes.length, 0);
  ul.replaceChildren(); assert.equal(ul.children.length, 0);
  const btn = document.createElement("button"); root.append(btn); btn.focus();
  assert.equal(document.activeElement, btn); btn.remove(); assert.ok(!btn.isConnected);
  const fresh = build(); const clone = fresh.cloneNode(true); assert.equal(clone.querySelectorAll("li").length, 2); assert.ok(!clone.isConnected); assert.ok(fresh.isConnected);
  const select = document.createElement("select");
  select.innerHTML = '<option value="a">A</option><option value="b" selected>B</option>';
  assert.equal(select.value, "b"); select.value = "a"; assert.equal(select.value, "a");
});
