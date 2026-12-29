export interface View {
  /** Panel pixels per painting pixel. */
  scale: number;
  /** Where the painting's middle is on the panel. */
  x: number;
  y: number;
}
interface Size {
  width: number;
  height: number;
}

const clamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));

/**
 * Fits the painting to the panel: edge to edge where that keeps most of the scene in sight, otherwise as large as
 * sensible, following you. `free` is the part of the panel's width without the tabs.
 */
export function viewOf(panel: Size, painting: Size, you: { x: number; y: number } | undefined, free = panel.width): View {
  const fit = Math.min(panel.width / painting.width, panel.height / painting.height);
  const cover = Math.max(panel.width / painting.width, panel.height / painting.height);
  const scale = Math.min(cover, fit * 1.7);
  const half = { x: (painting.width * scale) / 2, y: (painting.height * scale) / 2 };
  const along = (size: number, h: number, target: number, middle: number) => (2 * h <= size ? size / 2 : clamp(middle - target * scale, size - h, h));
  return { scale, x: along(panel.width, half.x, you?.x ?? 0, free / 2), y: along(panel.height, half.y, you?.y ?? 0, panel.height / 2) };
}

/** An exit often lies just past the edge of the picture. One up to a tile away is marked on the edge, so it stays in sight. */
export function onEdge<T extends { x: number; y: number }>(spot: T, picture: Size): T {
  const pull = (v: number, size: number) => (Math.abs(v) > size / 2 + 16 ? v : clamp(v, 5 - size / 2, size / 2 - 5));
  return { ...spot, x: pull(spot.x, picture.width), y: pull(spot.y, picture.height) };
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Spot {
  x: number;
  y: number;
  text: string;
  /** Lower goes first. */
  rank: number;
}
export interface Placed extends Spot {
  /** Left out when there is no room: the dot stays. */
  label?: Box;
}

export const LABEL_HEIGHT = 26;
/** Wide enough for Signika bold at 20 px. */
export const labelWidth = (text: string) => Math.ceil(text.length * 10.6 + 8);

const meets = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Puts at most `most` labels next to their dots without covering each other, the dots or `busy` parts of the panel. */
export function placeLabels(spots: Spot[], area: Box, busy: Box[], most = 6): Placed[] {
  const dot = (s: Spot): Box => ({ x: s.x - 9, y: s.y - 9, width: 18, height: 18 });
  const taken = [...busy, ...spots.map(dot)];
  let left = most;
  return [...spots]
    .sort((a, b) => a.rank - b.rank)
    .map((spot) => {
      if (left <= 0) return spot;
      const width = labelWidth(spot.text);
      const height = LABEL_HEIGHT;
      for (const gap of [14, 30, 52, 78]) {
        const options: [number, number][] = [
          [spot.x - width / 2, spot.y - gap - height],
          [spot.x + gap, spot.y - gap - height / 2],
          [spot.x - gap - width, spot.y - gap - height / 2],
          [spot.x + gap, spot.y - height / 2],
          [spot.x - gap - width, spot.y - height / 2],
          [spot.x - width / 2, spot.y + gap],
          [spot.x + gap, spot.y + gap - height / 2],
          [spot.x - gap - width, spot.y + gap - height / 2],
        ];
        for (const [x, y] of options) {
          const box = { x, y, width, height };
          const inside = x >= area.x && y >= area.y && x + width <= area.x + area.width && y + height <= area.y + area.height;
          if (!inside || taken.some((t) => meets(t, box))) continue;
          taken.push(box);
          left--;
          return { ...spot, label: box };
        }
      }
      return spot;
    });
}
