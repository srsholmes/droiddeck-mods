import type { Green, Kind, Level, Solid } from "./level.ts";

/** What is painted: this many px a metre, with the metre (left, top) in its corner. */
export interface Frame {
  left: number;
  top: number;
  scale: number;
  width: number;
  height: number;
}
export type Pen = Pick<
  CanvasRenderingContext2D,
  "beginPath" | "moveTo" | "lineTo" | "closePath" | "fill" | "stroke" | "ellipse" | "fillRect" | "fillStyle" | "strokeStyle" | "lineWidth" | "lineJoin"
>;
type Colour = readonly [number, number, number];
/** Corners, x and y in turn, in px. */
type Corners = readonly number[];

/** The lamp is above on the left: shadows go to the lower right, this long for each metre of height. */
const SHADOW = [0.42, 0.5] as const;
const SHADOW_MOST = 24;
const LAMP = [-0.6, -0.8] as const;
/** The map is seen a little from below: what is high is drawn higher up, so that one sees the wall under the roof. Metres, never more than LIFT. */
const LIFT = 12;
export const lift = (high: number) => LIFT * (1 - Math.exp(-high / 26));

const mix = (a: Colour, b: Colour, t: number): Colour => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgb = (c: Colour, light = 1) => `rgb(${c.map((n) => Math.max(0, Math.min(255, Math.round(n * light)))).join()})`;
const clamp = (n: number, from: number, to: number) => Math.max(from, Math.min(to, n));
/** The same number from 0 to 1 for the same thing: two slabs beside each other should not be alike. */
const own = (s: { x: number; y: number }, n = 0) => {
  const k = Math.sin(s.x * 12.9898 + s.y * 78.233 + n * 37.7) * 43758.5453;
  return k - Math.floor(k);
};

const STREET: Colour = [66, 65, 71];
const GROUND: Partial<Record<Kind, Colour>> = { street: STREET, paved: [166, 154, 135], lawn: [82, 103, 55], water: [44, 108, 134] };
const SLAB: Colour = [140, 130, 115];
const THING: Record<Kind, Colour> = {
  plain: [178, 163, 139],
  house: [178, 158, 134],
  street: [90, 88, 92],
  paved: [182, 169, 147],
  stairs: [219, 204, 175],
  rail: [203, 214, 226],
  ledge: [236, 224, 199],
  bench: [178, 113, 62],
  planter: [188, 172, 146],
  barrier: [206, 198, 184],
  water: [58, 128, 154],
  lawn: [92, 114, 60],
  pole: [58, 60, 66],
  car: [120, 120, 126],
  kerb: [190, 180, 162],
  ramp: [205, 158, 108],
  statue: [196, 188, 172],
};
const BRONZE: Colour = [88, 148, 126];
const ROOFS: readonly Colour[] = [[152, 88, 66], [174, 142, 108], [112, 104, 108], [140, 112, 92], [96, 98, 110], [160, 124, 84]]; // prettier-ignore
const CARS: readonly Colour[] = [[178, 52, 40], [60, 92, 138], [214, 204, 186], [52, 54, 60], [202, 150, 46], [86, 118, 92]]; // prettier-ignore
const INK = "rgb(24 16 14 / 0.55)";
const LIGHT = "rgb(255 246 222 / 0.6)";

/* ---- shapes, in px */
/** Where the four corners of a box are, with its halves `a` and `b` or others; `up`: that many metres higher on the map. */
function corners(s: Solid, f: Frame, up = 0, a = s.a, b = s.b): Corners {
  const [ux, uy, wx, wy] = [s.ax * a, s.ay * a, -s.ay * b, s.ax * b];
  const [x, y] = [s.x - f.left, s.y - up - f.top];
  return [x - ux - wx, y - uy - wy, x + ux - wx, y + uy - wy, x + ux + wx, y + uy + wy, x - ux + wx, y - uy + wy].map((n) => n * f.scale);
}
function trace(pen: Pen, c: Corners) {
  pen.moveTo(c[0]!, c[1]!);
  for (let i = 2; i < c.length; i += 2) pen.lineTo(c[i]!, c[i + 1]!);
  pen.closePath();
}
function area(pen: Pen, c: Corners, colour: string) {
  pen.fillStyle = colour;
  pen.beginPath();
  trace(pen, c);
  pen.fill();
}
function outline(pen: Pen, c: Corners, colour: string, width: number) {
  ((pen.strokeStyle = colour), (pen.lineWidth = width));
  pen.beginPath();
  trace(pen, c);
  pen.stroke();
}
function disc(pen: Pen, x: number, y: number, r: number, colour: string) {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.ellipse(x, y, r, r, 0, 0, Math.PI * 2);
  pen.fill();
}
/** Edges towards the lamp are light, the others dark. */
function edges(pen: Pen, c: Corners, width: number, light = LIGHT, dark = INK) {
  pen.lineWidth = width;
  for (const bright of [false, true]) {
    pen.strokeStyle = bright ? light : dark;
    pen.beginPath();
    for (let i = 0; i < 8; i += 2) {
      const k = (i + 2) % 8;
      const [x0, y0, x1, y1] = [c[i]!, c[i + 1]!, c[k]!, c[k + 1]!];
      const out = (y1 - y0) * LAMP[0] - (x1 - x0) * LAMP[1];
      if (out > 0 !== bright) continue;
      pen.moveTo(x0, y0);
      pen.lineTo(x1, y1);
    }
    pen.stroke();
  }
}
/** What lies between a shape and the same shape elsewhere, with both: its shadow. Always the same way round, so that many can be filled at once. */
export function swept(c: Corners, dx: number, dy: number): number[] {
  const points: [number, number][] = [];
  for (let i = 0; i < c.length; i += 2) points.push([c[i]!, c[i + 1]!], [c[i]! + dx, c[i + 1]! + dy]);
  points.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const half = (list: [number, number][]) => {
    const h: [number, number][] = [];
    for (const p of list) {
      while (h.length > 1) {
        const [o, q] = [h.at(-2)!, h.at(-1)!];
        if ((q[0] - o[0]) * (p[1] - o[1]) - (q[1] - o[1]) * (p[0] - o[0]) > 0) break;
        h.pop();
      }
      h.push(p);
    }
    return h.slice(0, -1);
  };
  return [...half(points), ...half(points.reverse())].flat();
}
/** The sides of a box that can be seen under its top: those that look down the map. */
function walls(pen: Pen, foot: Corners, top: Corners, colour: Colour, each?: (wall: Corners, light: number) => void) {
  for (let i = 0; i < 8; i += 2) {
    const k = (i + 2) % 8;
    const long = Math.hypot(top[k]! - top[i]!, top[k + 1]! - top[i + 1]!) || 1;
    const down = -(top[k]! - top[i]!) / long;
    if (down < 0.02) continue;
    const wall = [top[i]!, top[i + 1]!, top[k]!, top[k + 1]!, foot[k]!, foot[k + 1]!, foot[i]!, foot[i + 1]!];
    const light = 0.52 + 0.16 * ((top[k + 1]! - top[i + 1]!) / long);
    area(pen, wall, rgb(colour, light));
    each?.(wall, light);
  }
}
/** Lines across a four-sided shape from its side 0-1 to its side 3-2, `n` strips. */
function strips(pen: Pen, c: Corners, n: number, colour: string, width: number) {
  ((pen.strokeStyle = colour), (pen.lineWidth = width));
  pen.beginPath();
  for (let i = 1; i < n; i++) {
    const t = i / n;
    pen.moveTo(c[0]! + (c[2]! - c[0]!) * t, c[1]! + (c[3]! - c[1]!) * t);
    pen.lineTo(c[6]! + (c[4]! - c[6]!) * t, c[7]! + (c[5]! - c[7]!) * t);
  }
  pen.stroke();
}
const turned = (c: Corners): Corners => [...c.slice(2), ...c.slice(0, 2)];

const reach = (s: Solid) => Math.hypot(s.a, s.b);
/** Is any of it in the frame? A shadow goes down and to the right, a wall up. */
const sees = (f: Frame, x: number, y: number, r: number, shade = 0, up = 0) =>
  x + r + shade > f.left && y + r + shade > f.top && x - r < f.left + f.width / f.scale && y - r - up < f.top + f.height / f.scale;

/** Shadows as one shape: where two meet it is not darker. */
function shadows(pen: Pen, list: readonly Solid[], f: Frame, colour: string, most: number) {
  pen.fillStyle = colour;
  pen.beginPath();
  for (const s of list) {
    const far = Math.min(most, s.high);
    if (far * f.scale < 1.5 || (s.a * f.scale < 1 && s.b * f.scale < 1) || !sees(f, s.x, s.y, reach(s), far)) continue;
    trace(pen, swept(corners(s, f), far * SHADOW[0] * f.scale, far * SHADOW[1] * f.scale));
  }
  pen.fill();
}

/* ---- the kinds */
/** What is that much larger than a step both ways goes round something: an arena, a fountain, a pedestal. */
function flight(pen: Pen, s: Solid, f: Frame, up: number) {
  const px = f.scale;
  const n = clamp(Math.round((s.high - s.low) / 0.16), 1, 24);
  const [a, b] = [2 * s.a, 2 * s.b];
  const long = Math.abs(Math.log(a / n / 0.36)) < Math.abs(Math.log(b / n / 0.36)); // the steps follow each other along `a`
  const deep = long ? a : b;
  const top = corners(s, f, up);
  const riser = "rgb(74 56 42 / 0.75)";
  if (n > 1 && Math.min(a, b) / n > 1.1) {
    const rings = clamp(Math.min(n, Math.floor((0.4 * n * px) / 2.6)), 2, 9);
    const band = Math.min(0.42 * rings, 0.3 * Math.min(a, b)) / rings;
    const round = Math.max(a, b) / Math.min(a, b) < 1.25;
    for (let i = 0; i <= rings; i++) {
      const light = i === rings ? 0.86 : i % 2 ? 0.94 : 1.05;
      const colour = rgb(THING.stairs, light);
      if (round) disc(pen, (s.x - f.left) * px, (s.y - f.top) * px, (Math.min(s.a, s.b) - i * band) * px, i % 2 ? rgb(THING.stairs, 0.7) : colour);
      else {
        const c = corners(s, f, up, s.a - i * band, s.b - i * band);
        area(pen, c, colour);
        outline(pen, c, riser, clamp(px * 0.06, 0.6, 2));
      }
    }
    return;
  }
  area(pen, top, rgb(THING.stairs, 0.96 + own(s) * 0.08));
  // never so many that they become grey: from far away a few lines say "steps" better
  const lines = clamp(Math.min(n, Math.floor((deep * px) / 2.8)), deep * px > 5 ? 3 : 1, 24);
  const c = long ? top : turned(top);
  const wide = clamp((deep * px) / lines / 3, 0.7, 3);
  if (lines > 1) (strips(pen, c, lines, riser, wide), px > 14 && strips(pen, shifted(c, -wide, -wide), lines, "rgb(255 250 232 / 0.6)", wide * 0.6));
  edges(pen, top, clamp(px * 0.05, 0.6, 1.6));
}
const shifted = (c: Corners, dx: number, dy: number): Corners => c.map((n, i) => n + (i % 2 ? dy : dx));

/** A thing that only goes round its box, as a railing, a fence or the ledge of a whole terrace: its edge alone. */
const isRing = (s: Solid) =>
  (s.kind === "rail" && Math.min(s.a, s.b) > 0.3) ||
  (s.kind === "barrier" && Math.min(s.a, s.b) > 1) ||
  ((s.kind === "ledge" || s.kind === "kerb") && Math.min(s.a, s.b) > 1.6);

function thing(pen: Pen, s: Solid, f: Frame) {
  const px = f.scale;
  const thin = 2 * Math.min(s.a, s.b) * px;
  const long = 2 * Math.max(s.a, s.b) * px;
  const skated = s.kind === "ledge" || s.kind === "rail" || s.kind === "stairs" || s.kind === "bench";
  if (long < (skated ? 2 : 3.5) || (!skated && s.kind !== "water" && thin < 0.35)) return;
  const colour = mix(THING[s.kind], [255, 240, 214], clamp(s.high * 0.06, 0, 0.2));
  const light = 0.95 + own(s) * 0.1;
  const thick = clamp(s.high - s.low, 0, 2.2);
  const up = lift(thick);
  const foot = corners(s, f);
  const top = corners(s, f, up);
  if (isRing(s)) {
    const width = s.kind === "rail" ? clamp(px * 0.09, 1.3, 4) : clamp(px * (s.kind === "ledge" ? 0.5 : 0.28), 1.2, 14);
    outline(pen, shifted(foot, width * 0.35, width * 0.45), "rgb(20 13 12 / 0.45)", width);
    outline(pen, top, rgb(colour, 0.8), width);
    return outline(pen, shifted(top, -width * 0.15, -width * 0.15), rgb(colour, 1.05), width * 0.55);
  }
  if (s.kind === "rail") {
    // as wide as it looks when one stands there, not as it is
    const width = clamp(px * 0.11, 1.5, 5);
    const along = s.a >= s.b;
    const ends = (c: Corners) => (along ? [(c[0]! + c[6]!) / 2, (c[1]! + c[7]!) / 2, (c[2]! + c[4]!) / 2, (c[3]! + c[5]!) / 2] : [(c[0]! + c[2]!) / 2, (c[1]! + c[3]!) / 2, (c[6]! + c[4]!) / 2, (c[7]! + c[5]!) / 2]); // prettier-ignore
    const [low, high] = [ends(foot), ends(top)];
    const stroke = (e: readonly number[], ink: string, w: number, d = 0) => {
      ((pen.strokeStyle = ink), (pen.lineWidth = w));
      pen.beginPath();
      (pen.moveTo(e[0]! + d, e[1]! + d), pen.lineTo(e[2]! + d, e[3]! + d));
      pen.stroke();
    };
    stroke(low, "rgb(18 12 14 / 0.5)", width * 1.2, width * 0.5);
    if (px > 8) (stroke([low[0]!, low[1]!, high[0]!, high[1]!], "rgb(70 74 84)", width * 0.8), stroke([low[2]!, low[3]!, high[2]!, high[3]!], "rgb(70 74 84)", width * 0.8)); // prettier-ignore
    stroke(high, "rgb(38 42 52)", width + 1.4);
    stroke(high, rgb(THING.rail, 0.86), width);
    return stroke(high, "rgb(255 255 255 / 0.85)", width * 0.35, -width * 0.2);
  }
  if (s.kind === "pole") return pole(pen, s, f);
  if (up * px > 0.8) walls(pen, foot, top, colour);
  if (s.kind === "stairs") return flight(pen, s, f, up);
  if (s.kind === "water") return fountain(pen, s, f, up);
  if (s.kind === "car") return car(pen, s, f, top);
  area(pen, top, rgb(colour, light));
  if (thin < 2.5) return;
  const edge = clamp(px * 0.06, 0.6, 2);
  if (s.kind === "bench" && thin > 5) strips(pen, s.a >= s.b ? turned(top) : top, 4, "rgb(70 34 14 / 0.6)", edge);
  if (s.kind === "planter" && Math.min(s.a, s.b) > 0.45) {
    const rim = Math.min(0.35, Math.min(s.a, s.b) * 0.3);
    const soil = corners(s, f, up, s.a - rim, s.b - rim);
    (area(pen, soil, rgb([84, 100, 50], light)), edges(pen, soil, edge, INK, "rgb(255 246 222 / 0.3)"));
  }
  if (s.kind === "barrier" && thin > 4)
    strips(pen, s.a >= s.b ? top : turned(top), clamp(Math.round(long / px / 0.9), 2, 12), "rgb(186 84 40 / 0.75)", clamp(px * 0.14, 1, 4));
  if (s.kind === "ramp" && thin > 8) strips(pen, s.a >= s.b ? top : turned(top), 5, "rgb(96 56 26 / 0.35)", edge * 1.4);
  edges(pen, top, skated ? edge * 1.5 : edge);
  if (s.kind === "statue" && thin > 4) {
    const r = Math.min(1.6, Math.min(s.a, s.b) * 0.5) * px;
    const [x, y] = [(s.x - f.left) * px, (s.y - up - f.top) * px];
    (disc(pen, x + r * 0.5, y + r * 0.6, r, "rgb(18 12 14 / 0.45)"), disc(pen, x, y, r, rgb(BRONZE, 0.72)), disc(pen, x - r * 0.12, y - r * 0.4, r * 0.72, rgb(BRONZE)), disc(pen, x - r * 0.3, y - r * 0.75, r * 0.36, rgb(BRONZE, 1.4))); // prettier-ignore
  }
}
/** A lamp, a sign, a cone: its foot, its arm, and the shadow of the post. */
function pole(pen: Pen, s: Solid, f: Frame) {
  const px = f.scale;
  if (px < 2) return;
  const [x, y] = [(s.x - f.left) * px, (s.y - f.top) * px];
  const r = clamp(px * 0.15, 1.2, 4);
  const stroke = (dx: number, dy: number, from: number, ink: string, width: number) => {
    ((pen.strokeStyle = ink), (pen.lineWidth = width));
    pen.beginPath();
    (pen.moveTo(x + dx * from, y + dy * from), pen.lineTo(x + dx, y + dy));
    pen.stroke();
  };
  const tall = Math.min(5, s.high) * px;
  stroke(tall * SHADOW[0], tall * SHADOW[1], 0, "rgb(18 12 14 / 0.4)", r);
  const [ux, uy] = s.a >= s.b ? [s.ax * s.a, s.ay * s.a] : [-s.ay * s.b, s.ax * s.b];
  if (Math.max(s.a, s.b) > 0.5 && Math.max(s.a, s.b) < 4) stroke(ux * px, uy * px, -1, "rgb(46 48 54)", r * 0.9);
  (disc(pen, x, y, r, rgb(THING.pole)), disc(pen, x - r * 0.2, y - r * 0.25, r * 0.5, "#e8cf95"));
}
function car(pen: Pen, s: Solid, f: Frame, top: Corners) {
  const body = CARS[Math.floor(own(s) * CARS.length)]!;
  area(pen, top, rgb(body));
  edges(pen, top, clamp(f.scale * 0.1, 0.6, 2.5));
  if (f.scale < 3 || Math.min(s.a, s.b) < 0.5) return;
  const up = lift(Math.min(2.2, s.high - s.low));
  const [a, b] = s.a >= s.b ? [0.55, 0.8] : [0.8, 0.55];
  const roof = corners(s, f, up, s.a * a, s.b * b);
  (area(pen, roof, "rgb(26 32 42)"), area(pen, corners(s, f, up + 0.1, s.a * a * 0.72, s.b * b * 0.9), rgb(body, 1.12)));
}
/** A basin: stone around it, rings on the water, and light where it falls. */
function fountain(pen: Pen, s: Solid, f: Frame, up: number) {
  const px = f.scale;
  const [x, y] = [(s.x - f.left) * px, (s.y - up - f.top) * px];
  const r = Math.min(s.a, s.b);
  if (Math.max(s.a, s.b) / r > 1.3) {
    const rim = Math.min(0.5, r * 0.25);
    area(pen, corners(s, f, up), rgb(THING.ledge, 0.9));
    const pool = corners(s, f, up, s.a - rim, s.b - rim);
    return (area(pen, pool, rgb(THING.water)), edges(pen, pool, clamp(px * 0.1, 0.7, 3), INK, "rgb(190 232 240 / 0.6)"));
  }
  const rim = Math.min(1.1, r * 0.22);
  disc(pen, x, y, r * px, rgb(THING.ledge, 0.72));
  disc(pen, x - px * 0.08, y - px * 0.1, (r - 0.1) * px, rgb(THING.ledge, 0.98));
  disc(pen, x, y, (r - rim) * px, rgb(THING.water, 0.7));
  disc(pen, x + px * 0.1, y + px * 0.12, (r - rim * 1.15) * px, rgb(THING.water));
  pen.lineWidth = clamp(px * 0.1, 0.7, 2.5);
  for (const [k, ink] of [
    [0.78, 0.35],
    [0.56, 0.5],
    [0.34, 0.65],
  ] as const) {
    pen.strokeStyle = `rgb(206 238 244 / ${ink})`;
    pen.beginPath();
    pen.ellipse(x, y, (r - rim) * k * px, (r - rim) * k * px, 0, 0, Math.PI * 2);
    pen.stroke();
  }
  disc(pen, x, y, Math.min(1.6, r * 0.16) * px, "rgb(238 250 252 / 0.9)");
}
function flat(pen: Pen, s: Solid, f: Frame) {
  const px = f.scale;
  const c = corners(s, f);
  const thin = 2 * Math.min(s.a, s.b) * px;
  const colour = GROUND[s.kind] ?? SLAB;
  const light = s.kind === "street" ? 0.97 + own(s) * 0.06 : 0.94 + own(s) * 0.1 + clamp(s.high * 0.03, 0, 0.12);
  area(pen, c, rgb(colour, light));
  if (thin < 6) return;
  // joints between slabs, as large as they are in such squares
  const joint = px > 9 ? 1.5 : 3;
  if (s.kind !== "street" && s.kind !== "lawn" && s.kind !== "water" && px > 3.4) {
    const ink = `rgb(60 46 36 / ${clamp((px - 3) * 0.035, 0.05, 0.2)})`;
    for (const [d, half] of [[c, s.a], [turned(c), s.b]] as const) if (half < 130) strips(pen, d, Math.max(1, Math.round((2 * half) / joint)), ink, clamp(px * 0.05, 0.6, 1.4)); // prettier-ignore
  }
  if (s.kind === "water") edges(pen, c, clamp(px * 0.3, 1, 5), "rgb(20 40 50 / 0.6)", "rgb(190 232 240 / 0.5)");
  else edges(pen, c, clamp(px * 0.14, 0.6, 2.5), s.kind === "street" ? "rgb(255 240 210 / 0.10)" : "rgb(255 244 218 / 0.34)", "rgb(20 12 8 / 0.34)");
}
const HIGH_HOUSE = 60;
function house(pen: Pen, s: Solid, f: Frame) {
  const px = f.scale;
  if (Math.max(s.a, s.b) * px < 1) return;
  const [low, high] = [lift(s.low), lift(s.high)];
  const thin = 2 * Math.min(s.a, s.b) * px;
  const colour = mix(ROOFS[Math.floor((s.hue ?? 0) * ROOFS.length)]!, [92, 88, 104], clamp(s.high / HIGH_HOUSE, 0, 1) * 0.45);
  const top = corners(s, f, high);
  walls(pen, corners(s, f, low), top, mix(colour, [214, 186, 150], 0.35), (w, light) => {
    const [wide, tall] = [Math.hypot(w[2]! - w[0]!, w[3]! - w[1]!), Math.abs(w[7]! - w[1]!)];
    if (wide < 14 || tall < 7 || px < 1.4) return;
    // windows: a row for each floor, some with light in them
    const [across, rows] = [clamp(Math.round(wide / px / 3.4), 2, 40), clamp(Math.round(tall / Math.max(4, px * 1.1)), 1, 9)];
    const [cw, rh] = [wide / across, tall / rows];
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < across; k++) {
        const t = (k + 0.5) / across;
        const [x, y] = [w[0]! + (w[2]! - w[0]!) * t, w[1]! + (w[3]! - w[1]!) * t + (r + 0.28) * rh];
        const lit = own(s, r * 41 + k) > 0.8;
        pen.fillStyle = lit ? "rgb(255 205 120 / 0.85)" : `rgb(28 24 34 / ${0.55 - light * 0.2})`;
        pen.fillRect(x - cw * 0.25, y, cw * 0.5, rh * 0.46);
      }
  });
  area(pen, top, rgb(colour, 0.98 + own(s, 3) * 0.1));
  if (thin < 4) return;
  edges(pen, top, clamp(px * 0.35, 0.8, 4), "rgb(255 224 184 / 0.62)", "rgb(26 16 16 / 0.6)");
  if (thin < 16) return;
  const rim = clamp(0.06 * Math.min(s.a, s.b), 0.35, 1);
  const inner = corners(s, f, high, s.a - rim, s.b - rim);
  (area(pen, inner, rgb(colour, 0.86)), edges(pen, inner, clamp(px * 0.12, 0.5, 2), "rgb(26 16 16 / 0.5)", "rgb(255 224 184 / 0.3)"));
  if (Math.min(s.a, s.b) < 5) return;
  for (let i = 0; i < 4; i++) { // what stands on roofs
    const [u, w] = [(own(s, i + 5) - 0.5) * 1.3 * s.a, (own(s, i + 15) - 0.5) * 1.3 * s.b];
    const box: Solid = { ...s, x: s.x + s.ax * u - s.ay * w, y: s.y + s.ay * u + s.ax * w, a: 0.9 + own(s, i + 25) * 2, b: 0.9 + own(s, i + 35) * 1.2 };
    (area(pen, corners(box, f, high - 0.5), "rgb(20 14 16 / 0.4)"), area(pen, corners(box, f, high + 0.4), rgb(colour, 1.14)));
  } // prettier-ignore
}

/** What lies on the ground and what is skated, under a street lamp, with the shadows of the houses and trees over it. */
export function paint(pen: Pen, level: Level, f: Frame): void {
  pen.fillStyle = rgb(STREET);
  pen.fillRect(0, 0, f.width, f.height);
  pen.lineJoin = "round";
  const long = (s: Solid) => Math.max(s.a, s.b) * f.scale > 0.7;
  for (const s of level.ground) if (long(s) && sees(f, s.x, s.y, reach(s))) flat(pen, s, f);
  shadows(pen, level.things.filter((s) => s.kind !== "pole" && !isRing(s)), f, "rgb(18 12 16 / 0.36)", 3); // prettier-ignore
  let n = 0;
  const bushes = [...level.bushes].sort((a, b) => a.high - b.high);
  for (const s of level.things) {
    for (; n < bushes.length && bushes[n]!.high <= s.high; n++) plant(pen, bushes[n]!, f, 0);
    if (long(s) && sees(f, s.x, s.y, reach(s), 0, 2)) thing(pen, s, f);
  }
  for (; n < bushes.length; n++) plant(pen, bushes[n]!, f, 0);
  shadows(pen, level.houses, f, "rgb(16 11 22 / 0.42)", SHADOW_MOST);
  pen.fillStyle = "rgb(14 14 10 / 0.3)";
  pen.beginPath();
  for (const t of level.trees) {
    if (t.r * f.scale < 1 || !sees(f, t.x, t.y, t.r, 8)) continue;
    const [x, y, r] = [(t.x + 2 - f.left) * f.scale, (t.y + 2.4 - f.top) * f.scale, t.r * f.scale];
    pen.moveTo(x + r, y);
    pen.ellipse(x, y, r, r, 0, 0, Math.PI * 2);
  }
  pen.fill();
}
/** Is there anything of a house or a tree in this frame? */
export const isTall = (level: Level, f: Frame): boolean =>
  level.houses.some((s) => sees(f, s.x, s.y, reach(s), 0, LIFT)) || level.trees.some((t) => sees(f, t.x, t.y, t.r, 0, LIFT));
/** Houses and trees, on nothing: the map shows them as a layer of their own, which it can make transparent. */
export function paintTall(pen: Pen, level: Level, f: Frame): void {
  pen.lineJoin = "round";
  let n = 0;
  const { trees } = level;
  for (const s of level.houses) {
    const end = s.y + reach(s) * 0.7;
    for (; n < trees.length && trees[n]!.y < end; n++) plant(pen, trees[n]!, f, TREE_UP);
    if (sees(f, s.x, s.y, reach(s), 0, LIFT)) house(pen, s, f);
  }
  for (; n < trees.length; n++) plant(pen, trees[n]!, f, TREE_UP);
}
const TREE_UP = 1.6;

function plant(pen: Pen, g: Green, f: Frame, up: number) {
  if (g.r * f.scale < 0.8 || !sees(f, g.x, g.y, g.r + 1, 0, up)) return;
  const [x, y, r] = [(g.x - f.left) * f.scale, (g.y - up - f.top) * f.scale, g.r * f.scale];
  const tree = up > 0;
  const spot = (dx: number, dy: number, size: number, colour: string) => disc(pen, x + dx * r, y + dy * r, r * size, colour);
  if (r < 3) return spot(0, 0, 1, tree ? "#566b37" : "#64753f");
  const turn = own(g) * 6.28;
  spot(0, 0, 0.8, tree ? "#35431f" : "#47552c");
  // leaves: a few round lumps, always the same for the same tree, lighter towards the lamp
  for (let i = 0; i < 7; i++) {
    const [dx, dy] = [Math.cos(turn + i * 0.9), Math.sin(turn + i * 0.9)];
    spot(dx * 0.6, dy * 0.6, 0.4, dx * LAMP[0] + dy * LAMP[1] > 0.2 ? (tree ? "#61793a" : "#788c49") : tree ? "#445628" : "#5a6b38");
  }
  spot(-0.16, -0.2, 0.52, tree ? "#6b8440" : "#7f9450");
  if (r > 40)
    for (let i = 0; i < 26; i++) { const [d, t] = [0.25 + own(g, i) * 0.62, turn + i * 2.4]; spot(Math.cos(t) * d, Math.sin(t) * d, 0.1 + own(g, i + 40) * 0.08, Math.cos(t) * LAMP[0] + Math.sin(t) * LAMP[1] > 0 ? "rgb(150 176 92 / 0.55)" : "rgb(40 54 24 / 0.5)"); } // prettier-ignore
  else if (r > 7) (spot(-0.36, -0.42, 0.24, "#8fa756"), spot(0.12, -0.3, 0.16, "#8ba253"), spot(-0.3, 0.06, 0.15, "#819a4c"));
}

/** 128 by 128 px of grain, the same every time, as RGBA: dark and light specks to lay over what is painted. */
export function grain(): Uint8ClampedArray<ArrayBuffer> {
  const px = new Uint8ClampedArray(128 * 128 * 4);
  let seed = 7;
  const roll = () => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed / 1073741824 - 1);
  const broad = Array.from({ length: 64 }, roll);
  const soft = (x: number, y: number) => {
    const [i, j, a, b] = [x >> 4, y >> 4, (x % 16) / 16, (y % 16) / 16];
    const at = (p: number, q: number) => broad[(q % 8) * 8 + (p % 8)]!;
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
  for (let i = 0; i < 128 * 128; i++) {
    const n = roll() * 0.6 + soft(i % 128, i >> 7) * 0.5;
    const light = n > 0 ? 255 : 0;
    px.set([light, light * 0.95, light * 0.85, Math.abs(n) * 34], i * 4);
  }
  return px;
}
