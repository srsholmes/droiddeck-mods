// Where the doors go on a small map of the place.
export interface Point {
  x: number;
  y: number;
}
export interface Places {
  doors: Point[];
  me?: Point;
}

const ROUNDS = 200;
/** The place may be stretched this much one way to fill the box; more would make it hard to recognise. */
const STRETCH = 1.3;
const between = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

/**
 * Fits the doors into a box, keeping the shape of the place, and pushes doors apart that are closer than `gap`.
 * The points it returns are centres, at least `margin` from the edge. Undefined when a place is unknown.
 */
export function layout(
  doors: readonly Partial<Point>[],
  me: Point | undefined,
  { width, height, margin, gap }: { width: number; height: number; margin: number; gap: number },
): Places | undefined {
  const at = doors.flatMap(({ x, y }) => (x !== undefined && y !== undefined ? [{ x, y }] : []));
  if (at.length !== doors.length || at.length < 2) return undefined;
  const [left, right] = [Math.min(...at.map((p) => p.x)), Math.max(...at.map((p) => p.x))];
  const [top, bottom] = [Math.min(...at.map((p) => p.y)), Math.max(...at.map((p) => p.y))];
  if (right === left && bottom === top) return undefined;
  const [fitX, fitY] = [(width - 2 * margin) / (right - left || 1e-9), (height - 2 * margin) / (bottom - top || 1e-9)];
  const [scaleX, scaleY] = [Math.min(fitX, fitY * STRETCH), Math.min(fitY, fitX * STRETCH)];
  const place = (p: Point): Point => ({
    x: between(width / 2 + (p.x - (left + right) / 2) * scaleX, margin, width - margin),
    y: between(height / 2 + (p.y - (top + bottom) / 2) * scaleY, margin, height - margin),
  });
  const out = at.map(place);
  for (let round = 0, moved = true; moved && round < ROUNDS; round++) {
    moved = false;
    for (let i = 0; i < out.length; i++)
      for (let j = i + 1; j < out.length; j++) {
        const [a, b] = [out[i]!, out[j]!];
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const far = Math.hypot(dx, dy);
        if (far >= gap - 0.5) continue;
        moved = true;
        const push = (gap - far) / 2;
        const [ux, uy] = far > 0.01 ? [dx / far, dy / far] : [1, 0];
        out[i] = { x: between(a.x - ux * push, margin, width - margin), y: between(a.y - uy * push, margin, height - margin) };
        out[j] = { x: between(b.x + ux * push, margin, width - margin), y: between(b.y + uy * push, margin, height - margin) };
      }
  }
  return { doors: out, me: me && place(me) };
}

export interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}
const LINE = 18; // height of a name, in px
const LETTER = 8.4; // about the width of one letter of a name
const AIR = 3;
const touch = (a: Box, b: Box) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const around = (p: Point, half: number): Box => ({ l: p.x - half, t: p.y - half, r: p.x + half, b: p.y + half });

/** Moves the player's dot beside any door it would cover, as near to the real direction as there is room. */
export function besideDoors(me: Point, doors: readonly Point[], reach: number, { width, height }: { width: number; height: number }): Point {
  const free = (p: Point) => doors.every((d) => Math.hypot(d.x - p.x, d.y - p.y) >= reach - 0.5);
  if (free(me)) return me;
  const door = doors.reduce((a, b) => (Math.hypot(b.x - me.x, b.y - me.y) < Math.hypot(a.x - me.x, a.y - me.y) ? b : a));
  const real = Math.atan2(me.y - door.y, me.x - door.x);
  for (let i = 0; i < 24; i++) {
    const turn = real + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 12);
    const p = { x: door.x + Math.cos(turn) * reach, y: door.y + Math.sin(turn) * reach };
    if (free(p) && p.x > 8 && p.y > 8 && p.x < width - 8 && p.y < height - 8) return p;
  }
  return me;
}

/**
 * Puts a name next to each point: below, right, left or above, or a little aside, wherever it touches nothing else and stays inside.
 * Undefined when there is no such place.
 */
export function nameBoxes(
  points: readonly { at: Point; half: number; name?: string }[],
  { width, height }: { width: number; height: number },
): (Box | undefined)[] {
  const taken = points.map(({ at, half }) => around(at, half));
  return points.map(({ at, half, name }) => {
    if (!name) return undefined;
    const w = name.length * LETTER;
    const [below, above] = [at.y + half + LINE / 2 + 1, at.y - half - LINE / 2 - 1];
    const [right, left] = [at.x + half + AIR + w / 2, at.x - half - AIR - w / 2];
    const centre = between(at.x, w / 2, Math.max(w / 2, width - w / 2)); // at the edge of the map the name slides inwards
    const spots: Point[] = [
      { x: centre, y: below },
      { x: right, y: at.y },
      { x: left, y: at.y },
      { x: centre, y: above },
      ...[half / 2, -half / 2].flatMap((d) => [right, left].map((x) => ({ x, y: at.y + d }))),
      ...[below, above].flatMap((y) => [w / 3, -w / 3].map((d) => ({ x: at.x + d, y }))),
    ];
    const box = spots
      .map(({ x, y }): Box => ({ l: x - w / 2, r: x + w / 2, t: y - LINE / 2, b: y + LINE / 2 }))
      .find((b) => b.l >= 0 && b.r <= width && b.t >= 0 && b.b <= height && !taken.some((o) => touch(b, o)));
    if (box) taken.push(box);
    return box;
  });
}
