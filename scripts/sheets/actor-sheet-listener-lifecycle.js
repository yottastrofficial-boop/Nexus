const CLEANUP_KEYS = [
  "_nexusSheetLibraryContextCleanup",
  "_nexusCreateGroupClickCleanup",
  "_nexusPendingResourceValueSavesCleanup",
  "_nexusPropertyPickerWindowCleanup"
];

/**
 * Disposes global listeners and pending work owned by the Actor Sheet event
 * activation. Safe to call repeatedly, including during rerender and close.
 */
export function disposeActorSheetListenerResources(sheet) {
  const errors = [];
  if (!sheet || typeof sheet !== "object") return errors;

  for (const key of CLEANUP_KEYS) {
    const cleanup = sheet[key];
    sheet[key] = null;
    if (typeof cleanup !== "function") continue;
    try {
      cleanup();
    } catch (error) {
      errors.push({ key, error });
    }
  }

  return errors;
}
