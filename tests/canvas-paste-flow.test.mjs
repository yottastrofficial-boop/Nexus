import test from "node:test";
import assert from "node:assert/strict";
import { mountCanvasPasteFixture } from "./helpers/canvas-paste-fixture.mjs";
import { fire } from "./helpers/mini-dom.mjs";
import { createGroupClipboardPayload } from "../scripts/core/group-clipboard.js";

// Executa o código real de `activateCanvasInteractions` (atalho Ctrl+V, remapeamento de ids,
// geometria e histórico) sobre um DOM simulado. A ficha é um registrador: o que NÃO é
// exercitado aqui é a renderização no Foundry e a persistência real em `actor.update`.


const makeLayout = () => ({
  width: 800, height: 800, gridSize: 20,
  components: [
    { id: "cmp-a", type: "text", x: 100, y: 100, w: 120, h: 60, stackOrder: 0 },
    { id: "cmp-b", type: "text", x: 260, y: 100, w: 120, h: 60, stackOrder: 1 },
    { id: "cmp-c", type: "text", x: 400, y: 300, w: 100, h: 40, stackOrder: 2 }
  ],
  groups: [
    { id: "grp-p", parentGroupId: "", componentIds: ["cmp-a"], geometryMode: "fixed", frame: { x: 80, y: 80, w: 320, h: 140 },
      childOrder: [{ type: "component", id: "cmp-a" }, { type: "group", id: "grp-c" }] },
    { id: "grp-c", parentGroupId: "grp-p", componentIds: ["cmp-b"], geometryMode: "fixed", frame: { x: 240, y: 90, w: 150, h: 100 },
      childOrder: [{ type: "component", id: "cmp-b" }] }
  ]
});
const payloadOf = (layout, selection) => createGroupClipboardPayload({ groups: layout.groups, components: layout.components, ...selection });

const withFixture = async (options, body) => {
  const fixture = await mountCanvasPasteFixture(options);
  try { return await body(fixture); } finally { fixture.restore(); }
};
const newest = (before, after) => after.filter(item => !before.some(old => old.id === item.id));

test("1. cola apenas componentes: cópia com id novo, deslocada pela grade e no topo da pilha", async () => {
  const layout = makeLayout();
  await withFixture({ layout, clipboard: payloadOf(layout, { selectedComponentIds: ["cmp-c"] }) }, async fx => {
    const before = structuredClone(layout.components);
    await fx.pressPaste();
    assert.equal(fx.writes.length, 1);
    const [copy] = newest(before, fx.writes[0].components);
    assert.notEqual(copy.id, "cmp-c");
    assert.match(copy.id, /^cmp-/);
    assert.deepEqual([copy.x, copy.y], [420, 320]);
    assert.equal(copy.stackOrder, 3, "acima do maior stackOrder existente");
    assert.equal(fx.writes[0].groups.length, 2, "nenhum grupo criado");
  });
});

test("1b. aceita a área de transferência antiga (lista simples de componentes)", async () => {
  const layout = makeLayout();
  await withFixture({ layout, clipboard: [structuredClone(layout.components[2])] }, async fx => {
    await fx.pressPaste();
    assert.equal(fx.writes[0].components.length, 4);
  });
});

test("2. cola apenas grupos (caminho que usa translateGroupFrame): moldura deslocada e id novo", async () => {
  const layout = makeLayout();
  const clipboard = { components: [], groups: [{ id: "grp-solo", parentGroupId: "", componentIds: [], geometryMode: "fixed", frame: { x: 40, y: 500, w: 200, h: 100 } }] };
  await withFixture({ layout, clipboard }, async fx => {
    const before = structuredClone(layout.groups);
    await fx.pressPaste();
    assert.equal(fx.writes.length, 1, "a colagem foi concluída, sem ReferenceError");
    const [copy] = newest(before, fx.writes[0].groups);
    assert.ok(copy && copy.id !== "grp-solo");
    assert.deepEqual(copy.frame, { x: 60, y: 520, w: 200, h: 100 });
    assert.equal(fx.writes[0].components.length, 3);
  });
});

const pasteMixed = async fx => {
  const beforeComponents = structuredClone(fx.layout.components), beforeGroups = structuredClone(fx.layout.groups);
  await fx.pressPaste();
  const written = fx.writes[0];
  return { written, components: newest(beforeComponents, written.components), groups: newest(beforeGroups, written.groups) };
};
const mixedClipboard = layout => payloadOf(layout, { selectedComponentIds: ["cmp-c"], selectedGroupIds: ["grp-p"] });

test("3. cola componentes e grupos juntos", async () => {
  const layout = makeLayout();
  await withFixture({ layout, clipboard: mixedClipboard(layout) }, async fx => {
    const { components, groups } = await pasteMixed(fx);
    assert.equal(components.length, 3, "cmp-a, cmp-b (membros dos grupos) e cmp-c");
    assert.equal(groups.length, 2);
  });
});

test("4. grupos aninhados preservam a hierarquia, os membros e a ordem de filhos com ids novos", async () => {
  const layout = makeLayout();
  await withFixture({ layout, clipboard: mixedClipboard(layout) }, async fx => {
    const { components, groups } = await pasteMixed(fx);
    const at = (x, y) => components.find(component => component.x === x && component.y === y);
    const copyA = at(120, 120), copyB = at(280, 120);
    const parent = groups.find(group => !group.parentGroupId), child = groups.find(group => group.parentGroupId);
    assert.ok(copyA && copyB && parent && child);
    assert.equal(child.parentGroupId, parent.id, "a cópia filha aponta para a cópia do pai, não para o original");
    assert.deepEqual(parent.componentIds, [copyA.id]);
    assert.deepEqual(child.componentIds, [copyB.id]);
    assert.deepEqual(parent.childOrder, [{ type: "component", id: copyA.id }, { type: "group", id: child.id }]);
    assert.deepEqual(child.childOrder, [{ type: "component", id: copyB.id }]);
  });
});

test("5. preserva a posição relativa entre grupos e componentes (tudo desloca igual)", async () => {
  const layout = makeLayout();
  await withFixture({ layout, clipboard: mixedClipboard(layout) }, async fx => {
    const { components, groups } = await pasteMixed(fx);
    const original = Object.fromEntries(layout.components.map(component => [component.id, component]));
    const copyA = components.find(component => component.x === 120 && component.y === 120);
    const parent = groups.find(group => !group.parentGroupId), child = groups.find(group => group.parentGroupId);
    assert.deepEqual([copyA.x - original["cmp-a"].x, copyA.y - original["cmp-a"].y], [20, 20]);
    assert.deepEqual([parent.frame.x - 80, parent.frame.y - 80], [20, 20]);
    assert.deepEqual([child.frame.x - 240, child.frame.y - 90], [20, 20]);
    assert.deepEqual([parent.frame.w, parent.frame.h], [320, 140], "tamanho da moldura intacto");
    assert.equal(copyA.x - parent.frame.x, original["cmp-a"].x - 80, "distância entre o grupo e o membro mantida");
  });
});

test("6. gera ids novos sem duplicação, mesmo em colagens repetidas", async () => {
  const layout = makeLayout();
  await withFixture({ layout, clipboard: mixedClipboard(layout) }, async fx => {
    await fx.pressPaste();
    // A colagem real altera o layout em memória; a segunda usa o mesmo clipboard.
    await fx.pressPaste();
    const final = fx.writes.at(-1);
    const componentIds = final.components.map(component => component.id), groupIds = final.groups.map(group => group.id);
    assert.equal(new Set(componentIds).size, componentIds.length);
    assert.equal(new Set(groupIds).size, groupIds.length);
    assert.equal(componentIds.length, 3 + 3 + 3);
    assert.equal(groupIds.length, 2 + 2 + 2);
  });
});

test("7. registra um único ponto de desfazer, antes de alterar os dados, e seleciona a raiz colada", async () => {
  const layout = makeLayout();
  await withFixture({ layout, clipboard: mixedClipboard(layout) }, async fx => {
    await fx.pressPaste();
    assert.deepEqual(fx.events, ["history", "write"], "o histórico é capturado antes da gravação");
    assert.equal(fx.history.length, 1);
    assert.equal(fx.history[0].components.length, 3, "o ponto de desfazer guarda o estado anterior à colagem");
    assert.equal(fx.history[0].groups.length, 2);
    const parent = fx.writes[0].groups.find(group => !group.parentGroupId && !["grp-p"].includes(group.id));
    assert.deepEqual([...fx.sheet._selectedGroupIds], [parent.id]);
  });
});

test("8. não cria histórico nem grava quando a colagem não pode alterar nada", async () => {
  const layout = makeLayout();
  await withFixture({ layout, clipboard: { components: [], groups: [] } }, async fx => {
    const event = await fx.pressPaste();
    assert.deepEqual([fx.history.length, fx.writes.length], [0, 0]);
    assert.equal(event.defaultPrevented, false, "área de transferência vazia: o atalho não é consumido");
  });
  await withFixture({ layout: makeLayout(), clipboard: mixedClipboard(makeLayout()), layoutMissing: true }, async fx => {
    await fx.pressPaste();
    assert.deepEqual([fx.history.length, fx.writes.length], [0, 0], "sem layout ativo");
  });
  await withFixture({ layout: makeLayout(), clipboard: mixedClipboard(makeLayout()), mode: "play" }, async fx => {
    await fx.pressPaste();
    assert.deepEqual([fx.history.length, fx.writes.length], [0, 0], "fora do modo de edição");
  });
});

// ---- Lote 6B: cenários ainda não cobertos ----

test("9. menu de contexto real: 'Colar' habilitado com clipboard, cola pelo mesmo fluxo e grava uma vez", async () => {
  const layout = makeLayout();
  await withFixture({ layout, clipboard: payloadOf(layout, { selectedComponentIds: ["cmp-c"] }) }, async fx => {
    const { item } = fx.openContextMenu();
    const paste = item("Colar");
    assert.ok(paste, "o menu real foi aberto");
    assert.equal(paste.disabled === true || paste.getAttribute("aria-disabled") === "true", false);
    fire(paste, "click");
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(fx.events, ["history", "write"]);
    assert.equal(fx.writes[0].components.length, 4);
  });
});

test("9b. menu de contexto: 'Colar' fica desabilitado e não grava com clipboard vazio", async () => {
  const layout = makeLayout();
  await withFixture({ layout, clipboard: { components: [], groups: [] } }, async fx => {
    const paste = fx.openContextMenu().item("Colar");
    assert.ok(paste);
    assert.equal(paste.disabled === true || paste.getAttribute("aria-disabled") === "true", true);
    fire(paste, "click");
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual([fx.history.length, fx.writes.length], [0, 0]);
  });
});

test("10. Ctrl+V dentro de um campo de texto não cola componentes no canvas", async () => {
  const layout = makeLayout();
  await withFixture({ layout, clipboard: payloadOf(layout, { selectedComponentIds: ["cmp-c"] }) }, async fx => {
    const field = globalThis.document.createElement("input");
    fx.canvas.appendChild(field);
    const event = await fx.pressPaste({ target: field });
    assert.deepEqual([fx.history.length, fx.writes.length], [0, 0]);
    assert.equal(event.defaultPrevented, false, "o campo mantém o comportamento nativo de colar texto");
  });
});

test("11. falha ao gravar: sem passo de desfazer falso, erro comunicado, clipboard e seleção intactos", async () => {
  const layout = makeLayout();
  const clipboard = payloadOf(layout, { selectedComponentIds: ["cmp-c"] });
  await withFixture({ layout, clipboard, writeFails: true }, async fx => {
    const snapshot = structuredClone(clipboard);
    let rendered = 0; fx.sheet.render = () => { rendered += 1; };
    const selection = new Set(["cmp-a"]); fx.sheet._selectedIds = selection;
    const event = await fx.pressPaste();
    assert.equal(event.defaultPrevented, true);
    assert.deepEqual(fx.events, ["history", "write", "discard"], "o histórico capturado é descartado quando a gravação falha");
    assert.equal(fx.history.length, 0, "nenhuma entrada falsa em desfazer");
    assert.equal(fx.notifications.length, 1, "o usuário é avisado");
    assert.match(fx.notifications[0], /colar/i);
    assert.equal(rendered, 0, "sem render após a falha");
    assert.equal(fx.sheet._selectedIds, selection, "seleção anterior preservada");
    assert.deepEqual(fx.sheet._clipboard, snapshot, "clipboard permanece utilizável");
  });
});

test("12. menu de contexto: 'Colar' habilitado quando o clipboard tem apenas grupos", async () => {
  const layout = makeLayout();
  const clipboard = { components: [], groups: [{ id: "grp-solo", parentGroupId: "", componentIds: [], geometryMode: "fixed", frame: { x: 40, y: 500, w: 200, h: 100 } }] };
  await withFixture({ layout, clipboard }, async fx => {
    const paste = fx.openContextMenu().item("Colar");
    assert.ok(paste);
    assert.equal(paste.disabled === true || paste.getAttribute("aria-disabled") === "true", false);
    fire(paste, "click");
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(fx.writes.length, 1);
    assert.equal(fx.writes[0].groups.length, 3);
  });
});
