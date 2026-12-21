import test from "node:test";
import assert from "node:assert/strict";
import { installMiniDom } from "./helpers/mini-dom.mjs";
import { createNexusExpressionEngine } from "../scripts/core/nexus-expression-engine.js";
import { createNexusChatService } from "../scripts/core/nexus-chat-service.js";

// Executa o código real de `createNexusChatService` (hook renderChatMessageHTML → bindLibraryReferenceControls →
// refreshLibraryReference) sobre o mini-DOM. Regressão: `documentRef` não declarado derrubava a atualização
// de referências sem imagem para "Referência indisponível".
const makeHooks = () => {
  const listeners = new Map();
  return { on(name, fn) { const id = Symbol(name); (listeners.get(name) ?? listeners.set(name, new Map()).get(name)).set(id, fn); return id; },
    off(name, id) { listeners.get(name)?.delete(id); }, emit(name, ...args) { for (const fn of listeners.get(name)?.values() ?? []) fn(...args); } };
};
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

const buildCard = (document, { withImage }) => {
  const root = document.createElement("div");
  const card = document.createElement("div");
  card.className = "nexus-chat-resource-card";
  card.setAttribute("data-nexus-resource-reference", "");
  card.dataset.nexusResourceReference = JSON.stringify({ providerId: "module.test", id: "entry-1" });
  const header = document.createElement("header"); card.appendChild(header);
  if (withImage) { const image = document.createElement("img"); image.className = "nexus-chat-resource-image"; card.appendChild(image); }
  for (const name of ["title", "description", "status"]) { const el = document.createElement("span"); el.setAttribute(`data-nexus-resource-${name}`, ""); card.appendChild(el); }
  root.appendChild(card);
  document.body.appendChild(root);
  return { root, card, status: card.querySelector("[data-nexus-resource-status]"), title: card.querySelector("[data-nexus-resource-title]") };
};

const run = async ({ withImage, resolve }) => {
  const dom = installMiniDom();
  try {
    const hooks = makeHooks();
    const service = createNexusChatService({ gameRef: { messages: {}, user: {}, nexus: { library: { resolve } } }, hooks, expressionEngine: createNexusExpressionEngine() });
    const parts = buildCard(dom.document, { withImage });
    hooks.emit("renderChatMessageHTML", {}, parts.root);
    await tick(); await tick();
    const result = { ...parts, images: parts.card.querySelectorAll("img.nexus-chat-resource-image") };
    service.destroy();
    return result;
  } finally { dom.restore(); }
};

test("referência sem imagem: a atualização cria a imagem do recurso e conclui com sucesso", async () => {
  const { status, title, images } = await run({ withImage: false, resolve: async () => ({ name: "Novo título", description: "d", thumbnail: "icons/example.webp" }) });
  assert.equal(status.textContent, "Referência atualizada.");
  assert.equal(title.textContent, "Novo título");
  assert.equal(images.length, 1);
  assert.equal(images[0].src, "icons/example.webp");
});

test("referência com imagem: atualiza a imagem existente sem duplicar", async () => {
  const { status, images } = await run({ withImage: true, resolve: async () => ({ name: "T", thumbnail: "icons/novo.webp" }) });
  assert.equal(status.textContent, "Referência atualizada.");
  assert.equal(images.length, 1);
  assert.equal(images[0].src, "icons/novo.webp");
});

test("recurso não resolvido: informa indisponibilidade sem lançar", async () => {
  const { status } = await run({ withImage: false, resolve: async () => null });
  assert.equal(status.textContent, "Referência indisponível.");
});
