/**
 * Coordinates optimistic previews and debounced Actor resource-value writes.
 * Preview callbacks run synchronously; persistence is flushed on blur/change
 * and during sheet teardown so replacing the Inspector cannot drop an edit.
 */
export function createActorSheetResourceValueEditor({
  persist,
  preview,
  rollback,
  delay = 180,
  setTimer = setTimeout,
  clearTimer = clearTimeout
} = {}) {
  if (typeof persist !== "function") throw new TypeError("persist must be a function");
  if (typeof preview !== "function") throw new TypeError("preview must be a function");

  const pending = new Map();
  const versions = new WeakMap();
  const inFlight = new Set();

  const clearRecordTimer = record => {
    if (record?.timer == null) return;
    clearTimer(record.timer);
    record.timer = null;
  };

  const flush = async input => {
    const record = pending.get(input);
    if (!record) return false;
    pending.delete(input);
    clearRecordTimer(record);

    const task = Promise.resolve().then(() => persist(record));
    inFlight.add(task);
    try {
      await task;
      return true;
    } catch (error) {
      if (versions.get(input) === record.version && typeof rollback === "function") {
        try { rollback(record, error); } catch (rollbackError) {
          console.error("NEXUS | Falha ao restaurar a prévia de um recurso.", rollbackError);
        }
      }
      return false;
    } finally {
      inFlight.delete(task);
    }
  };

  const schedule = (input, value) => {
    if (!input || (typeof input !== "object" && typeof input !== "function")) {
      throw new TypeError("A edição precisa estar associada ao campo de origem.");
    }
    const previous = pending.get(input);
    clearRecordTimer(previous);
    const version = (versions.get(input) ?? 0) + 1;
    versions.set(input, version);
    const record = { ...value, input, version, timer: null };

    // The visible preview must not wait for the persistence debounce.
    preview(record);
    record.timer = setTimer(() => { void flush(input); }, Math.max(0, Number(delay) || 0));
    pending.set(input, record);
    return record;
  };

  const flushAll = async () => {
    const queued = [...pending.keys()].map(input => flush(input));
    await Promise.all([...queued, ...inFlight]);
  };

  return {
    schedule,
    flush,
    flushAll,
    dispose: flushAll,
    get pendingCount() { return pending.size; }
  };
}
