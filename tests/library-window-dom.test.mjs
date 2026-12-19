import test from "node:test";
import assert from "node:assert/strict";
import { installMiniDom, fire } from "./helpers/mini-dom.mjs";
import { mountLibraryWindow } from "./helpers/library-window-fixture.mjs";
import { makeResource, keyOf, settle } from "./helpers/library-explorer-fixture.mjs";

const env = installMiniDom();
test.after(() => env.restore());
const { document } = env;
const resources = ["a", "b"].map(id => makeResource(id));
const items = ui => [...ui.root.querySelectorAll("[data-library-resource-key]")].map(card => card.dataset.libraryResourceKey);

test("a janela real monta: template, handles de redimensionamento e lista vazia na raiz", async () => {
  const ui = await mountLibraryWindow({ document, resources });
  await settle();
  assert.equal(ui.root.querySelectorAll("[data-library-resize]").length, 2);
  assert.deepEqual(items(ui), [], "sem recursos na raiz, nenhum card de recurso");
  assert.match(ui.root.querySelector("[data-library-generic-items]").textContent, /Campanha/, "a raiz lista as pastas padrão");
});

test("navegar para Favoritos mostra os favoritos salvos e marca o botão ativo", async () => {
  const ui = await mountLibraryWindow({ document, resources, preferences: { favorites: [keyOf(resources[0])] } });
  const button = ui.root.querySelector('[data-library-smart-view="favorites"]');
  fire(button, "click");
  await settle();
  assert.deepEqual(items(ui), [keyOf(resources[0])]);
  assert.ok(button.classList.contains("active"));
  assert.ok(!ui.root.querySelector('[data-library-smart-view="all"]').classList.contains("active"));
});

test("integração: remover favorito pelo inspetor, dentro da janela, atualiza a lista e as preferências", async () => {
  const ui = await mountLibraryWindow({ document, resources, preferences: { favorites: resources.map(keyOf) } });
  fire(ui.root.querySelector('[data-library-smart-view="favorites"]'), "click");
  await settle();
  assert.equal(items(ui).length, 2);
  const target = ui.root.querySelector(`[data-library-resource-key="${keyOf(resources[0])}"] [data-library-resource]`);
  fire(target, "click");
  await settle();
  fire(ui.root.querySelector(".nexus-library-detail-favorite"), "click");
  await settle();
  assert.deepEqual(ui.getPrefs().favorites, [keyOf(resources[1])]);
  assert.deepEqual(items(ui), [keyOf(resources[1])]);
});

test("redimensionar o painel lateral pela janela atualiza a variável CSS e sobrevive a nova renderização", async () => {
  const ui = await mountLibraryWindow({ document, resources });
  const handle = ui.root.querySelector('[data-library-resize="sidebar"]');
  fire(handle, "pointerdown", { button: 0, clientX: 200, pointerId: 1 });
  fire(handle, "pointermove", { clientX: 260 });
  fire(handle, "pointerup");
  assert.equal(ui.root.style.getPropertyValue("--nexus-library-navigation-width"), "260px");
  const second = await ui.render();
  assert.equal(second.style.getPropertyValue("--nexus-library-navigation-width"), "260px", "o tamanho é preservado entre renderizações");
  assert.equal(second.querySelector('[data-library-resize="sidebar"]').getAttribute("aria-valuenow"), "260");
});

test("redimensionar coluna da lista pela janela aplica a grade e responde ao teclado", async () => {
  const ui = await mountLibraryWindow({ document, resources });
  const header = ui.root.querySelector("[data-library-list-header]");
  [...header.querySelectorAll("[data-library-list-column]")].forEach((column, i) => column.setRect({ width: [300, 150, 150][i] }));
  const handle = ui.root.querySelector('[data-library-column-resize="name"]');
  fire(handle, "keydown", { key: "ArrowRight", shiftKey: true });
  assert.equal(ui.root.querySelector("[data-library-generic-items]").style.getPropertyValue("--nexus-library-list-columns"), "324px 150px 150px");
});

test("fechar a janela descarta o explorer e remove os listeners da interface", async () => {
  const ui = await mountLibraryWindow({ document, resources, preferences: { rootEntries: resources.map(keyOf) } });
  await settle();
  const list = ui.root.querySelector("[data-library-generic-items]");
  assert.equal(items(ui).length, 2);
  assert.ok(list.listenerCount() > 0);
  await ui.application.close();
  assert.equal(list.listenerCount(), 0, "o explorer remove os listeners do container ao fechar");
  assert.equal(ui.application._explorer, null);
  assert.equal(ui.application._libraryUiController, null);
});

test("renderizar de novo limpa os listeners da renderização anterior", async () => {
  const ui = await mountLibraryWindow({ document, resources, preferences: { rootEntries: resources.map(keyOf) } });
  await settle();
  const firstList = ui.root.querySelector("[data-library-generic-items]");
  assert.ok(firstList.listenerCount() > 0);
  assert.ok(ui.root.listenerCount() > 0);
  const second = await ui.render();
  await settle();
  assert.equal(firstList.listenerCount(), 0, "lista antiga sem listeners");
  assert.equal(ui.root.listenerCount(), 0, "raiz antiga sem listeners");
  assert.ok(second.querySelector("[data-library-generic-items]").listenerCount() > 0);
});
