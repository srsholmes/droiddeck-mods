import type { Spot } from "@mods/gta-de";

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
