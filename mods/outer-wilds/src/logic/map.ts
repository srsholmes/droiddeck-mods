import type { Entry } from "../protocol.ts";

export interface Point {
  x: number;
  y: number;
}
export interface Size {
  w: number;
  h: number;
}
/** What the panel shows: the map point in its middle, and CSS px per map unit. */
export interface View extends Point {
  scale: number;
}

/** Card of size 1, in map units. Lower than the game's own (145), so that names get more room between cards. */
export const CARD: Size = { w: 110, h: 108 };
export const NEAR = 1.5;
const FAR = 0.04;
/** Keeps the outer cards clear of the faded edges. */
const MARGIN = 60;

/** The game doubles its main cards; on this small panel that would leave room for nothing else. */
export const cardScale = (size: number): number => Math.min(1.15, Math.max(0.6, size));

export const cardBox = (e: Entry): Size => ({ w: CARD.w * cardScale(e.size), h: CARD.h * cardScale(e.size) });

export const toScreen = (p: Point, view: View, size: Size): Point => ({
  x: size.w / 2 + (p.x - view.x) * view.scale,
  y: size.h / 2 - (p.y - view.y) * view.scale,
});

const bounds = (entries: readonly Entry[]) => {
  const boxes = entries.map((e) => ({ x: e.x, y: e.y, ...cardBox(e) }));
  return {
    left: Math.min(...boxes.map((b) => b.x - b.w / 2)),
    right: Math.max(...boxes.map((b) => b.x + b.w / 2)),
    low: Math.min(...boxes.map((b) => b.y - b.h / 2)),
    high: Math.max(...boxes.map((b) => b.y + b.h / 2)),
  };
};

/** Everything the log shows at once. A single card is not blown up. */
export function whole(entries: readonly Entry[], size: Size): View {
  if (entries.length === 0 || !size.w) return { x: 0, y: 0, scale: NEAR };
  const b = bounds(entries);
  const scale = Math.min((size.w - MARGIN) / (b.right - b.left), (size.h - MARGIN) / (b.high - b.low), NEAR);
  return { x: (b.left + b.right) / 2, y: (b.low + b.high) / 2, scale: Math.max(FAR, scale) };
}

/** Never drag the last card out of sight, and keep the zoom between "all of it" and "easy to read". */
export function kept(view: View, entries: readonly Entry[], size: Size): View {
  if (entries.length === 0) return view;
  const b = bounds(entries);
  return {
    x: Math.min(b.right, Math.max(b.left, view.x)),
    y: Math.min(b.high, Math.max(b.low, view.y)),
    scale: Math.min(NEAR * 1.9, Math.max(whole(entries, size).scale, view.scale)),
  };
}

/** Zoom while the map point under the fingers stays where it is. */
export function zoomed(view: View, by: number, at: Point, size: Size): View {
  const scale = view.scale * by;
  const x = view.x + (at.x - size.w / 2) / view.scale;
  const y = view.y - (at.y - size.h / 2) / view.scale;
  return { x: x - (at.x - size.w / 2) / scale, y: y + (at.y - size.h / 2) / scale, scale };
}

/** Halfway from the view to its target, or the target when it is close enough to stop. */
export function glide(view: View, to: View): View {
  const near = Math.abs(to.x - view.x) * to.scale < 0.5 && Math.abs(to.y - view.y) * to.scale < 0.5 && Math.abs(to.scale / view.scale - 1) < 0.004;
  if (near) return to;
  const step = 0.22;
  return { x: view.x + (to.x - view.x) * step, y: view.y + (to.y - view.y) * step, scale: view.scale + (to.scale - view.scale) * step };
}

/** The card under a finger. A small card counts as at least 44 px; the closest one wins. */
export function hit(entries: readonly Entry[], at: Point, view: View, size: Size): Entry | undefined {
  let best: Entry | undefined;
  let closest = Infinity;
  for (const e of entries) {
    const middle = toScreen(e, view, size);
    const box = cardBox(e);
    const dx = Math.abs(at.x - middle.x);
    const dy = Math.abs(at.y - middle.y);
    if (dx > Math.max(22, (box.w * view.scale) / 2) || dy > Math.max(22, (box.h * view.scale) / 2)) continue;
    const distance = Math.hypot(dx, dy);
    if (distance < closest) [best, closest] = [e, distance];
  }
  return best;
}

/** Where a line from the middle of a card to a point leaves the card. */
export function edge(e: Entry, towards: Point): Point {
  const box = cardBox(e);
  const dx = towards.x - e.x;
  const dy = towards.y - e.y;
  if (!dx && !dy) return { x: e.x, y: e.y };
  const reach = Math.min(dx ? box.w / 2 / Math.abs(dx) : Infinity, dy ? box.h / 2 / Math.abs(dy) : Infinity, 1);
  return { x: e.x + dx * reach, y: e.y + dy * reach };
}

/** A name on at most `lines` lines that fit `width`; the rest becomes "…". */
export function wrap(text: string, width: number, lines: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  let line = "";
  const cut = (s: string) => {
    let t = s;
    while (t.length > 1 && measure(`${t}…`) > width) t = t.slice(0, -1);
    return `${t.trimEnd()}…`;
  };
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const longer = line ? `${line} ${word}` : word;
    if (measure(longer) <= width) {
      line = longer;
      continue;
    }
    if (line) out.push(line);
    line = word;
  }
  if (line) out.push(line);
  const fits = out.slice(0, lines);
  if (out.length > lines) fits[lines - 1] = cut(`${fits[lines - 1]} ${out[lines]}`);
  return fits.map((l) => (measure(l) > width ? cut(l) : l));
}
