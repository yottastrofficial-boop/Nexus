const finite = (value, fallback) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

/**
 * Keeps the root and current location visible, then retains the nearest parent
 * breadcrumbs that fit. A null result means the complete path fits.
 */
export function getVisibleBreadcrumbIndices(widths, availableWidth, {
  separatorWidth = 6,
  gap = 4,
  ellipsisWidth = 20
} = {}) {
  const values = Array.from(widths ?? [], width => Math.max(24, finite(width, 24)));
  if (!values.length) return [];
  const width = Math.max(0, finite(availableWidth, 0));
  const separator = Math.max(0, finite(separatorWidth, 6)) + Math.max(0, finite(gap, 4));
  const total = values.reduce((sum, value) => sum + value, 0) +
    Math.max(0, values.length - 1) * separator;
  if (total <= width || values.length < 3) return values.map((_, index) => index);

  const last = values.length - 1;
  const visible = new Set([0, last]);
  let used = values[0] + values[last] + Math.max(20, finite(ellipsisWidth, 20)) + separator * 2;
  for (let index = last - 1; index >= 1; index--) {
    const candidate = used + values[index] + separator;
    if (candidate > width) break;
    visible.add(index);
    used = candidate;
  }
  return [...visible].sort((left, right) => left - right);
}

const boundedDimension = (value, fallback, minimum) =>
  clamp(finite(value, fallback), minimum, 1000);

/** Resolve the best available dimensions without mutating the drag payload. */
export function getLibraryDropDimensions(entry, componentTypes = {}) {
  const components = Array.isArray(entry?.components) ? entry.components : [];
  if ((entry?.kind === "group" || entry?.collection === "groups") && components.length) {
    const bounds = components.map(item => {
      const definition = componentTypes[String(item?.type ?? "")];
      const width = boundedDimension(item?.w ?? item?.width ?? definition?.w, 220, 40);
      const height = boundedDimension(item?.h ?? item?.height ?? definition?.h, 120, 30);
      return {
        x: finite(item?.x, 0),
        y: finite(item?.y, 0),
        width,
        height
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

  const componentType = String(entry?.type ?? entry?.componentType ?? "");
  const definition = componentTypes[componentType];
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
    top: rectHeight > 0 ? clamp(localY, height / 2, rectHeight - height / 2) : 0,
    scaleX,
    scaleY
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

/** Reads only the first item for the live preview; insertion still validates the full payload on drop. */
export function readLibraryDragEntry(dataTransfer) {
  try {
    const raw = dataTransfer?.getData?.("application/x-nexus-library-resource");
    if (!raw || raw.length > 1048576) return null;
    const payload = JSON.parse(raw);
    return Array.isArray(payload.resources) ? payload.resources[0] ?? null : payload;
  } catch {
    return null;
  }
}
