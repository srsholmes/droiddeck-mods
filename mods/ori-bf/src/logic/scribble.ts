/** Shapes for our own drawings of the forest. The same seed gives the same drawing every time. */
export function dice(seed: number) {
  let state = seed;
  return (from = 0, to = 1) => {
    state = (state * 48271) % 2147483647;
    return from + ((to - from) * state) / 2147483647;
  };
}

const n = (value: number) => value.toFixed(1);

/** A line of grass along y = `ground`, `width` wide, closed below. */
export function grass(seed: number, width: number, ground: number, high: number): string {
  const roll = dice(seed);
  let d = `M0 ${ground + 30}V${ground}`;
  for (let x = 0; x < width;) {
    const step = roll(3, 9);
    const lean = roll(-5, 5);
    const up = roll() < 0.12 ? high : roll(0.25, 0.6) * high;
    d += `Q${n(x + step * 0.3)} ${n(ground - up * 0.5)} ${n(x + step / 2 + lean)} ${n(ground - up)}Q${n(x + step * 0.6)} ${n(ground - up * 0.4)} ${n(x + step)} ${ground}`;
    x += step;
  }
  return `${d}V${ground + 30}Z`;
}

/** A bare branch from a point, with twigs, as one path of strokes that get thinner: [d, thickness]. */
export function branch(seed: number, x: number, y: number, angle: number, length: number, thick: number): [string, number][] {
  const roll = dice(seed);
  const out: [string, number][] = [];
  const grow = (fromX: number, fromY: number, a: number, l: number, t: number) => {
    const bend = a + roll(-0.35, 0.35);
    const [mx, my] = [fromX + Math.cos(a) * l * 0.5, fromY + Math.sin(a) * l * 0.5];
    const [tx, ty] = [mx + Math.cos(bend) * l * 0.5, my + Math.sin(bend) * l * 0.5];
    out.push([`M${n(fromX)} ${n(fromY)}Q${n(mx)} ${n(my)} ${n(tx)} ${n(ty)}`, t]);
    if (t < 1.2) return;
    grow(tx, ty, bend + roll(-0.3, 0.3), l * 0.72, t * 0.62);
    grow(mx, my, a + (roll() < 0.5 ? -1 : 1) * roll(0.6, 1), l * 0.55, t * 0.45);
  };
  grow(x, y, angle, length, thick);
  return out;
}

export interface Leaf {
  x: number;
  y: number;
  turn: number;
  size: number;
}
/** Leaves in little bunches along a bough of ten skills. `at` gives the height of the bough at x. */
export function leaves(seed: number, width: number, at: (x: number) => number): Leaf[] {
  const roll = dice(seed);
  return Array.from({ length: 64 }, () => {
    const x = roll(4, width - 4);
    const side = roll() < 0.5 ? -1 : 1;
    return { x, y: at(x) + side * roll(14, 25), turn: roll(0, 360), size: roll(3.5, 6.5) };
  });
}

/** Skills hang on the bough alternately low and high. */
export const SWING = 8;
export const boughAt = (x: number, step: number, middle: number) => middle + SWING * Math.cos((x / step - 0.5) * Math.PI);
