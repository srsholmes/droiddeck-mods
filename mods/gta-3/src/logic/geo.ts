export interface Spot {
  x: number;
  y: number;
}
export const metres = (a: Spot, b: Spot) => Math.hypot(b.x - a.x, b.y - a.y);

/** Degrees from a to b: 0 north, 90 east. */
export const bearing = (a: Spot, b: Spot) => ((Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI + 360) % 360;

/** Calm numbers: they change in steps of 10 m, and nobody needs "1237 m". */
export function distanceText(m: number): string {
  if (m < 10) return "Here";
  return m < 995 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
/** Where the line from `from` to `to` leaves the box; `to` itself when it lies inside. */
export function atEdge(from: Spot, to: Spot, box: Box): Spot & { off: boolean } {
  if (to.x >= box.left && to.x <= box.right && to.y >= box.top && to.y <= box.bottom) return { ...to, off: false };
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const tx = dx > 0 ? (box.right - from.x) / dx : dx < 0 ? (box.left - from.x) / dx : Infinity;
  const ty = dy > 0 ? (box.bottom - from.y) / dy : dy < 0 ? (box.top - from.y) / dy : Infinity;
  const t = Math.max(0, Math.min(tx, ty));
  return { x: from.x + dx * t, y: from.y + dy * t, off: true };
}
