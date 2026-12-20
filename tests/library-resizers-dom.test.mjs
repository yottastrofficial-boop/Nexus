import test from "node:test";
import assert from "node:assert/strict";
import { installMiniDom, fire } from "./helpers/mini-dom.mjs";
import {
  bindLibraryListColumnResizers, bindLibraryPanelResizers, normalizeLibraryPanelSizes, clampPanelWidth, LIBRARY_LIST_COLUMN_MIN
} from "../scripts/library/library-resizers.js";

const env = installMiniDom();
test.after(() => env.restore());
const { document } = env;

const mountColumns = (initial = null) => {
  const header = document.createElement("div");
  header.innerHTML = '<span data-library-list-column="name"></span><span data-library-list-column="type"></span><span data-library-list-column="origin"></span>';
  const columns = [...header.querySelectorAll("[data-library-list-column]")];
  [300, 150, 150].forEach((width, i) => columns[i].setRect({ width }));
  const handles = ["name", "type", "origin"].map(name => {
    const handle = document.createElement("button");
    handle.setAttribute("data-library-column-resize", name);
    header.append(handle);
    return handle;
  });
  const container = document.createElement("div");
  document.body.append(header, container);
  const state = { widths: initial };
  bindLibraryListColumnResizers({ handles, header, container, state });
  return { header, container, handles, state, template: () => container.style.getPropertyValue("--nexus-library-list-columns") };
};

test("colunas: arrastar mede as colunas, aplica a grade nos dois elementos e respeita o mínimo", () => {
  const ui = mountColumns();
  const [name] = ui.handles;
  fire(name, "pointerdown", { button: 0, clientX: 100, pointerId: 4 });
  assert.equal(name.capturedPointer, 4, "o ponteiro é capturado");
  fire(name, "pointermove", { clientX: 160 });
  assert.equal(ui.template(), "360px 150px 150px");
  assert.equal(ui.header.style.getPropertyValue("--nexus-library-list-columns"), "360px 150px 150px");
  fire(name, "pointermove", { clientX: -500 });
  assert.equal(ui.state.widths[0], LIBRARY_LIST_COLUMN_MIN[0], "nunca abaixo do mínimo");
  fire(name, "pointerup");
  const frozen = ui.template();
  fire(name, "pointermove", { clientX: 900 });
  assert.equal(ui.template(), frozen, "depois de soltar, o movimento é ignorado");
  assert.equal(name.listenerCount("pointermove"), 0);
});

test("colunas: só o botão principal inicia o arrasto", () => {
  const ui = mountColumns();
  fire(ui.handles[1], "pointerdown", { button: 2, clientX: 0, pointerId: 1 });
  assert.equal(ui.handles[1].listenerCount("pointermove"), 0);
  assert.equal(ui.state.widths, null);
});

test("colunas: setas ajustam em 8px e Shift em 24px; preventDefault evita rolagem", () => {
  const ui = mountColumns();
  const event = fire(ui.handles[1], "keydown", { key: "ArrowRight" });
  assert.equal(event.defaultPrevented, true);
  assert.equal(ui.state.widths[1], 158);
  fire(ui.handles[1], "keydown", { key: "ArrowRight", shiftKey: true });
  assert.equal(ui.state.widths[1], 182);
  fire(ui.handles[1], "keydown", { key: "ArrowLeft", shiftKey: true });
  fire(ui.handles[1], "keydown", { key: "ArrowLeft", shiftKey: true });
  fire(ui.handles[1], "keydown", { key: "ArrowLeft", shiftKey: true });
  fire(ui.handles[1], "keydown", { key: "ArrowLeft", shiftKey: true });
  assert.equal(ui.state.widths[1], LIBRARY_LIST_COLUMN_MIN[1]);
  assert.equal(fire(ui.handles[1], "keydown", { key: "Enter" }).defaultPrevented, false);
});

test("colunas: larguras preservadas pela janela são reaplicadas ao religar", () => {
  const ui = mountColumns([400, 120, 130]);
  assert.equal(ui.template(), "400px 120px 130px");
});

const mountPanels = (sizes = normalizeLibraryPanelSizes(undefined)) => {
  const appRoot = document.createElement("div");
  const root = document.createElement("div");
  root.innerHTML = '<div data-library-resize="sidebar" role="separator"></div><div data-library-resize="inspector" role="separator"></div>';
  appRoot.append(root); document.body.append(appRoot);
  bindLibraryPanelResizers({ root, appRoot, sizes });
  const [sidebar, inspector] = root.querySelectorAll("[data-library-resize]");
  const css = name => appRoot.style.getPropertyValue(name);
  return { appRoot, sidebar, inspector, sizes, css };
};

test("painéis: valores iniciais, limites ARIA e variáveis CSS (inclui o token histórico)", () => {
  const ui = mountPanels();
  assert.equal(ui.css("--nexus-library-navigation-width"), "200px");
  assert.equal(ui.css("--nexus-library-sidebar-width"), "200px");
  assert.equal(ui.css("--nexus-library-inspector-width"), "200px");
  assert.deepEqual([ui.sidebar.getAttribute("aria-valuemin"), ui.sidebar.getAttribute("aria-valuemax"), ui.sidebar.getAttribute("aria-valuenow")], ["200", "360", "200"]);
  assert.deepEqual([ui.inspector.getAttribute("aria-valuemin"), ui.inspector.getAttribute("aria-valuemax")], ["200", "460"]);
});

test("painéis: arrastar a barra lateral cresce para a direita; o inspetor cresce para a esquerda", () => {
  const ui = mountPanels();
  fire(ui.sidebar, "pointerdown", { button: 0, clientX: 200, pointerId: 1 });
  assert.ok(ui.sidebar.classList.contains("is-resizing"));
  fire(ui.sidebar, "pointermove", { clientX: 250 });
  assert.equal(ui.css("--nexus-library-navigation-width"), "250px");
  assert.equal(ui.css("--nexus-library-sidebar-width"), "250px", "token histórico acompanha");
  assert.equal(ui.sidebar.getAttribute("aria-valuenow"), "250");
  fire(ui.sidebar, "pointermove", { clientX: 9999 });
  assert.equal(ui.sizes.navigation, 360, "limite máximo");
  fire(ui.sidebar, "pointerup");
  assert.ok(!ui.sidebar.classList.contains("is-resizing"), "classe de arrasto removida ao soltar");

  fire(ui.inspector, "pointerdown", { button: 0, clientX: 800, pointerId: 2 });
  fire(ui.inspector, "pointermove", { clientX: 700 });
  assert.equal(ui.css("--nexus-library-inspector-width"), "300px");
  fire(ui.inspector, "pointercancel");
  assert.ok(!ui.inspector.classList.contains("is-resizing"), "cancelamento também encerra");
  assert.equal(ui.inspector.listenerCount("pointermove"), 0);
});

test("painéis: perder a captura do ponteiro encerra o arrasto", () => {
  const ui = mountPanels();
  fire(ui.sidebar, "pointerdown", { button: 0, clientX: 0, pointerId: 1 });
  fire(ui.sidebar, "lostpointercapture");
  assert.ok(!ui.sidebar.classList.contains("is-resizing"));
  fire(ui.sidebar, "pointermove", { clientX: 100 });
  assert.equal(ui.sizes.navigation, 200);
});

test("painéis: teclado (10px, Shift 25px, direção invertida no inspetor) respeita limites", () => {
  const ui = mountPanels();
  fire(ui.sidebar, "keydown", { key: "ArrowRight" });
  assert.equal(ui.sizes.navigation, 210);
  fire(ui.sidebar, "keydown", { key: "ArrowLeft", shiftKey: true });
  assert.equal(ui.sizes.navigation, 200, "mínimo da navegação (200px)");
  fire(ui.inspector, "keydown", { key: "ArrowLeft" });
  assert.equal(ui.sizes.inspector, 210, "no inspetor, seta para a esquerda alarga");
  for (let i = 0; i < 40; i += 1) fire(ui.inspector, "keydown", { key: "ArrowRight", shiftKey: true });
  assert.equal(ui.sizes.inspector, 200, "mínimo do inspetor");
});

test("tamanhos preservados são normalizados (inválidos, negativos e fora do intervalo)", () => {
  assert.deepEqual(normalizeLibraryPanelSizes({ navigation: "abc", inspector: -5 }), { navigation: 200, inspector: 200 });
  assert.deepEqual(normalizeLibraryPanelSizes({ navigation: 1000, inspector: 10 }), { navigation: 360, inspector: 200 });
  assert.equal(clampPanelWidth(250.6, 200, 200, 360), 251);
});
