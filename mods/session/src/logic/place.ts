/** Seen from above, in metres: to the right, down, and how high. X of the engine points up on the map, Y to the right. */
export type Spot3 = readonly [right: number, down: number, high: number];
/** Out of the tenths of a metre that the messages have. */
export const flat = ([x, y, z]: readonly number[]): Spot3 => [y! / 10, -x! / 10 || 0, z! / 10];
export const apart = (a: Spot3, b: Spot3) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The place that far on the way, from 0 to 1. */
export const between = (a: Spot3, b: Spot3, part: number): Spot3 =>
  part >= 1 ? b : [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, a[2] + (b[2] - a[2]) * part];

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
