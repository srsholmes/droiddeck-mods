import type { Chart } from "../protocol.ts";

export interface Point {
  x: number;
  y: number;
}
type Size = { width: number; height: number };

/** CSS px for one unit of the chart, from close by to the far view; the whole chart comes last and depends on the screen. */
const CLOSE = [1.9, 1.15, 0.72];

export const FIRST = 1;

/** The scale of a step. The last step always shows the whole chart. */
export const scaleOf = (step: number, chart: Pick<Chart, "w" | "h">, view: Size): number =>
  CLOSE[step] ?? Math.min(view.width / chart.w, view.height / chart.h);

export const LAST = CLOSE.length;

/** Docks have their names only from close by: from afar they would lie over each other. */
export const namesDocks = (step: number) => step <= 1;

/** The middle of the view. It can go out to sea, as in the game, but not lose the chart. */
export function kept(at: Point, chart: Pick<Chart, "w" | "h">, step: number): Point {
  if (step >= LAST) return { x: 0, y: 0 };
  const far = 0.85;
  const cut = (value: number, half: number) => Math.min(half * far * 2, Math.max(-half * far * 2, value));
  return { x: cut(at.x, chart.w / 2), y: cut(at.y, chart.h / 2) };
}

export interface Tick {
  /** Middle of the sector, in units. */
  at: number;
  text: string;
}

/** The letters along the chart. Out at sea there are none, as in the game. */
export const letters = (chart: Pick<Chart, "w" | "cols">): Tick[] =>
  Array.from({ length: chart.cols }, (_, i) => ({ at: ((i + 0.5) / chart.cols - 0.5) * chart.w, text: String.fromCharCode(65 + i) }));

/** The numbers go on below the chart, down to -9: there is more sea in the south. */
export const numbers = (chart: Pick<Chart, "h" | "rows">): Tick[] =>
  Array.from({ length: chart.rows + 10 }, (_, i) => ({ at: ((i - 9.5) / chart.rows - 0.5) * chart.h, text: String(i - 9) }));

/** The sector a place lies in, like K7. Undefined off the chart. */
export function sector(at: Point, chart: Pick<Chart, "w" | "h" | "cols" | "rows">): string | undefined {
  const col = Math.floor((at.x / chart.w + 0.5) * chart.cols);
  const row = Math.floor((at.y / chart.h + 0.5) * chart.rows) + 1;
  return col >= 0 && col < chart.cols && row >= -9 && row <= chart.rows ? String.fromCharCode(65 + col) + row : undefined;
}

export const boatPicture = (heading: number) => `boat:${Math.round(heading / 22.5) % 16}`;

/** The brass knobs lie over the top right corner of the view. */
const KNOBS = { width: 60, height: 156 };

/**
 * How far a name has to move aside to be whole, in px; undefined when it would end up too far from its place, and is left out.
 * `x` is its left end and `y` its middle, from the top left of the view.
 */
export function aside(name: { x: number; y: number; w: number; h: number }, view: Size): Point | undefined {
  const half = name.h / 2 + 1;
  const y = name.y < half ? half - name.y : Math.min(0, view.height - half - name.y);
  const right = view.width - 3 - (name.y + y - half < KNOBS.height ? KNOBS.width : 0);
  const x = name.x < 3 ? 3 - name.x : Math.min(0, right - name.x - name.w);
  return Math.abs(x) <= 34 && Math.abs(y) <= 14 && name.x + x >= 3 ? { x, y } : undefined;
}

export const inView = (x: number, y: number, view: Size, edge = 40) => x > -edge && y > -edge && x < view.width + edge && y < view.height + edge;
