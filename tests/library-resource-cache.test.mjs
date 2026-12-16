import test from "node:test";
import assert from "node:assert/strict";
import { getOrCreateWeakPromise } from "../scripts/core/library-resource-cache.js";

test("compartilha builds de metadados em andamento e remove rejeições do cache", async () => {
  const cache = new WeakMap();
  const key = {};
  let calls = 0;
  let resolveBuild;
  const factory = () => {
    calls++;
    return new Promise(resolve => { resolveBuild = resolve; });
  };
  const first = getOrCreateWeakPromise(cache, key, factory);
  const second = getOrCreateWeakPromise(cache, key, factory);
  await Promise.resolve();
  assert.equal(calls, 1);
  assert.strictEqual(first, second);
  resolveBuild(["metadata"]);
  assert.deepEqual(await first, ["metadata"]);

  const failedKey = {};
  await assert.rejects(
    getOrCreateWeakPromise(cache, failedKey, () => Promise.reject(new Error("build failed"))),
    /build failed/
  );
  await Promise.resolve();
  assert.equal(cache.has(failedKey), false);
});

test("invalidar um build pendente impede que ele substitua a nova entrada do cache", async () => {
  const cache = new WeakMap();
  const key = {};
  let resolveOld;
  const oldBuild = getOrCreateWeakPromise(cache, key, () => new Promise(resolve => { resolveOld = resolve; }));
  await Promise.resolve();
  cache.delete(key);
  const newBuild = getOrCreateWeakPromise(cache, key, async () => ["fresh"]);
  assert.notStrictEqual(oldBuild, newBuild);
  resolveOld(["stale"]);
  assert.deepEqual(await oldBuild, ["stale"]);
  assert.deepEqual(await newBuild, ["fresh"]);
  assert.strictEqual(cache.get(key), newBuild);
});
