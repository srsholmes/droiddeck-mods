export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Point {
  x: number;
  y: number;
}

/** Where the map looks, in game pixels: the room in the middle, or, if it is larger than the window, the part you are in. */
export function centre(room: Box, window: { w: number; h: number }, you: Point | undefined, last: Point | undefined): Point {
  const axis = (start: number, size: number, view: number, at: number | undefined, was: number | undefined) => {
    if (size <= view) return start + size / 2;
    const clamp = (v: number) => Math.max(start + view / 2, Math.min(start + size - view / 2, v));
    const here = was === undefined || was < start || was > start + size ? undefined : clamp(was);
    if (at === undefined) return here ?? clamp(start);
    // Stay still while you are well inside: a map that follows every step pulls the eye.
    return here !== undefined && Math.abs(at - here) < view * 0.3 ? here : clamp(at);
  };
  return { x: axis(room.x, room.w, window.w, you?.x, last?.x), y: axis(room.y, room.h, window.h, you?.y, last?.y) };
}

/** The box around all of them. */
export function around(rooms: readonly Box[]): Box | undefined {
  if (!rooms.length) return undefined;
  const x = Math.min(...rooms.map((r) => r.x));
  const y = Math.min(...rooms.map((r) => r.y));
  return { x, y, w: Math.max(...rooms.map((r) => r.x + r.w)) - x, h: Math.max(...rooms.map((r) => r.y + r.h)) - y };
}

/** Screen pixels per game pixel to fit the box, but never larger than `most`. */
export const fit = (box: Box, screen: { w: number; h: number }, most: number) => Math.min(most, screen.w / Math.max(1, box.w), screen.h / Math.max(1, box.h));
