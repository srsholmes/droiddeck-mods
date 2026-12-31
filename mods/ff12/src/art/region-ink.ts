import { inked, type Grid } from "../logic/map.ts";
import type { RegionFile } from "./region.ts";

/** A region with the tiles of each sheet that have ink at all: worked out once, as it looks at every pixel. */
export interface Region extends RegionFile {
  inked: Grid[];
}
export const inkedAll = (file: RegionFile): Region => ({
  ...file,
  inked: file.sheets.map(inked),
});
