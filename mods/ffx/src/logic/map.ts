/** The area's paths as the page draws them. No drawing here. */
export type Point = readonly [number, number];
export interface Mesh {
  angle: number;
  points: number[];
  triangles: number[];
}

/** Field to screen, in field units: x to the right, y down, turned the way the game's own map is. */
export function turned(angle: number) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return (x: number, z: number): Point => [x * c - z * s, -(x * s + z * c)];
}

/** Degrees on the screen, clockwise, 0 is up. */
export const heading = (face: number, angle: number) => 90 - ((face + angle) * 180) / Math.PI;

export interface Shape {
  /** Each triangle's corners, turned. */
  triangles: [Point, Point, Point][];
  centers: Point[];
  neighbours: number[][];
  box: { x: number; y: number; w: number; h: number };
  /** How wide a path is, roughly: twice the area over the outline's length. */
  width: number;
}

const far = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function shape(mesh: Mesh): Shape {
  const turn = turned(mesh.angle);
  const triangles: Shape["triangles"] = [];
  const edges = new Map<string, number[]>();
  const at = (i: number): Point => turn(mesh.points[2 * i]!, mesh.points[2 * i + 1]!);
  for (let i = 0; i + 2 < mesh.triangles.length; i += 3) {
    const t: [Point, Point, Point] = [at(mesh.triangles[i]!), at(mesh.triangles[i + 1]!), at(mesh.triangles[i + 2]!)];
    const n = triangles.push(t) - 1;
    /* by place, not by number: the game repeats points where two pieces meet */
    const names = t.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`);
    for (const [a, b] of [
      [0, 1],
      [1, 2],
      [2, 0],
    ] as const) {
      const key = [names[a]!, names[b]!].sort().join(" ");
      edges.set(key, [...(edges.get(key) ?? []), n]);
    }
  }
  const neighbours = triangles.map((): number[] => []);
  let outline = 0;
  for (const [key, sides] of edges) {
    for (const a of sides) for (const b of sides) if (a !== b) neighbours[a]!.push(b);
    if (sides.length === 1) {
      const [a, b] = key.split(" ").map((p) => p.split(",").map(Number) as unknown as Point);
      outline += far(a!, b!);
    }
  }
  const all = triangles.flat();
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const x = xs.reduce((a, b) => Math.min(a, b), Infinity);
  const y = ys.reduce((a, b) => Math.min(a, b), Infinity);
  const area = triangles.reduce((sum, [a, b, c]) => sum + Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2, 0);
  return {
    triangles,
    neighbours,
    centers: triangles.map(([a, b, c]) => [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3]),
    box: { x, y, w: xs.reduce((a, b) => Math.max(a, b), -Infinity) - x || 1, h: ys.reduce((a, b) => Math.max(a, b), -Infinity) - y || 1 },
    width: outline ? (2 * area) / outline : 1,
  };
}

/** The triangle under a point, or the nearest one. */
export function triangleAt(s: Shape, p: Point): number {
  let best = 0;
  let least = Infinity;
  for (let i = 0; i < s.triangles.length; i++) {
    const [a, b, c] = s.triangles[i]!;
    const side = (u: Point, v: Point) => (v[0] - u[0]) * (p[1] - u[1]) - (v[1] - u[1]) * (p[0] - u[0]);
    const [d, e, f] = [side(a, b), side(b, c), side(c, a)];
    if ((d >= 0 && e >= 0 && f >= 0) || (d <= 0 && e <= 0 && f <= 0)) return i;
    const away = Math.min(far(p, a), far(p, b), far(p, c), far(p, s.centers[i]!));
    if (away < least) [least, best] = [away, i];
  }
  return best;
}

/** For every triangle the next one on the way to the goal. -1: there is no way. */
export function waysTo(s: Shape, goal: Point): { next: Int32Array; length: Float64Array } {
  const next = new Int32Array(s.triangles.length).fill(-1);
  const length = new Float64Array(s.triangles.length).fill(Infinity);
  const start = triangleAt(s, goal);
  length[start] = 0;
  next[start] = start;
  /* a heap of [length, triangle] */
  const heap: [number, number][] = [[0, start]];
  const swap = (a: number, b: number) => ([heap[a], heap[b]] = [heap[b]!, heap[a]!]);
  while (heap.length) {
    const [d, u] = heap[0]!;
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1;
        const m = l + 1 < heap.length && heap[l + 1]![0] < heap[l]![0] ? l + 1 : l;
        if (m >= heap.length || heap[m]![0] >= heap[i]![0]) break;
        swap(i, m);
        i = m;
      }
    }
    if (d > length[u]!) continue;
    for (const v of s.neighbours[u]!) {
      const to = d + far(s.centers[u]!, s.centers[v]!);
      if (to >= length[v]!) continue;
      length[v] = to;
      next[v] = u;
      let i = heap.push([to, v]) - 1;
      for (let up = (i - 1) >> 1; i > 0 && heap[up]![0] > heap[i]![0]; i = up, up = (i - 1) >> 1) swap(i, up);
    }
  }
  return { next, length };
}

/** The way from you to the goal, smoothed. Empty when the paths don't connect. */
export function route(s: Shape, ways: ReturnType<typeof waysTo>, you: Point, goal: Point): Point[] {
  let at = triangleAt(s, you);
  if (ways.next[at] === -1) return [];
  const line: Point[] = [you];
  while (ways.next[at] !== at) line.push(s.centers[(at = ways.next[at]!)]!);
  line.push(goal);
  let smooth = line;
  for (let n = 0; n < 14; n++) {
    smooth = smooth.map((p, i) => {
      const [a, b] = [smooth[i - 1], smooth[i + 1]];
      return a && b ? [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4] : p;
    });
  }
  return smooth;
}

/** Where the way comes from as it nears the goal: its last point at least this far away. The very end can double back. */
export const comingFrom = (way: Point[], goal: Point, least: number): Point | undefined => way.filter((p) => far(p, goal) >= least).at(-1) ?? way[0];

const SQUARE = 40;

/** The squares of 40 units you have been near, as the game remembers them. */
export function explored(fog: Point, bits: string) {
  const has = (col: number, row: number) => {
    const n = row * 64 + col;
    return col >= 0 && row >= 0 && col < 64 && row < 64 && ((parseInt(bits.substr((n >> 3) * 2, 2), 16) >> (n & 7)) & 1) === 1;
  };
  return {
    seen: (x: number, z: number) => has(Math.floor((x - fog[0]) / SQUARE), Math.floor((fog[1] - z) / SQUARE)),
    /** Runs of seen squares side by side, as corners in the field. */
    strips(): [Point, Point, Point, Point][] {
      const out: [Point, Point, Point, Point][] = [];
      for (let row = 0; row < 64; row++) {
        for (let col = 0; col < 64; col++) {
          if (!has(col, row)) continue;
          const from = col;
          while (has(col + 1, row)) col++;
          const [x1, x2] = [fog[0] + from * SQUARE, fog[0] + (col + 1) * SQUARE];
          const [z1, z2] = [fog[1] - row * SQUARE, fog[1] - (row + 1) * SQUARE];
          out.push([
            [x1, z1],
            [x2, z1],
            [x2, z2],
            [x1, z2],
          ]);
        }
      }
      return out;
    },
  };
}

export interface Frame {
  scale: number;
  /** Screen position of a turned point: p * scale + shift. */
  x: number;
  y: number;
  /** The whole area is in sight. */
  whole: boolean;
}

/** The narrowest a path may be drawn, in px. */
const PATH_PX = 11;

/** Fits the area in a box; an area too big to read that way is shown around you instead. */
export function frame(s: Shape, w: number, h: number, margin: number, you?: Point, whole = false): Frame {
  const { box } = s;
  const fit = Math.min((w - 2 * margin) / box.w, (h - 2 * margin) / box.h);
  const least = PATH_PX / s.width;
  if (whole || !you || fit >= least) {
    const scale = Math.min(fit, 160 / s.width);
    return { scale, x: w / 2 - (box.x + box.w / 2) * scale, y: h / 2 - (box.y + box.h / 2) * scale, whole: true };
  }
  const keep = (size: number, from: number, length: number, at: number) => {
    const long = length * least;
    if (long <= size - 2 * margin) return size / 2 - (from + length / 2) * least;
    return Math.min(margin - from * least, Math.max(size - margin - (from + length) * least, size / 2 - at * least));
  };
  return { scale: least, x: keep(w, box.x, box.w, you[0]), y: keep(h, box.y, box.h, you[1]), whole: false };
}

/** Whether a triangle and an upright box share any ground: no line along a side of either keeps them apart. */
function touches(t: Point[], x: number, y: number, w: number, h: number): boolean {
  const corners: Point[] = [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
  const axes: Point[] = [[1, 0], [0, 1], ...t.map((p, i): Point => [p[1] - t[(i + 1) % 3]![1], t[(i + 1) % 3]![0] - p[0]])];
  return axes.every(([ax, ay]) => {
    const a = t.map((p) => p[0] * ax + p[1] * ay);
    const b = corners.map((p) => p[0] * ax + p[1] * ay);
    return Math.max(...a) > Math.min(...b) && Math.max(...b) > Math.min(...a);
  });
}

export type Corner = "bottom left" | "bottom right" | "top left" | "top right";

/** The first corner of the view where a note of this size covers no path. */
export function freeCorner(s: Shape, f: Frame, w: number, h: number, note: { w: number; h: number }): Corner | undefined {
  const at: [Corner, number, number][] = [
    ["bottom left", 0, h - note.h],
    ["bottom right", w - note.w, h - note.h],
    ["top left", 0, 0],
    ["top right", w - note.w, 0],
  ];
  return at.find(([, x, y]) => !s.triangles.some((t) => touches(t, (x - f.x) / f.scale, (y - f.y) / f.scale, note.w / f.scale, note.h / f.scale)))?.[0];
}

/** Room the marker needs around its middle, in px: left, top, right, bottom. A portrait on a diamond, and an arrow around it turned this way. */
export function markerRoom(turn: number | undefined): [number, number, number, number] {
  const a = ((turn ?? 0) * Math.PI) / 180;
  const tips: Point[] =
    turn === undefined
      ? []
      : [
          [0, -46],
          [10, -31],
          [-10, -31],
        ].map(([x, y]) => [x! * Math.cos(a) - y! * Math.sin(a), x! * Math.sin(a) + y! * Math.cos(a)]);
  const least = (now: number, axis: 0 | 1, sign: 1 | -1) => Math.ceil(Math.max(now, ...tips.map((p) => p[axis] * sign)));
  return [least(34, 0, -1), least(38, 1, -1), least(34, 0, 1), least(34, 1, 1)];
}

/** Moves a point in from the edges when what is drawn around it would be cut. */
export const kept = (p: Point, w: number, h: number, [l, t, r, b]: [number, number, number, number]): Point => [
  Math.min(w - r, Math.max(l, p[0])),
  Math.min(h - b, Math.max(t, p[1])),
];
