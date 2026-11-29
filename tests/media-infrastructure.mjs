import assert from "node:assert/strict";
import { createMediaCapabilityService, createMediaProcessingPipeline, createBrowserMediaAdapter, createWorkerMediaAdapter } from "../scripts/core/media-service.js";
import { createFoundryMediaStorageAdapter, createExternalMediaStorageAdapter, createMediaStorageRouter, createIndexedDbMediaCache } from "../scripts/core/media-storage.js";
import { createResourceLifecycleManager } from "../scripts/core/resource-lifecycle.js";

const registry = {
  getFormat: id => id === "png" ? { id, kind: "image", label: "PNG", mimeTypes: ["image/png"], codecs: ["png"], containers: ["png"], foundryUpload: true } : null,
  findByExtension: ext => ext === "png" ? { id: "png", kind: "image", label: "PNG", mimeTypes: ["image/png"], codecs: ["png"], containers: ["png"], foundryUpload: true } : null,
  findByMimeType: mime => mime === "image/png" ? { id: "png", kind: "image", label: "PNG", mimeTypes: ["image/png"], codecs: ["png"], containers: ["png"], foundryUpload: true } : null
};
const environment = {
  createImageBitmap: async () => ({ width: 10, height: 10, close() {} }),
  document: { createElement: () => ({ canPlayType: () => "probably" }) }
};
const capability = createMediaCapabilityService({ registry, environment });
const png = new Blob([Uint8Array.from([137,80,78,71,13,10,26,10])], { type: "image/png" });
Object.defineProperty(png, "name", { value: "test.png" });
const inspected = await capability.inspect(png);
assert.equal(inspected.descriptor.formatId, "png");
const imageAdapter = createBrowserMediaAdapter(capability, environment);
const pipeline = createMediaProcessingPipeline({ capabilityService: capability, adapters: [imageAdapter] });
const decoded = await pipeline.process(png, "decodeImage");
assert.equal(decoded.adapterId, "nexus.browser.native");
assert.equal(decoded.result.width, 10);
const fallbackPipeline = createMediaProcessingPipeline({
  capabilityService: capability,
  adapters: [
    { id: "nexus.test.failing", priority: 20, formats: ["png"], operations: ["decodeImage"], supports: () => true,
      load: async () => ({ decodeImage: async () => { throw new Error("decoder incompatível"); } }) },
    { id: "nexus.test.fallback", priority: 10, formats: ["png"], operations: ["decodeImage"], supports: () => true,
      load: async () => ({ decodeImage: async () => ({ fallback: true }) }) }
  ]
});
const fallbackResult = await fallbackPipeline.process(png, "decodeImage");
assert.equal(fallbackResult.adapterId, "nexus.test.fallback");

let managedLoads = 0, managedUnloads = 0;
const resourceManager = createResourceLifecycleManager({ maxResidentBytes: 20, maxIdleBytes: 0 });
const managedPipeline = createMediaProcessingPipeline({
  capabilityService: capability,
  resourceManager,
  adapters: [{
    id: "nexus.test.managed",
    estimatedMemoryBytes: 12,
    formats: ["png"],
    operations: ["decodeImage"],
    load: async () => {
      managedLoads++;
      return { decodeImage: async () => ({ managed: true }) };
    },
    unload: async () => { managedUnloads++; }
  }]
});
assert.equal((await managedPipeline.process(png, "decodeImage")).result.managed, true);
assert.equal(resourceManager.stats().residentBytes, 0);
assert.equal(managedUnloads, 1);
await managedPipeline.process(png, "decodeImage");
assert.equal(managedLoads, 2);
assert.equal(managedUnloads, 2);

let uploads = 0;
const foundry = createFoundryMediaStorageAdapter({ FilePicker: { upload: async () => { uploads++; return { path: "test.png" }; } }, extensions: ["png"] });
const external = createExternalMediaStorageAdapter({ id: "nexus.test.external", supports: file => file.name.endsWith(".jxl"), upload: async () => ({ url: "https://storage.example/file.jxl" }) });
const storage = createMediaStorageRouter([foundry, external]);
assert.equal(storage.resolve(png).id, "nexus.foundry.storage");
assert.equal((await storage.upload({ file: png, path: "nexus/test.png" })).adapterId, "nexus.foundry.storage");
const jxl = new Blob(["jxl"], { type: "image/jxl" });
Object.defineProperty(jxl, "name", { value: "test.jxl" });
assert.equal(storage.resolve(jxl).id, "nexus.test.external");
assert.equal(uploads, 1);
await assert.rejects(() => foundry.upload({ file: jxl, path: "test.jxl" }), /não é aceita/);
await assert.rejects(() => storage.upload({ file: jxl, path: "../bad.jxl" }), /Caminho/);


function createFakeIndexedDB() {
  const stores = new Map();
  const makeRequest = value => {
    const request = { result: undefined, onsuccess: null, onerror: null };
    setTimeout(() => {
      request.result = typeof value === "function" ? value() : value;
      request.onsuccess?.();
    }, 0);
    return request;
  };
  const db = {
    objectStoreNames: { contains: name => stores.has(name) },
    createObjectStore(name) {
      const records = new Map();
      const store = {
        createIndex() {},
        put(record) { records.set(record.key, record); return makeRequest(record); },
        getAll() { return makeRequest(() => [...records.values()]); },
        get(key) { return makeRequest(() => records.get(String(key))); },
        delete(key) { records.delete(String(key)); },
        clear() { records.clear(); }
      };
      stores.set(name, store);
      return store;
    },
    transaction(name) {
      const transaction = { objectStore: () => stores.get(name), oncomplete: null, onerror: null, onabort: null };
      setTimeout(() => transaction.oncomplete?.(), 10);
      return transaction;
    }
  };
  return {
    open() {
      const request = { result: null, onupgradeneeded: null, onsuccess: null, onerror: null };
      setTimeout(() => {
        request.result = db;
        request.onupgradeneeded?.();
        request.onsuccess?.();
      }, 0);
      return request;
    }
  };
}

const mediaCache = createIndexedDbMediaCache({ indexedDBRef: createFakeIndexedDB(), maxBytes: 1024 * 1024 });
const oversizedBlob = new Blob([new Uint8Array(1024 * 1024 + 1)], { type: "image/png" });
const oversizedResult = await mediaCache.put("oversized", oversizedBlob);
assert.equal(oversizedResult.cached, false);
assert.equal(oversizedResult.reason, "exceeds-limit");
assert.equal(await mediaCache.get("oversized"), null,
  "A blob larger than the configured cache limit must not remain stored.");

const replacementCache = createIndexedDbMediaCache({ indexedDBRef: createFakeIndexedDB(), maxBytes: 1024 * 1024 });
await replacementCache.put("same-key", new Blob(["valid cached data"]));
const rejectedReplacement = await replacementCache.put("same-key", oversizedBlob);
assert.equal(rejectedReplacement.cached, false);
assert.equal(await replacementCache.get("same-key"), null,
  "Rejecting an oversized replacement must invalidate any stale value stored under the same key.");

const olderBlob = new Blob([new Uint8Array(700 * 1024)], { type: "image/png" });
const newerBlob = new Blob([new Uint8Array(700 * 1024)], { type: "image/png" });
await mediaCache.put("older", olderBlob);
const cacheResult = await mediaCache.put("newer", newerBlob);
assert.equal(cacheResult.cached, true);
assert.equal(cacheResult.cachedBytes, 700 * 1024);
assert.equal(await mediaCache.get("older"), null,
  "The oldest entry must be evicted until the cache is within its actual limit.");
assert.equal((await mediaCache.get("newer")).size, 700 * 1024);

const lruCache = createIndexedDbMediaCache({ indexedDBRef: createFakeIndexedDB(), maxBytes: 1536 * 1024 });
const originalNow = Date.now;
let logicalTime = 1000;
Date.now = () => (logicalTime += 100);
try {
  const mediumBlob = new Blob([new Uint8Array(600 * 1024)], { type: "image/png" });
  await lruCache.put("least-recent", mediumBlob);
  await lruCache.put("recently-used", mediumBlob);
  assert.equal((await lruCache.get("least-recent")).size, 600 * 1024);
  await lruCache.put("new-entry", mediumBlob);
  assert.equal(await lruCache.get("recently-used"), null,
    "A cache must evict the least recently accessed entry, not merely the oldest inserted entry.");
  assert.equal((await lruCache.get("least-recent")).size, 600 * 1024);
  assert.equal((await lruCache.get("new-entry")).size, 600 * 1024);
} finally {
  Date.now = originalNow;
}


class FakeWorker {
  constructor(url) { this.url = url; this.listeners = {}; this.terminated = false; }
  addEventListener(name, callback) { this.listeners[name] = callback; }
  postMessage(message) { queueMicrotask(() => this.listeners.message?.({ data: { id: message.id, ok: true, result: { operation: message.operation, bytes: message.payload.buffer.byteLength } } })); }
  terminate() { this.terminated = true; }
}
const workerAdapter = createWorkerMediaAdapter({
  id: "nexus.test.worker",
  workerUrl: "/systems/nexus/test-worker.js",
  formats: ["jpeg-xl"],
  operations: ["decodeImage"],
  WorkerClass: FakeWorker,
  baseUrl: "https://foundry.example/game"
});
const workerApi = await workerAdapter.load();
const workerResult = await workerApi.decodeImage({ file: new Blob(["jxl"]), descriptor: { formatId: "jpeg-xl" } });
assert.equal(workerResult.operation, "decodeImage");
assert.equal(workerResult.bytes, 3);
workerApi.dispose();
assert.throws(() => createWorkerMediaAdapter({
  id: "nexus.test.remote",
  workerUrl: "https://cdn.example/worker.js",
  operations: ["decodeImage"],
  WorkerClass: FakeWorker,
  baseUrl: "https://foundry.example/game"
}), /remotos/);

console.log("NEXUS media infrastructure: testes aprovados.");
