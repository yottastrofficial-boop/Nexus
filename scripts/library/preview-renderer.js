/**
 * Shared rendering primitives for universal Library previews.
 * Only NEXUS-owned inert DOM nodes are scaled; imported markup is never executed.
 */
export function getLibraryPreviewScale({
  contentWidth = 1, contentHeight = 1, viewportWidth = 1, viewportHeight = 1, maxScale = 1
} = {}) {
  const values = [contentWidth, contentHeight, viewportWidth, viewportHeight, maxScale].map(Number);
  if (values.some(value => !Number.isFinite(value) || value <= 0)) return 0;
  const [width, height, targetWidth, targetHeight, limit] = values;
  return Math.min(targetWidth / width, targetHeight / height, limit);
}
export function getLibraryPreviewRenderer(resource = {}) {
  if (resource?.kind === "theme" || resource?.reference?.builtin === "font") return "scaled-dom";
  if (resource?.thumbnail || resource?.kind === "media" || resource?.kind === "asset") return "raster";
  if (["component", "composition", "layout", "template", "style", "logic", "document"].includes(resource?.kind)) return "typed";
  return "icon";
}
export function createLibraryPreviewFrame(content, {
  contentWidth = 280, contentHeight = 200, viewportWidth = 64, viewportHeight = 64, kind = "resource"
} = {}) {
  if (!content || typeof content.nodeType !== "number") throw new TypeError("A miniatura precisa de um elemento visual próprio do NEXUS.");
  const scale = getLibraryPreviewScale({ contentWidth, contentHeight, viewportWidth, viewportHeight });
  if (!scale) throw new RangeError("As dimensões da miniatura precisam ser positivas.");
  const frame = document.createElement("span");
  frame.className = "nexus-library-preview-frame";
  frame.dataset.previewRenderer = "scaled-dom";
  frame.dataset.previewKind = String(kind);
  frame.style.setProperty("--nexus-library-preview-width", Number(viewportWidth) + "px");
  frame.style.setProperty("--nexus-library-preview-height", Number(viewportHeight) + "px");
  const stage = document.createElement("span");
  stage.className = "nexus-library-scaled-preview-stage";
  stage.style.width = Number(contentWidth) + "px";
  stage.style.height = Number(contentHeight) + "px";
  stage.style.transform = "translate(-50%, -50%) scale(" + scale + ")";
  stage.append(content);
  frame.append(stage);
  return frame;
}
