/** Fixed logical Canvas: constrained viewports scroll instead of scaling. */
export function computeCanvasFitScale() { return 1; }
export function installCanvasFit(root) {
  const canvas = root?.querySelector?.(".nexus-canvas");
  if (!canvas) return () => {};
  canvas.style?.setProperty?.("--nexus-fit-scale", "1");
  return () => {};
}
