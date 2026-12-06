/** The remaining page-navigation portal lives outside the Actor Sheet DOM. */
export function isTargetInsideSheetFloatingUI(sheet, target) {
  if (!target) return false;
  const portal = document.querySelector(`[data-nexus-floating-for="${CSS.escape(String(sheet?.id ?? ""))}"]`);
  return !!portal?.contains?.(target);
}
