/** Metres, x to the east and y to the north; angles in degrees, 0 is north and 90 is east. */
export interface Spot {
  x: number;
  y: number;
}

export const distance = (a: Spot, b: Spot) => Math.hypot(b.x - a.x, b.y - a.y);
export const bearing = (from: Spot, to: Spot) => ((Math.atan2(to.x - from.x, to.y - from.y) * 180) / Math.PI + 360) % 360;

const NAMES = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"] as const;
export const compass = (degrees: number) => NAMES[Math.round((((degrees % 360) + 360) % 360) / 45) % 8]!;

/** "80 m", "340 m", "1.2 km": no more digits than can be driven by. */
export function metres(d: number): string {
  if (d < 20) return "here";
  return d < 995 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`;
}

/** Farther than this between two messages is no drive but a teleport or a loaded save. */
const JUMP = 150;
export interface Pose extends Spot {
  heading?: number;
}
/** Where to draw someone on the way from one message to the next; part goes from 0 to 1. Turns the short way round. */
export function glide(from: Pose, to: Pose, part: number): Pose {
  if (part >= 1 || distance(from, to) > JUMP) return to;
  const at = (a: number, b: number) => a + (b - a) * Math.max(0, part);
  const pose: Pose = { x: at(from.x, to.x), y: at(from.y, to.y) };
  if (to.heading === undefined) return pose;
  const start = from.heading ?? to.heading;
  const turn = ((to.heading - start + 540) % 360) - 180;
  return { ...pose, heading: (start + turn * Math.max(0, part) + 360) % 360 };
}
