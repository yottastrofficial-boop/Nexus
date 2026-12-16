/**
 * Share one in-flight asynchronous build per object key.
 * Rejected builds are evicted; deleting a pending entry allows a fresh build
 * without letting the old promise replace the new cache entry.
 */
export function getOrCreateWeakPromise(cache, key, factory) {
  if (!cache || typeof cache.get !== "function" || typeof cache.set !== "function"
    || typeof cache.delete !== "function" || typeof factory !== "function") {
    throw new TypeError("Cache assíncrono inválido.");
  }
  if (key === null || (typeof key !== "object" && typeof key !== "function")) {
    return Promise.resolve().then(factory);
  }
  const existing = cache.get(key);
  if (existing) return existing;
  const pending = Promise.resolve().then(factory);
  cache.set(key, pending);
  pending.catch(() => {
    if (cache.get(key) === pending) cache.delete(key);
  });
  return pending;
}
