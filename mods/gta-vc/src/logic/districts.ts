import type { Spot } from "@mods/gta-de";

/** The city's twelve districts by the key the game's own list uses. */
const NAMES: Record<string, string> = {
  DTOWN: "Downtown",
  BEACH1: "Ocean Beach",
  BEACH2: "Washington Beach",
  BEACH3: "Vice Point",
  A_PORT: "Escobar International",
  STARI: "Starfish Island",
  PORNI: "Prawn Island",
  GOLFC: "Leaf Links",
  JUNKY: "Junkyard",
  DOCKS: "Viceport",
  HAVANA: "Little Havana",
  HAITI: "Little Haiti",
};
export interface District {
  name: string;
  box: [west: number, south: number, east: number, north: number];
}

/** Reads the game's list: "KEY, type, x, y, z, x, y, z, level" a line. Lines that are something else are skipped. */
export function readDistricts(text: string | undefined): District[] {
  return (text ?? "").split(/\r?\n/).flatMap((line) => {
    const [key = "", , ...rest] = line.split(",").map((s) => s.trim());
    const [x0, y0, , x1, y1] = rest.map(Number);
    const name = NAMES[key];
    if (!name || ![x0, y0, x1, y1].every(Number.isFinite)) return [];
    return [{ name, box: [Math.min(x0!, x1!), Math.min(y0!, y1!), Math.max(x0!, x1!), Math.max(y0!, y1!)] }];
  });
}

const size = ({ box: [x0, y0, x1, y1] }: District) => (x1 - x0) * (y1 - y0);
/** The smallest district around a place; undefined out at sea. */
export const districtAt = (all: readonly District[], { x, y }: Spot): string | undefined =>
  all.filter(({ box: [x0, y0, x1, y1] }) => x >= x0 && x <= x1 && y >= y0 && y <= y1).sort((a, b) => size(a) - size(b))[0]?.name;

/** The names that fit next to each other at this zoom (pixels to a metre), larger districts first. */
export function namesThatFit(all: readonly District[], zoom: number): { text: string; x: number; y: number }[] {
  const kept: { text: string; x: number; y: number }[] = [];
  for (const { name, box } of [...all].sort((a, b) => size(b) - size(a))) {
    const label = { text: name, x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2 };
    const wide = (other: string) => (name.length + other.length) * 4;
    if (kept.every((k) => Math.abs(k.x - label.x) * zoom > wide(k.text) || Math.abs(k.y - label.y) * zoom > 18)) kept.push(label);
  }
  return kept;
}
