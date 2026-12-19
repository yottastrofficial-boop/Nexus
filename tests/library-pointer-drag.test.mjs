import test from "node:test";
import assert from "node:assert/strict";
import { startPointerDrag } from "../scripts/library/pointer-drag.js";

const makeHandle = ({ failCapture = false } = {}) => {
  const target = new EventTarget();
  target.captured = null;
  target.setPointerCapture = id => { if (failCapture) throw new Error("sem captura"); target.captured = id; };
  return target;
};
const fire = (handle, type, props = {}) => handle.dispatchEvent(Object.assign(new Event(type), props));

test("arrasto: captura o ponteiro, repassa movimentos e encerra uma única vez", () => {
  const handle = makeHandle();
  const moves = [];
  let finished = 0;
  startPointerDrag(handle, { pointerId: 7 }, { onMove: e => moves.push(e.clientX), onFinish: () => { finished += 1; } });
  assert.equal(handle.captured, 7);
  fire(handle, "pointermove", { clientX: 10 });
  fire(handle, "pointermove", { clientX: 20 });
  fire(handle, "pointerup");
  fire(handle, "pointercancel");
  fire(handle, "lostpointercapture");
  fire(handle, "pointermove", { clientX: 99 });
  assert.deepEqual(moves, [10, 20], "nada é repassado depois do fim");
  assert.equal(finished, 1, "onFinish roda uma vez mesmo com vários eventos de término");
});

test("arrasto: cancelamento e perda de captura também encerram", () => {
  for (const type of ["pointercancel", "lostpointercapture"]) {
    const handle = makeHandle();
    let finished = 0;
    startPointerDrag(handle, { pointerId: 1 }, { onFinish: () => { finished += 1; } });
    fire(handle, type);
    assert.equal(finished, 1, type);
  }
});

test("arrasto: falha ao capturar o ponteiro não impede o arrasto", () => {
  const handle = makeHandle({ failCapture: true });
  const moves = [];
  startPointerDrag(handle, { pointerId: 3 }, { onMove: e => moves.push(e.clientX) });
  fire(handle, "pointermove", { clientX: 5 });
  assert.deepEqual(moves, [5]);
});

test("arrasto: o encerramento manual retornado remove os listeners", () => {
  const handle = makeHandle();
  const moves = [];
  const stop = startPointerDrag(handle, { pointerId: 1 }, { onMove: e => moves.push(e.clientX) });
  stop();
  fire(handle, "pointermove", { clientX: 1 });
  assert.deepEqual(moves, []);
});
