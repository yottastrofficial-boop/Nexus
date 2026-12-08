/**
 * Tracks asynchronous render ownership for a single Actor sheet instance.
 *
 * A new render supersedes older render continuations. Closing the sheet
 * invalidates every continuation that has not completed yet.
 */
export function createSheetRenderLifecycle() {
  let generation = 0;

  return Object.freeze({
    beginRender() {
      generation += 1;
      return generation;
    },

    invalidate() {
      generation += 1;
      return generation;
    },

    isCurrent(candidate) {
      return candidate === generation;
    }
  });
}
