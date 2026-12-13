/**
 * Returns true when a DOM target belongs to a floating ApplicationV2 window
 * owned by the supplied Actor sheet.
 *
 * Panels are portaled outside the sheet root, so document-level interaction
 * handlers must use this owner marker instead of treating every portal click
 * as an external interaction.
 */
export function isOwnedFloatingPanelTarget(target, sheetId) {
  const element = target?.nodeType === 1 ? target : (target?.parentElement ?? target);
  const floatingRoot = element?.closest?.("[data-nexus-floating-for]");
  const ownerId = floatingRoot?.dataset?.nexusFloatingFor;
  return ownerId != null && String(ownerId) === String(sheetId ?? "");
}
