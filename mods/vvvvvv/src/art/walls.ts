import { closest, css, type Colour } from "../logic/colours.ts";
import type { Picture } from "./files.ts";

/** tiles.png holds walls in many colours, side by side: each three tiles wide, its plain middle first, its bright edge two rows below. */
const TILE = 8;
const SETS = Array.from({ length: 24 }, (_, i) => ({ x: (i % 12) * 3 * TILE, y: (2 + 5 * Math.floor(i / 12)) * TILE }));

export interface Wall {
  /** An address of one tile. */
  tile: string;
  edge: Colour;
}
/** The game's wall whose edge is closest in colour. */
export function wallFor(tiles: Picture, to: Colour): Wall {
  const edges = SETS.map(({ x, y }): Colour => {
    const i = 4 * ((y + 2 * TILE) * tiles.data.width + x);
    return [tiles.data.data[i]!, tiles.data.data[i + 1]!, tiles.data.data[i + 2]!];
  });
  const n = closest(edges, to);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = TILE;
  canvas.getContext("2d")!.drawImage(tiles.canvas, SETS[n]!.x, SETS[n]!.y, TILE, TILE, 0, 0, TILE, TILE);
  return { tile: `url(${canvas.toDataURL()})`, edge: edges[n]! };
}
/** Some of a colour made lighter (255) or darker (0). Chromium 109 has no color-mix(). */
const mixed = (colour: Colour, to: number, part: number) => colour.map((c) => Math.round(c + (to - c) * part)) as unknown as Colour;
export const wallStyle = (wall: Wall | undefined, light: Colour) =>
  ({
    "--light": css(light),
    "--glow": css(light, 0.4),
    ...(wall && {
      "--wall": wall.tile,
      "--edge": css(wall.edge),
      "--edge-lit": css(mixed(wall.edge, 255, 0.4)),
      "--edge-low": css(mixed(wall.edge, 0, 0.45)),
    }),
  }) as React.CSSProperties;
