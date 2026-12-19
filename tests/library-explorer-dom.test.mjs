import test from "node:test";
import assert from "node:assert/strict";
import { installMiniDom, fire } from "./helpers/mini-dom.mjs";
import { mountExplorer, makeResource, keyOf, settle } from "./helpers/library-explorer-fixture.mjs";

const env = installMiniDom();
test.after(() => env.restore());
const { document } = env;
const resources = ["a", "b", "c"].map(id => makeResource(id));
const rootEntries = resources.map(keyOf);

test("renderiza um card por recurso, em lista, com chave e botão de favorito", async () => {
  const ui = await mountExplorer({ document, resources, preferences: { rootEntries } });
  const cards = ui.container.querySelectorAll("[data-library-resource-key]");
  assert.deepEqual([...cards].map(c => c.dataset.libraryResourceKey), resources.map(keyOf));
  assert.equal(ui.container.dataset.viewMode, "list");
  assert.equal(ui.container.querySelectorAll("button[data-library-resource-favorite]").length, 3);
  assert.equal(ui.explorer.getState().count, 3);
});

const card = (ui, resource) => ui.container.querySelector(`[data-library-resource-key="${keyOf(resource)}"]`);
const favoriteButton = (ui, resource) => card(ui, resource)?.querySelector("[data-library-resource-favorite]");
const clickSelect = (ui, resource, init = {}) => fire(card(ui, resource).querySelector("[data-library-resource]"), "click", init);

test("estado vazio: sem recursos na raiz mostra a mensagem e nenhum card", async () => {
  const ui = await mountExplorer({ document, resources });
  assert.equal(ui.container.querySelectorAll("[data-library-resource-key]").length, 0);
  assert.match(ui.container.querySelector(".nexus-library-empty").textContent, /Nenhum recurso/);
  assert.equal(ui.explorer.getState().count, 0);
});

test("estado vazio em Favoritos tem mensagem própria", async () => {
  const ui = await mountExplorer({ document, resources, smartView: "favorites" });
  assert.match(ui.container.querySelector(".nexus-library-empty").textContent, /Nenhum favorito/);
});

test("falha do registro na listagem não derruba a interface e mostra o erro", async () => {
  const ui = await mountExplorer({ document, resources, preferences: { rootEntries } });
  ui.registry.list = async () => { throw new Error("provedor indisponível"); };
  await ui.explorer.render({ smartView: "all" });
  assert.equal(ui.container.querySelectorAll("[data-library-resource-key]").length, 0);
  assert.match(ui.container.textContent, /provedor indisponível|Nenhum recurso|erro|falha/i);
});

test("favorito no card (lista): alterna, persiste uma vez e atualiza o ícone", async () => {
  const ui = await mountExplorer({ document, resources, preferences: { rootEntries } });
  const [a] = resources;
  fire(favoriteButton(ui, a), "click");
  await settle();
  assert.deepEqual(ui.getPrefs().favorites, [keyOf(a)]);
  assert.equal(ui.saves.length, 1);
  fire(favoriteButton(ui, a), "click");
  await settle();
  assert.deepEqual(ui.getPrefs().favorites, []);
  assert.equal(ui.saves.length, 2);
});

test("visão Favoritos: remover pelo card tira o recurso da lista", async () => {
  const [a, b] = resources;
  const ui = await mountExplorer({ document, resources, smartView: "favorites", preferences: { favorites: [keyOf(a), keyOf(b)] } });
  assert.equal(ui.container.querySelectorAll("[data-library-resource-key]").length, 2);
  fire(favoriteButton(ui, a), "click");
  await settle();
  assert.deepEqual([...ui.container.querySelectorAll("[data-library-resource-key]")].map(c => c.dataset.libraryResourceKey), [keyOf(b)]);
});

test("visão Favoritos: remover pelo INSPETOR também tira o recurso da lista (F-1)", async () => {
  const [a, b] = resources;
  const ui = await mountExplorer({ document, resources, smartView: "favorites", preferences: { favorites: [keyOf(a), keyOf(b)] } });
  clickSelect(ui, a);
  await settle();
  const button = ui.detail.querySelector(".nexus-library-detail-favorite");
  assert.ok(button, "o inspetor mostra o botão de favorito");
  assert.equal(button.getAttribute("aria-pressed"), "true");
  fire(button, "click");
  await settle();
  assert.deepEqual(ui.getPrefs().favorites, [keyOf(b)]);
  assert.equal(Boolean(card(ui, a)), false, "o card removido não pode continuar na visão Favoritos");
  assert.ok(card(ui, b));
});

test("fora de Favoritos, alternar pelo inspetor não re-renderiza a lista", async () => {
  const [a] = resources;
  const ui = await mountExplorer({ document, resources, preferences: { rootEntries } });
  clickSelect(ui, a);
  await settle();
  const listCalls = ui.calls.list.length;
  fire(ui.detail.querySelector(".nexus-library-detail-favorite"), "click");
  await settle();
  assert.equal(ui.calls.list.length, listCalls, "sem nova consulta ao registro");
  assert.deepEqual(ui.getPrefs().favorites, [keyOf(a)]);
  assert.ok(favoriteButton(ui, a).classList.contains("is-favorite"), "o card visível reflete o novo estado");
});

test("seleção: clique seleciona, atualiza aria/estado e notifica; Escape limpa", async () => {
  const [a, b] = resources;
  const ui = await mountExplorer({ document, resources, preferences: { rootEntries } });
  clickSelect(ui, a);
  await settle();
  const item = card(ui, a).querySelector("[data-library-resource]");
  assert.ok(item.classList.contains("is-selected"));
  assert.equal(item.getAttribute("aria-pressed"), "true");
  assert.deepEqual(ui.explorer.getSelectedResources().map(r => r.id), ["a"]);
  assert.equal(ui.detail.dataset.selectedResource, "a");
  clickSelect(ui, b, { ctrlKey: true });
  await settle();
  assert.deepEqual(ui.explorer.getSelectedResources().map(r => r.id).sort(), ["a", "b"]);
  assert.match(ui.detail.textContent, /2 selecionado/);
  fire(ui.container.querySelector("[data-library-resource]"), "keydown", { key: "Escape" });
  assert.equal(ui.explorer.getSelectedResources().length, 0);
  assert.equal(item.getAttribute("aria-pressed"), "false");
  assert.deepEqual(ui.selectionEvents.at(-1), []);
});

test("recentes: abrir o inspetor registra o recurso sem duplicar", async () => {
  const [a, b] = resources;
  const ui = await mountExplorer({ document, resources, preferences: { rootEntries } });
  clickSelect(ui, a); await settle();
  clickSelect(ui, b); await settle();
  clickSelect(ui, a); await settle();
  assert.deepEqual(ui.getPrefs().recent, [keyOf(a), keyOf(b)]);
});

test("erro ao resolver o recurso mostra mensagem no inspetor e mantém a lista", async () => {
  const [a] = resources;
  const ui = await mountExplorer({ document, resources, preferences: { rootEntries }, resolve: () => { throw new Error("falhou"); } });
  clickSelect(ui, a); await settle();
  assert.match(ui.detail.textContent, /Não foi possível abrir este recurso: falhou/);
  assert.equal(ui.container.querySelectorAll("[data-library-resource-key]").length, 3);
});

test("dispose: remove listeners do container e ignora render posterior", async () => {
  const ui = await mountExplorer({ document, resources, preferences: { rootEntries } });
  assert.ok(ui.container.listenerCount() > 0);
  const before = ui.container.listenerCount();
  await ui.explorer.render({ smartView: "all" });
  assert.equal(ui.container.listenerCount(), before, "re-render não acumula listeners");
  ui.explorer.dispose();
  assert.equal(ui.container.listenerCount(), 0);
  const calls = ui.calls.list.length;
  await ui.explorer.render({ smartView: "all" });
  assert.equal(ui.calls.list.length, calls, "render após dispose não consulta o registro");
});
