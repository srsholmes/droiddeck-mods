/**
 * The game's own tables, from the player's resources.bin. Little-endian, each starting with a u32 count. How they are laid
 * out was found by reading the files and the exe; docs/plan.md lists what is known.
 */
export interface Tech {
  id: number;
  /** Missing when the texts could not be read. */
  name?: string;
  magic: boolean;
  /** Heroes who do it together, one to three, with what each pays. */
  by: readonly { hero: number; mp: number; needs: number }[];
  /** Bits: 1 lightning, 2 shadow, 4 water, 8 fire. */
  elements: number;
  /** 0: does no damage. */
  power: number;
  reach: "one" | "all" | "area" | "friends";
}
export interface Room {
  name?: string;
  /** Which group of names it uses: the era. */
  bank: number;
  /** Chests by their bit in the save. */
  chests: readonly number[];
}
export interface Tables {
  monsters: readonly string[];
  /** What Ayla's Charm can take from each, as an item's name. */
  charms: ReadonlyMap<number, string>;
  techs: readonly Tech[];
  rooms: readonly Room[];
}

const FIRST_ITEM = [0, 111, 161, 200, 259, 302, 102, 74, 46, 34, 2, 99, 1];
const ROCK_TECHS = 112; // from here on: triple techs that need a rock in the bag, which this mod does not see

const lines = (b: Uint8Array) =>
  new TextDecoder()
    .decode(b)
    .replace(/^\ufeff/, "")
    .split(/\r?\n/);

export type TableFile =
  "monster" | "item" | "tech" | "map" | "gain" | "rooms" | "chestat" | "chests" | "techbase" | "techwho" | "techneed" | "techmp" | "techhit" | "techaim";

export function readTables(files: Record<TableFile, Uint8Array>): Tables {
  const at = (name: TableFile) => new DataView(files[name].buffer, files[name].byteOffset, files[name].byteLength);
  const count = (name: TableFile) => at(name).getUint32(0, true);
  const items = lines(files.item);
  const gain = at("gain");
  const charms = new Map<number, string>();
  for (let i = 0; i < count("gain"); i++) {
    const code = gain.getUint16(4 + 10 * i + 6, true);
    const first = FIRST_ITEM[code >> 12];
    const name = code && first !== undefined ? items[first + (code & 0xfff)]?.trim() : undefined;
    if (name) charms.set(i, name);
  }
  return { monsters: lines(files.monster).map((s) => s.trim()), charms, techs: techs(files, at), rooms: rooms(files, at) };
}

function techs(files: Record<TableFile, Uint8Array>, at: (name: TableFile) => DataView): Tech[] {
  const names = lines(files.tech);
  const [base, who, need, mp, hit, aim] = [at("techbase"), at("techwho"), at("techneed"), at("techmp"), at("techhit"), at("techaim")];
  const out: Tech[] = [];
  for (let id = 1; id < Math.min(base.getUint32(0, true), ROCK_TECHS); id++) {
    const b = (i: number) => base.getUint8(4 + 15 * id + i);
    const row = b(0) & 0x7f;
    const heroes = [0, 1, 2].map((i) => who.getUint8(4 + 3 * row + i)).filter((h) => h < 7);
    const costs = new Map([11, 12, 13].map(b).flatMap((t) => (t > 0 && t <= 56 ? [[(t - 1) >> 3, mp.getUint8(4 + t)] as const] : [])));
    /* the levels stand in the order of the heroes' numbers, not in that of the member table */
    const sorted = [...heroes].sort((x, y) => x - y);
    const by = sorted.map((hero, i) => ({
      hero,
      mp: costs.get(hero) ?? 0,
      needs: heroes.length === 1 ? ((id - 1) & 7) + 1 : need.getUint8(4 + 3 * (id < 102 ? id - 57 : id - 102 + 45) + i),
    }));
    const kind = b(3);
    const power = kind ? [5, 6, 7].map((i) => b(i) & 0x7f).reduce((sum, e) => sum + (e < hit.getUint32(0, true) ? hit.getUint8(4 + 12 * e + 9) : 0), 0) : 0;
    const target = aim.getUint8(4 + 2 * id);
    const name = names[id]?.replace(/^★/, "").trim();
    out.push({
      id,
      ...(name && { name }),
      magic: (b(0) & 0x80) !== 0,
      by,
      elements: (kind & 0x80 ? 1 : 0) | (kind & 0x40 ? 2 : 0) | (kind & 0x20 ? 4 : 0) | (kind & 0x10 ? 8 : 0),
      power,
      reach: target & 0x80 ? "friends" : target === 7 ? "one" : target === 8 ? "all" : "area",
    });
  }
  return out;
}

function rooms(files: Record<TableFile, Uint8Array>, at: (name: TableFile) => DataView): Room[] {
  const words = lines(files.map).map((s) => s.slice(s.indexOf(",") + 1).replace(/\\/g, ""));
  const [name, from, chest] = [at("rooms"), at("chestat"), at("chests")];
  const total = chest.getUint32(0, true);
  const last = from.getUint32(0, true);
  return Array.from({ length: name.getUint32(0, true) }, (_, i) => {
    const text = words[name.getUint16(6 + 4 * i, true) - 1]?.trim();
    const start = i < last ? from.getUint16(4 + 2 * i, true) : total;
    const end = i + 1 < last ? from.getUint16(6 + 2 * i, true) : total;
    const chests: number[] = [];
    for (let n = start; n < end; n++) if (chest.getUint16(4 + 6 * n, true)) chests.push(n); // no spot in the room: not a chest
    return { ...(text && !/^[? ]*$/.test(text) && { name: text }), bank: name.getUint16(4 + 4 * i, true), chests };
  });
}
