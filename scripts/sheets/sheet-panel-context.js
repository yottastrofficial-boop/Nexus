/** The remaining page-navigation portal lives outside the Actor Sheet DOM. */
export function isTargetInsideSheetFloatingUI(sheet, target) {
  if (!target) return false;
  const portal = document.querySelector(`[data-nexus-floating-for="${String(sheet?.id ?? "").replace(/[^a-zA-Z0-9_-]/g, "")}"]`);
  return !!portal?.contains?.(target);
}
