// laneLogic.js - discrete lane selection for responsive keyboard/touch steering.
export function nearestLaneIndex(x, centers) {
  if (!Array.isArray(centers) || !centers.length) return 0;
  let index = 0, distance = Infinity;
  centers.forEach((center, i) => {
    const d = Math.abs((Number(x) || 0) - center);
    if (d < distance) { distance = d; index = i; }
  });
  return index;
}
export function stepLaneIndex(currentX, direction, centers) {
  if (!Array.isArray(centers) || !centers.length || !direction) return nearestLaneIndex(currentX, centers || []);
  const current = nearestLaneIndex(currentX, centers);
  return Math.max(0, Math.min(centers.length - 1, current + Math.sign(direction)));
}

// Screen-left is world +X in this camera layout, so lane index moves opposite screen direction.
export function laneDeltaForScreenDirection(direction) { return -Math.sign(Number(direction) || 0); }
