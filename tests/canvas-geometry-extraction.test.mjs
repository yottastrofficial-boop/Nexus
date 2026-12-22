import test from "node:test";
import assert from "node:assert/strict";
import { clampCanvasBox, computeMoveAlignment, computeResizeAlignment, getResizeEdge, getRectsUnion, findBestAlignmentMatch, getAxisAnchors } from "../scripts/core/canvas-geometry.js";

// Oráculo: cópia LITERAL das implementações que viviam como closures em canvas-interactions.js (antes da extração).
// As funções puras devem produzir resultados idênticos em milhares de entradas pseudoaleatórias (semente fixa).
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const legacyClampBox = (b, l) => { b.x = Math.round(b.x); b.y = Math.round(b.y); b.w = Math.round(Math.max(20, Math.min(b.w, l.width - b.x))); b.h = Math.round(Math.max(20, Math.min(b.h, l.height - b.y))); b.x = Math.round(clamp(b.x, 0, l.width - b.w)); b.y = Math.round(clamp(b.y, 0, l.height - b.h)); return b; };
const legacyAnchors = (r, axis) => axis === "x" ? [r.x, r.x + r.w / 2, r.x + r.w] : [r.y, r.y + r.h / 2, r.y + r.h];
const legacyAlignMove = (starts, dx, dy, targets) => {
  const moved = starts.map(s => ({ x: s.x + dx, y: s.y + dy, w: s.w, h: s.h }));
  const mx = findBestAlignmentMatch(moved, targets, "x", 7), my = findBestAlignmentMatch(moved, targets, "y", 7);
  const lines = []; if (mx) { dx += mx.delta; lines.push({ axis: "v", pos: mx.pos, distance: mx.distance, labelAt: mx.labelAt }); } if (my) { dy += my.delta; lines.push({ axis: "h", pos: my.pos, distance: my.distance, labelAt: my.labelAt }); }
  return { dx, dy, lines };
};
const legacyAlignResize = (box, targets, direction) => {
  const lines = [];
  for (const axis of ["x", "y"]) {
    const edge = axis === "x" ? (direction.includes("w") ? "w" : direction.includes("e") ? "e" : null) : (direction.includes("n") ? "n" : direction.includes("s") ? "s" : null);
    if (!edge) continue;
    const start = axis === "x" ? box.x : box.y, size = axis === "x" ? box.w : box.h;
    const candidates = edge === "e" || edge === "s" ? [{ v: start + size, factor: 1 }, { v: start + size / 2, factor: 0.5 }] : [{ v: start, factor: 1 }, { v: start + size / 2, factor: 0.5 }];
    let best = null;
    for (const own of candidates) for (const target of targets) for (const other of legacyAnchors(target, axis)) {
      const delta = other - own.v; if (Math.abs(delta) <= 7 && (!best || Math.abs(delta) < Math.abs(best.delta))) best = { delta, pos: other, factor: own.factor };
    }
    if (best) { const amount = best.delta / best.factor; if (axis === "x") { if (edge === "w") { box.x += amount; box.w -= amount; } else box.w += amount; } else { if (edge === "n") { box.y += amount; box.h -= amount; } else box.h += amount; } lines.push({ axis: axis === "x" ? "v" : "h", pos: best.pos }); }
  }
  return { box, lines };
};
const legacyEdgeAt = (r, x, y) => { const t = 7; const n = y <= t, s = y >= r.height - t, w = x <= t, east = x >= r.width - t; return `${n ? "n" : s ? "s" : ""}${w ? "w" : east ? "e" : ""}` || null; };

let seed = 20261221;
const rand = (min, max) => { seed = (seed * 1664525 + 1013904223) >>> 0; return min + (seed / 2 ** 32) * (max - min); };
const randRect = () => ({ x: Math.round(rand(0, 700)), y: Math.round(rand(0, 700)), w: Math.round(rand(20, 200)), h: Math.round(rand(20, 200)) });
const directions = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];

test("getAxisAnchors e findBestAlignmentMatch continuam a base (âncoras = início, centro, fim)", () => {
  assert.deepEqual(getAxisAnchors({ x: 10, y: 20, w: 40, h: 60 }, "x"), legacyAnchors({ x: 10, y: 20, w: 40, h: 60 }, "x"));
  assert.deepEqual(getAxisAnchors({ x: 10, y: 20, w: 40, h: 60 }, "y"), [20, 50, 80]);
});

test("clampCanvasBox == implementação anterior (3000 caixas, inclusive fora dos limites) e altera no lugar", () => {
  const layout = { width: 800, height: 600 };
  for (let i = 0; i < 3000; i++) {
    const raw = { x: rand(-100, 900), y: rand(-100, 700), w: rand(-10, 1000), h: rand(-10, 800) };
    const expected = legacyClampBox({ ...raw }, layout), subject = { ...raw };
    assert.equal(clampCanvasBox(subject, layout), subject, "devolve a mesma caixa");
    assert.deepEqual(subject, expected);
  }
});

test("computeMoveAlignment == implementação anterior (movimentos com e sem encaixe)", () => {
  let snapped = 0;
  for (let i = 0; i < 2000; i++) {
    const starts = Array.from({ length: 1 + (i % 3) }, randRect), targets = Array.from({ length: i % 6 }, randRect);
    const dx = Math.round(rand(-80, 80)), dy = Math.round(rand(-80, 80));
    const expected = legacyAlignMove(starts, dx, dy, targets), actual = computeMoveAlignment(starts, dx, dy, targets);
    assert.deepEqual(actual, expected);
    if (expected.lines.length) snapped++;
  }
  assert.ok(snapped > 100, `o teste exercita encaixes reais (${snapped})`);
});

test("computeResizeAlignment == implementação anterior e NÃO altera a caixa de entrada", () => {
  let snapped = 0;
  for (let i = 0; i < 3000; i++) {
    const box = randRect(), targets = Array.from({ length: i % 5 }, randRect), direction = directions[i % directions.length];
    const input = structuredClone(box);
    const expected = legacyAlignResize(structuredClone(box), targets, direction), actual = computeResizeAlignment(box, targets, direction);
    assert.deepEqual(actual, expected);
    assert.deepEqual(box, input, "entrada intacta");
    if (expected.lines.length) snapped++;
  }
  assert.ok(snapped > 100, `exercita encaixes reais (${snapped})`);
});

test("getResizeEdge == implementação anterior (bordas, cantos, miolo)", () => {
  const rect = { width: 120, height: 80 };
  for (let x = -2; x <= 124; x += 1) for (let y = -2; y <= 84; y += 1) assert.equal(getResizeEdge(rect, x, y), legacyEdgeAt(rect, x, y), `${x},${y}`);
  assert.equal(getResizeEdge(rect, 60, 40), null);
  assert.equal(getResizeEdge(rect, 1, 1), "nw");
  assert.equal(getResizeEdge(rect, 119, 79), "se");
});

test("getRectsUnion: envelope dos retângulos; lista vazia = null", () => {
  assert.equal(getRectsUnion([]), null);
  assert.deepEqual(getRectsUnion([{ x: 10, y: 20, w: 30, h: 40 }, { x: 100, y: 5, w: 10, h: 10 }]), { x: 10, y: 5, w: 100, h: 55 });
});

// ---- Limites e entradas inválidas (caracterização) ----
test("clampCanvasBox: limites idênticos ao comportamento anterior (NaN, layout menor que o mínimo, tamanho zero/negativo)", () => {
  const cases = [
    [{ x: NaN, y: 1, w: 50, h: 50 }, { width: 800, height: 800 }],
    [{ x: 10, y: 10, w: 500, h: 500 }, { width: 10, height: 10 }],
    [{ x: 0, y: 0, w: 0, h: -5 }, { width: 800, height: 800 }],
    [{ x: 799.6, y: 799.6, w: 100, h: 100 }, { width: 800, height: 800 }]
  ];
  for (const [box, layout] of cases) assert.deepEqual(clampCanvasBox({ ...box }, layout), legacyClampBox({ ...box }, layout));
});

test("computeResizeAlignment: direção ausente/não textual não lança e não alinha (antes lançava TypeError)", () => {
  for (const direction of [undefined, null, "", 42]) {
    const result = computeResizeAlignment({ x: 0, y: 0, w: 50, h: 50 }, [{ x: 3, y: 0, w: 10, h: 10 }], direction);
    assert.deepEqual(result, { box: { x: 0, y: 0, w: 50, h: 50 }, lines: [] });
  }
});

test("computeMoveAlignment: sem origem/alvos devolve o deslocamento recebido; tolerância personalizada é respeitada", () => {
  assert.deepEqual(computeMoveAlignment([], 5, 5, []), { dx: 5, dy: 5, lines: [] });
  const starts = [{ x: 0, y: 0, w: 10, h: 10 }], targets = [{ x: 14, y: 400, w: 10, h: 10 }];
  assert.equal(computeMoveAlignment(starts, 0, 0, targets, 7).lines.length, 1);
  assert.equal(computeMoveAlignment(starts, 0, 0, targets, 2).lines.length, 0);
});

test("funções puras não dependem de DOM/Foundry (módulos carregam e rodam sem globais de navegador)", async () => {
  const { readFile } = await import("node:fs/promises");
  for (const file of ["../scripts/core/canvas-geometry.js", "../scripts/library/catalog-sorting.js"]) {
    const source = await readFile(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(source, /\b(document|window|globalThis|game|foundry|ui|Hooks|Element|HTMLElement)\b\./, file);
    assert.doesNotMatch(source, /^import .*(sheets|actor-sheet)/m, "sem import de ficha/DOM");
  }
});
