import type { Point } from "./follow.ts";

/** An act laid out in lines like a text: it is long and flat, the panel is not. */
export interface Fold {
  lines: number;
  /** Width of the act in one line, in its own pixels. */
  part: number;
  /** Size on the panel for one pixel of the act. */
  scale: number;
  /** Size of a line on the panel, and where the first one starts. */
  width: number;
  height: number;
  left: number;
  top: number;
  gap: number;
}

/** The number of lines that shows the act largest. */
export function fold(act: { width: number; height: number }, room: { width: number; height: number }, gap: number): Fold {
  const scaleOf = (lines: number) => Math.min(room.width / (act.width / lines), (room.height - gap * (lines - 1)) / (lines * act.height));
  const lines = [1, 2, 3, 4].reduce((best, n) => (scaleOf(n) > scaleOf(best) ? n : best));
  const scale = Math.max(0, scaleOf(lines));
  const [width, height] = [(act.width / lines) * scale, act.height * scale];
  return {
    lines,
    part: act.width / lines,
    scale,
    width,
    height,
    left: (room.width - width) / 2,
    top: (room.height - lines * height - gap * (lines - 1)) / 2,
    gap,
  };
}

/** Where a place of the act is on the panel. */
export function folded(f: Fold, { x, y }: Point): Point {
  const line = Math.max(0, Math.min(f.lines - 1, Math.floor(x / f.part)));
  return { x: f.left + (x - line * f.part) * f.scale, y: f.top + line * (f.height + f.gap) + y * f.scale };
}
