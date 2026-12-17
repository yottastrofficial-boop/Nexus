const finite = (value, fallback) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

const boundedDimension = (value, fallback, minimum) =>
  clamp(finite(value, fallback), minimum, 1000);

/** Resolve the best available dimensions without mutating the drag payload. */
export function getLibraryDropDimensions(entry, componentTypes = {}) {
  const components = Array.isArray(entry?.components) ? entry.components : [];
  if ((entry?.kind === "group" || entry?.collection === "groups") && components.length) {
    const bounds = components.map(item => {
      const definition = componentTypes[String(item?.type ?? "")];
      return {
        x: finite(item?.x, 0),
        y: finite(item?.y, 0),
        width: boundedDimension(item?.w ?? item?.width ?? definition?.w, 220, 40),
        height: boundedDimension(item?.h ?? item?.height ?? definition?.h, 120, 30)
      };
    });
    const left = Math.min(...bounds.map(item => item.x));
    const top = Math.min(...bounds.map(item => item.y));
    const right = Math.max(...bounds.map(item => item.x + item.width));
    const bottom = Math.max(...bounds.map(item => item.y + item.height));
    return {
      width: boundedDimension(right - left, 220, 40),
      height: boundedDimension(bottom - top, 120, 30)
    };
  }

  const definition = componentTypes[String(entry?.type ?? entry?.componentType ?? "")];
  const supplied = entry?.dimensions ?? entry?.size ?? entry?.bounds ?? {};
  return {
    width: boundedDimension(entry?.settings?.w ?? entry?.w ?? supplied.width ?? definition?.w, 220, 40),
    height: boundedDimension(entry?.settings?.h ?? entry?.h ?? supplied.height ?? definition?.h, 120, 30)
  };
}

/** Converts layout dimensions into a cursor-centred, canvas-bounded preview. */
export function getLibraryDropPreviewGeometry({
  canvasRect,
  clientX,
  clientY,
  layoutWidth = 800,
  layoutHeight = 800,
  dimensions = { width: 220, height: 120 }
} = {}) {
  const rectWidth = Math.max(0, finite(canvasRect?.width, 0));
  const rectHeight = Math.max(0, finite(canvasRect?.height, 0));
  const scaleX = rectWidth > 0 ? Math.max(0.01, finite(layoutWidth, 800) / rectWidth) : 1;
  const scaleY = rectHeight > 0 ? Math.max(0.01, finite(layoutHeight, 800) / rectHeight) : 1;
  const width = rectWidth > 0
    ? Math.min(rectWidth, Math.max(1, dimensions.width / scaleX))
    : Math.max(64, dimensions.width / scaleX);
  const height = rectHeight > 0
    ? Math.min(rectHeight, Math.max(1, dimensions.height / scaleY))
    : Math.max(48, dimensions.height / scaleY);
  const localX = finite(clientX, finite(canvasRect?.left, 0)) - finite(canvasRect?.left, 0);
  const localY = finite(clientY, finite(canvasRect?.top, 0)) - finite(canvasRect?.top, 0);
  return {
    width,
    height,
    left: rectWidth > 0 ? clamp(localX, width / 2, rectWidth - width / 2) : 0,
    top: rectHeight > 0 ? clamp(localY, height / 2, rectHeight - height / 2) : 0
  };
}

/** Converts the cursor-centred preview into the top-left layout position used by insertion. */
export function getLibraryDropPosition({
  canvasRect,
  clientX,
  clientY,
  layoutWidth = 800,
  layoutHeight = 800,
  dimensions = { width: 220, height: 120 },
  index = 0
} = {}) {
  const width = Math.max(1, finite(layoutWidth, 800));
  const height = Math.max(1, finite(layoutHeight, 800));
  const scaleX = canvasRect?.width > 0 ? width / canvasRect.width : 1;
  const scaleY = canvasRect?.height > 0 ? height / canvasRect.height : 1;
  const offset = Math.max(0, finite(index, 0)) * 24;
  const centerX = (finite(clientX, finite(canvasRect?.left, 0)) - finite(canvasRect?.left, 0)) * scaleX;
  const centerY = (finite(clientY, finite(canvasRect?.top, 0)) - finite(canvasRect?.top, 0)) * scaleY;
  return {
    x: clamp(centerX - dimensions.width / 2 + offset, 0, Math.max(0, width - dimensions.width)),
    y: clamp(centerY - dimensions.height / 2 + offset, 0, Math.max(0, height - dimensions.height))
  };
}

let activeLibraryDragPreview = null;

/** Keeps drag metadata available while DataTransfer contents are protected during dragover. */
export function setActiveLibraryDragPreview(payload) {
  const entries = Array.isArray(payload?.resources) && payload.resources.length
    ? payload.resources
    : payload && typeof payload === "object" ? [payload] : [];
  activeLibraryDragPreview = entries.length
    ? { entry: entries[0], count: entries.length }
    : null;
}

export function clearActiveLibraryDragPreview() {
  activeLibraryDragPreview = null;
}

/** Reads DataTransfer when available, otherwise uses same-document drag metadata. */
export function readLibraryDragPreview(dataTransfer) {
  try {
    const raw = dataTransfer?.getData?.("application/x-nexus-library-resource");
    if (raw && raw.length <= 1048576) {
      const payload = JSON.parse(raw);
      const entries = Array.isArray(payload.resources) && payload.resources.length
        ? payload.resources
        : payload && typeof payload === "object" ? [payload] : [];
      if (entries.length) return { entry: entries[0], count: entries.length };
    }
  } catch {}
  return activeLibraryDragPreview;
}
