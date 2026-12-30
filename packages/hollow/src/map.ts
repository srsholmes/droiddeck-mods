/** Map arithmetic. Map units are the game's: y grows upwards. A view looks at (x, y) with `scale` CSS px per unit. */
export interface View {
  x: number;
  y: number;
  scale: number;
}
export interface Size {
  w: number;
  h: number;
}
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The zoom steps before the last one, CSS px per map unit; the last shows everything. A large map gets a step more in between. */
export function scales(rooms: readonly Box[], size: Size): number[] {
  const all = whole(rooms, size)?.scale ?? 34;
  return all < 18 ? [84, 48, 22, all] : [84, 48, all];
}

export function toScreen(view: View, size: Size, x: number, y: number): { x: number; y: number } {
  return { x: size.w / 2 + (x - view.x) * view.scale, y: size.h / 2 - (y - view.y) * view.scale };
}

/** The view after a finger moved by (dx, dy) CSS px. */
export function dragged(view: View, dx: number, dy: number): View {
  return { ...view, x: view.x - dx / view.scale, y: view.y + dy / view.scale };
}

/** Rooms are given by their middle. */
export function inView(view: View, size: Size, room: Box): boolean {
  const at = toScreen(view, size, room.x, room.y);
  const w = (room.w * view.scale) / 2 + 4;
  const h = (room.h * view.scale) / 2 + 4;
  return at.x + w > 0 && at.x - w < size.w && at.y + h > 0 && at.y - h < size.h;
}

/** Edges of all rooms, or undefined without rooms. */
export function bounds(rooms: readonly Box[]): { left: number; right: number; bottom: number; top: number } | undefined {
  if (rooms.length === 0) return undefined;
  return {
    left: Math.min(...rooms.map((r) => r.x - r.w / 2)),
    right: Math.max(...rooms.map((r) => r.x + r.w / 2)),
    bottom: Math.min(...rooms.map((r) => r.y - r.h / 2)),
    top: Math.max(...rooms.map((r) => r.y + r.h / 2)),
  };
}

/** Keeps the middle of the view over the map, so a drag cannot lose it. */
export function kept(view: View, rooms: readonly Box[]): View {
  const b = bounds(rooms);
  if (!b) return view;
  return { ...view, x: Math.min(b.right, Math.max(b.left, view.x)), y: Math.min(b.top, Math.max(b.bottom, view.y)) };
}

/** Where to look when the player's place is unknown: the middle of this area's rooms, else of everything. */
export function resting(rooms: readonly (Box & { zone: string })[], zone: string | undefined): { x: number; y: number } | undefined {
  const own = rooms.filter((r) => r.zone === zone);
  const b = bounds(own.length ? own : rooms);
  return b && { x: (b.left + b.right) / 2, y: (b.bottom + b.top) / 2 };
}

/** The view that shows every room, with some air around it. A small map is not blown up. */
export function whole(rooms: readonly Box[], size: Size): View | undefined {
  const b = bounds(rooms);
  if (!b || !size.w || !size.h) return undefined;
  const scale = Math.min(34, (size.w * 0.92) / Math.max(1, b.right - b.left), (size.h * 0.8) / Math.max(1, b.top - b.bottom));
  return { x: (b.left + b.right) / 2, y: (b.bottom + b.top) / 2, scale };
}

/**
 * Moves labels up until none covers another, or down where they would leave the top of the screen. Boxes are given by the middle of
 * their lower edge.
 * @param top The highest that edge may be.
 */
export function spread<T extends Box>(labels: readonly T[], top = -Infinity): T[] {
  const placed: T[] = [];
  for (const label of [...labels].sort((a, b) => b.y - a.y)) {
    const free = (from: number, way: 1 | -1) => {
      let y = from;
      const hit = () => placed.find((p) => Math.abs(p.x - label.x) < (p.w + label.w) / 2 && Math.abs(p.y - y) < (p.h + label.h) / 2);
      for (let other = hit(), n = 0; other && n < 20; other = hit(), n++) y = other.y + (way * (other.h + label.h)) / 2;
      return y;
    };
    const up = free(Math.max(top, label.y), -1);
    placed.push({ ...label, y: up >= top ? up : free(Math.max(top, label.y), 1) });
  }
  return placed;
}

/** Where an area's name goes: above the middle of its rooms. */
export function labelSpot(rooms: readonly (Box & { zone: string })[], zone: string): { x: number; y: number } | undefined {
  const b = bounds(rooms.filter((r) => r.zone === zone));
  return b && { x: (b.left + b.right) / 2, y: b.top };
}

/** One step of a glide towards a place: `ms` since the last step. Jumps when far away. */
export function glide(from: { x: number; y: number }, to: { x: number; y: number }, ms: number): { x: number; y: number; there: boolean } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const far = Math.hypot(dx, dy);
  if (far < 0.01 || far > 4) return { ...to, there: true };
  const part = 1 - Math.exp(-ms / 180);
  return { x: from.x + dx * part, y: from.y + dy * part, there: false };
}

/** A direction hint for something outside the view: a spot on the edge and the angle to it. Undefined when it is in view. */
export function edge(view: View, size: Size, x: number, y: number, margin: number): { x: number; y: number; angle: number } | undefined {
  const at = toScreen(view, size, x, y);
  if (at.x >= 0 && at.x <= size.w && at.y >= 0 && at.y <= size.h) return undefined;
  const dx = at.x - size.w / 2;
  const dy = at.y - size.h / 2;
  const part = Math.min((size.w / 2 - margin) / Math.abs(dx || 1e-6), (size.h / 2 - margin) / Math.abs(dy || 1e-6));
  return { x: size.w / 2 + dx * part, y: size.h / 2 + dy * part, angle: Math.atan2(dy, dx) };
}

/** The view after two fingers spread by `factor` around a point of the screen, which stays under them. */
export function zoomed(view: View, size: Size, factor: number, x: number, y: number, least: number, most: number): View {
  const scale = Math.min(most, Math.max(least, view.scale * factor));
  const [dx, dy] = [x - size.w / 2, y - size.h / 2];
  return { x: view.x + dx / view.scale - dx / scale, y: view.y - dy / view.scale + dy / scale, scale };
}

/** What the zoom button does next: one step further out, the last one being everything, or from there back to the closest. */
export function nextStep(steps: readonly number[], scale: number, whole: boolean): number {
  return whole ? steps[0]! : (steps.find((s) => s < scale * 0.93) ?? steps.at(-1)!);
}

/** The place on the map under a point of the screen. */
export function toMap(view: View, size: Size, x: number, y: number): { x: number; y: number } {
  return { x: view.x + (x - size.w / 2) / view.scale, y: view.y - (y - size.h / 2) / view.scale };
}
