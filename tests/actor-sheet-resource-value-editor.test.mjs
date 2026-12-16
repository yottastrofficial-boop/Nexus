import test from "node:test";
import assert from "node:assert/strict";
import { createActorSheetResourceValueEditor } from "../scripts/sheets/actor-sheet-resource-value-editor.js";

function createScheduler() {
  let nextId = 0;
  const timers = new Map();
  return {
    setTimer(callback) {
      const id = ++nextId;
      timers.set(id, callback);
      return id;
    },
    clearTimer(id) { timers.delete(id); },
    runAll() {
      const callbacks = [...timers.values()];
      timers.clear();
      for (const callback of callbacks) callback();
    },
    get size() { return timers.size; }
  };
}

test("applies the preview synchronously and persists only the latest value after debounce", async () => {
  const scheduler = createScheduler();
  const previews = [];
  const persisted = [];
  const input = {};
  const editor = createActorSheetResourceValueEditor({
    delay: 180,
    setTimer: scheduler.setTimer,
    clearTimer: scheduler.clearTimer,
    preview: record => previews.push(record.value),
    persist: async record => persisted.push(record.value)
  });

  editor.schedule(input, { path: "resources.pv.value", value: 8 });
  assert.deepEqual(previews, [8]);
  editor.schedule(input, { path: "resources.pv.value", value: 6 });
  assert.deepEqual(previews, [8, 6]);
  assert.equal(scheduler.size, 1);

  scheduler.runAll();
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(persisted, [6]);
  assert.equal(editor.pendingCount, 0);
});

test("flushes pending edits immediately on blur/change and during teardown", async () => {
  const scheduler = createScheduler();
  const persisted = [];
  const editor = createActorSheetResourceValueEditor({
    setTimer: scheduler.setTimer,
    clearTimer: scheduler.clearTimer,
    preview: () => {},
    persist: async record => persisted.push([record.path, record.value])
  });
  const first = {}, second = {};

  editor.schedule(first, { path: "resources.pv.value", value: 7 });
  await editor.flush(first);
  assert.equal(scheduler.size, 0);

  editor.schedule(second, { path: "resources.pv.max", value: 12 });
  await editor.dispose();
  assert.deepEqual(persisted, [["resources.pv.value", 7], ["resources.pv.max", 12]]);
  assert.equal(editor.pendingCount, 0);
});

test("does not roll back a newer optimistic edit when an older save fails", async () => {
  const scheduler = createScheduler();
  const previews = [];
  const rollbacks = [];
  let rejectFirst;
  const editor = createActorSheetResourceValueEditor({
    setTimer: scheduler.setTimer,
    clearTimer: scheduler.clearTimer,
    preview: record => previews.push(record.value),
    persist: record => record.value === 5
      ? new Promise((resolve, reject) => { rejectFirst = reject; })
      : Promise.resolve(),
    rollback: record => rollbacks.push(record.value)
  });
  const input = {};

  editor.schedule(input, { path: "resources.pv.value", value: 5 });
  const firstFlush = editor.flush(input);
  await Promise.resolve();
  editor.schedule(input, { path: "resources.pv.value", value: 4 });
  rejectFirst(new Error("write failed"));
  await firstFlush;

  assert.deepEqual(previews, [5, 4]);
  assert.deepEqual(rollbacks, []);
  await editor.flush(input);
});
