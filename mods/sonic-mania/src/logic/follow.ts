/** Where the player was told to be, and how fast, in pixels a second. */
export interface At {
  x: number;
  y: number;
  vx: number;
  vy: number;
}
export interface Point {
  x: number;
  y: number;
}
/** Messages come every 200 ms; a speed is believed for a little longer than that. */
const BELIEVED_MS = 300;
/** Nothing new for so long: he stands still or the game is paused, and is where he was told to be. */
const STANDS_MS = 500;
/** The time in which most of a difference is made up for. */
const EASE_MS = 90;
/** Farther than this is no run but a jump: a star post, a warp, a new life. */
export const CUT = 400;

/**
 * The next place to draw, from the one drawn `ms` ago. The game says where the player is five times a second; in between he
 * moves on with his speed, and what was guessed wrong is eased away.
 Without news he goes back to the place that was told.
 */
export function follow(drawn: Point | undefined, at: At, age: number, ms: number): Point {
  const ahead = age < STANDS_MS ? Math.max(0, Math.min(age, BELIEVED_MS)) / 1000 : 0;
  const to = { x: at.x + at.vx * ahead, y: at.y + at.vy * ahead };
  if (!drawn || Math.hypot(to.x - drawn.x, to.y - drawn.y) > CUT) return { x: at.x, y: at.y };
  const share = 1 - Math.exp(-Math.max(0, ms) / EASE_MS);
  return { x: drawn.x + (to.x - drawn.x) * share, y: drawn.y + (to.y - drawn.y) * share };
}

/** Whether another frame would look the same. */
export const rests = (drawn: Point, at: At, age: number): boolean => {
  if (age < STANDS_MS && (at.vx || at.vy)) return false;
  return Math.abs(at.x - drawn.x) < 0.5 && Math.abs(at.y - drawn.y) < 0.5;
};

/** Where a view of `size` starts along one side of the act, with `middle` in its middle; at the act's ends it stops. */
export const edge = (middle: number, size: number, whole: number): number =>
  whole <= size ? (whole - size) / 2 : Math.max(0, Math.min(whole - size, middle - size / 2));
