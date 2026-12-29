import type { Crate, Packed } from "../protocol.ts";

/** What can be told of a crate's worth: the sum of what the player knows the price of, and how many they have never sold. */
export function worth(items: readonly Packed[]): { sum: number; known: number; unsold: number } {
  const priced = items.filter((i) => i.worth !== undefined);
  return { sum: priced.reduce((sum, i) => sum + i.worth!, 0), known: priced.length, unsold: items.filter((i) => i.unsold).length };
}

export const dollars = (value: number) => `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** The box around an item's cells, in cells. */
export function box(item: Pick<Packed, "cells">): { x: number; y: number; w: number; h: number } {
  const xs = item.cells.map((c) => c[0]);
  const ys = item.cells.map((c) => c[1]);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 };
}

/** The part of the grid that has cells: hulls differ, and the empty edge only makes the rest smaller. */
export function used(cells: Crate["cells"]): { x: number; y: number; w: number; h: number } {
  const rows = cells.map((row, y) => ({ y, from: row.search(/[^.]/), to: row.search(/\.*$/) })).filter((r) => r.from >= 0);
  if (!rows.length) return { x: 0, y: 0, w: 0, h: 0 };
  const x = Math.min(...rows.map((r) => r.from));
  return { x, y: rows[0]!.y, w: Math.max(...rows.map((r) => r.to)) - x, h: rows.at(-1)!.y - rows[0]!.y + 1 };
}

export const room = (crate: Crate) => {
  const all = crate.cells.join("").replaceAll(".", "").length;
  const taken = new Set(crate.items.flatMap((i) => i.cells.map((c) => c.join()))).size;
  return { all, taken };
};
