import type { Spot } from "../logic/geo.ts";
import type { View } from "../logic/tiles.ts";

/** Painted that much wider than the view on each side, CSS px: a drive only moves the sheet until it gets there. */
const MARGIN = 160;

/**
 * The ground under everything that moves, painted now and then onto a sheet of its own and only moved in between, by whole pixels: then the
 * processor just copies it. Scaling it for every picture took the handheld 60 ms and more.
 */
export function groundSheet() {
  let sheet: HTMLCanvasElement | undefined;
  let of: { at: Spot; scale: number; wide: number; high: number; from: readonly unknown[] } | undefined;
  let unfinished = false;
  /**
   * `view` in device pixels, `from`: what it is painted from, new when one of them is. `paint` fills a wider one and says whether something is
   * still to come. Then it is called `again` for the next picture, to add that to what it painted. Returns whether something is still to come.
   */
  return (
    g: CanvasRenderingContext2D,
    view: View,
    dpr: number,
    from: readonly unknown[],
    paint: (pen: CanvasRenderingContext2D, wider: View, again: boolean) => boolean,
  ): boolean => {
    const margin = Math.round(MARGIN * dpr);
    const [wide, high] = [view.width + 2 * margin, view.height + 2 * margin];
    const off = (s: Spot) => [Math.round((s.x - view.at.x) * view.scale), Math.round((view.at.y - s.y) * view.scale)] as const;
    const same = of && of.scale === view.scale && of.wide === wide && of.high === high && from.every((x, i) => x === of!.from[i]);
    const again = !!sheet && !!of && !!same && off(of.at).every((n) => Math.abs(n) <= margin);
    if (!sheet || !of || !again || unfinished) {
      sheet ??= document.createElement("canvas");
      if (sheet.width !== wide || sheet.height !== high) ((sheet.width = wide), (sheet.height = high));
      if (!of || !again) of = { at: { x: view.at.x, y: view.at.y }, scale: view.scale, wide, high, from };
      const pen = sheet.getContext("2d", { alpha: false, willReadFrequently: true })!;
      unfinished = paint(pen, { at: of.at, scale: view.scale, width: wide, height: high }, again);
    }
    const [x, y] = off(of.at);
    g.drawImage(sheet, x - margin, y - margin);
    return unfinished;
  };
}
