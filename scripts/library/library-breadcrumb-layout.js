const finite = (value, fallback) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

/**
 * Keeps the root and current location visible, then retains the nearest parent
 * breadcrumbs that fit in the available width.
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
