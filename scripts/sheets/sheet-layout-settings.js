const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Normalize the persisted Canvas dimensions edited by the Actor Sheet.
 * Width and height describe the Canvas, not the outer ApplicationV2 window.
 */
export function normalizeSheetCanvasDimensions(layout = {}, key, rawValue) {
  const currentWidth = Number(layout.width) || 800;
  const currentHeight = Number(layout.height) || 800;
  const width = key === "width"
    ? clamp(Number(rawValue) || 800, 800, 1000)
    : clamp(currentWidth, 800, 1000);
  const height = key === "height"
    ? clamp(Number(rawValue) || 800, 300, 3000)
    : clamp(currentHeight, 300, 3000);
  return Object.freeze({ width, height });
}

/** Normalize dimensions already stored on a layout without resetting valid values. */
export function normalizeSheetCanvasLayoutDimensions(layout = {}) {
  return normalizeSheetCanvasDimensions(layout, "width", layout.width);
}

/**
 * Fit the outer sheet window around the configured Canvas while respecting
 * the current viewport. The Canvas keeps its own persisted dimensions.
 */
export function getSheetWindowDimensions({
  width = 800,
  height = 800,
  viewportWidth = 1280,
  viewportHeight = 800
} = {}) {
  const safeWidth = Number.isFinite(Number(viewportWidth)) ? Number(viewportWidth) : 1280;
  const safeHeight = Number.isFinite(Number(viewportHeight)) ? Number(viewportHeight) : 800;
  const canvasWidth = Number.isFinite(Number(width)) ? Number(width) : 800;
  const canvasHeight = Number.isFinite(Number(height)) ? Number(height) : 800;
  const appWidth = clamp(canvasWidth + 40, 800, Math.max(800, safeWidth - 24));
  const maxAppHeight = Math.max(500, safeHeight - 24);
  const appHeight = clamp(Math.min(canvasHeight + 100, safeHeight - 24), 500, maxAppHeight);
  return Object.freeze({ width: appWidth, height: appHeight });
}
