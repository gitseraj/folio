const sizes = new Map<string, { width: number; height: number }>();

/**
 * React Flow measures nodes after layout. Grouping needs those measured sizes
 * before a node has an explicit width/height, but measurements are transient
 * and should never enter the persisted document.
 */
export function setMeasuredSize(
  id: string,
  size: { width: number; height: number },
): void {
  const previous = sizes.get(id);
  if (
    previous &&
    Math.abs(previous.width - size.width) < 0.5 &&
    Math.abs(previous.height - size.height) < 0.5
  ) {
    return;
  }

  sizes.set(id, size);
}

export function getMeasuredSize(
  id: string,
): { width: number; height: number } | undefined {
  return sizes.get(id);
}

export function clearMeasuredSize(id: string): void {
  sizes.delete(id);
}
