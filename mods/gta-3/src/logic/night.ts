import type { MapFile } from "@mods/gta-de";

/** How each colour of the game's map looks at night in the rain, in the order it is drawn. All pieces of this map lie
 * at the same height, so the order has to come from what they are; what comes last covers the rest. */
export const LAYERS = [
  { material: "MI_Brown_04", colour: "#1b2022", what: "shore" },
  { material: "MI_Green_01", colour: "#14262a", what: "land" },
  { material: "MI_Green_02", colour: "#1a2f30", what: "land" },
  { material: "MI_Brown_01", colour: "#1d272b", what: "land" },
  { material: "MI_Yellow_01", colour: "#3b3a31", what: "sand" },
  { material: "MI_Brown_03", colour: "#242f36", what: "track" },
  { material: "MI_Grey_04", colour: "#22323d", what: "pavement" },
  { material: "MI_Grey_01", colour: "#1b2832", what: "pavement" },
  { material: "MI_White_01", colour: "#2b3c4a", what: "building" },
  { material: "MI_Black_01", colour: "#53697a", what: "road" },
  { material: "MI_Grey_03", colour: "#435868", what: "bridge" },
  { material: "MI_Maroon_01", colour: "#6e3a26", what: "rail" },
] as const;
export type What = (typeof LAYERS)[number]["what"];

export interface Tile {
  /** Metres. */
  box: [number, number, number, number];
  /** x1, y1, x2, y2, x3, y3 in metres, one after the other, for each entry of LAYERS. */
  layers: number[][];
}

/** Sorts the map's triangles by what they are. The sea and colours we don't know are left out: dark water shows. */
export function tiles(map: MapFile): Tile[] {
  return map.pieces.flatMap((piece) => {
    const layers: number[][] = LAYERS.map(() => []);
    for (const run of piece.runs) {
      const i = LAYERS.findIndex((l) => l.material === map.colours[run.colour]?.name);
      if (i < 0) continue;
      for (const c of run.corners) layers[i]!.push(piece.points[2 * c]! / 10, piece.points[2 * c + 1]! / 10);
    }
    return layers.some((l) => l.length) ? [{ box: piece.box.map((v) => v / 10) as Tile["box"], layers }] : [];
  });
}

/** Places for the light of street lamps: middles of road triangles, never closer than `apart` metres. */
export function lamps(list: readonly Tile[], apart: number): [number, number][] {
  const road = LAYERS.findIndex((l) => l.what === "road");
  const cells = new Map<string, [number, number][]>();
  const out: [number, number][] = [];
  for (const { layers } of list) {
    const t = layers[road]!;
    for (let i = 0; i + 5 < t.length; i += 6) {
      const at: [number, number] = [(t[i]! + t[i + 2]! + t[i + 4]!) / 3, (t[i + 1]! + t[i + 3]! + t[i + 5]!) / 3];
      const [cx, cy] = [Math.floor(at[0] / apart), Math.floor(at[1] / apart)];
      let free = true;
      for (let a = -1; a <= 1 && free; a++)
        for (let b = -1; b <= 1 && free; b++)
          free = !cells.get(`${cx + a},${cy + b}`)?.some((o) => Math.hypot(o[0] - at[0], o[1] - at[1]) < apart);
      if (!free) continue;
      cells.set(`${cx},${cy}`, [...(cells.get(`${cx},${cy}`) ?? []), at]);
      out.push(at);
    }
  }
  return out;
}
