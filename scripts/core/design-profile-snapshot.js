/**
 * Recovery snapshot of a raw design profile that is about to be converted to the current schema.
 *
 * Pure helpers (no Foundry, no DOM). Rules:
 * - A profile is read and migrated in memory only; nothing is persisted on read.
 * - The snapshot is taken ONCE, right before the first save of a profile whose stored
 *   schemaVersion is older than the current one.
 * - An existing valid snapshot is never overwritten.
 * - There is no automatic downgrade: restoring is an explicit action that writes the raw copy back.
 */
import { DESIGN_PROFILE_SCHEMA_VERSION } from "./design-profile.js";

export const DESIGN_PROFILE_SNAPSHOT_FORMAT = "NEXUS-DESIGN-SNAPSHOT/1";

const isRecord = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);

/** True when the stored raw profile has an explicit schemaVersion older than the current one. */
export function needsLegacySnapshot(raw) {
  if (!isRecord(raw) || raw.schemaVersion === undefined) return false;
  const version = Number(raw.schemaVersion);
  return Number.isInteger(version) && version >= 1 && version < DESIGN_PROFILE_SCHEMA_VERSION;
}

export function isValidLegacySnapshot(snapshot) {
  return isRecord(snapshot) && snapshot.format === DESIGN_PROFILE_SNAPSHOT_FORMAT
    && Number.isInteger(snapshot.fromSchemaVersion) && isRecord(snapshot.profile);
}

/** Builds a snapshot (deep copy of the raw profile) or null when none is needed. Does not mutate the input. */
export function createLegacySnapshot(raw, { now = () => new Date().toISOString() } = {}) {
  if (!needsLegacySnapshot(raw)) return null;
  return {
    format: DESIGN_PROFILE_SNAPSHOT_FORMAT,
    capturedAt: now(),
    fromSchemaVersion: Number(raw.schemaVersion),
    toSchemaVersion: DESIGN_PROFILE_SCHEMA_VERSION,
    profile: JSON.parse(JSON.stringify(raw))
  };
}

/**
 * Decides what to store: returns the existing valid snapshot untouched, a new one, or null.
 * `existing` is whatever is currently stored next to the profile.
 */
export function resolveLegacySnapshot(existing, raw, options) {
  if (isValidLegacySnapshot(existing)) return existing;
  return createLegacySnapshot(raw, options);
}
