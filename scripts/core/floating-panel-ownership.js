/**
 * Returns true when a DOM target belongs to a floating ApplicationV2 window
 * or a context menu owned by the supplied Actor sheet.
 *
 * Panels and context menus are portaled outside the sheet root, so document-level
 * interaction handlers must use their owner marker instead of treating every
 * portal click as an external interaction.
 */
export function isOwnedSheetInteractionTarget(target, sheetId) {
  const element = target?.nodeType === 1 ? target : (target?.parentElement ?? target);
  const ownerRoot = element?.closest?.("[data-nexus-floating-for], [data-nexus-sheet-interaction-owner]");
  const ownerId = ownerRoot?.dataset?.nexusFloatingFor ?? ownerRoot?.dataset?.nexusSheetInteractionOwner;
  return ownerId != null && String(ownerId) === String(sheetId ?? "");
}
