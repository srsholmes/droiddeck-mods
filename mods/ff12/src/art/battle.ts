import { Bytes, count } from "./bytes.ts";
import { decode, type Letters } from "./text.ts";

/** The names in battle_pack.bin, the game's large table of everything. After Cybranfox's BattlePack.java and ReferenceStep.java (MIT). */
export interface Names {
  /** Items from 0, equipment from 0x1000, magicks from 0x3000, technicks from 0x4000. */
  things: ReadonlyMap<number, string>;
  /** What a gambit does, by its number. */
  actions: ReadonlyMap<number, string>;
  /** When it does it, from 0x6000. */
  conditions: ReadonlyMap<number, string>;
  licences: ReadonlyMap<number, string>;
  /** The party and the guests. */
  people: ReadonlyMap<number, string>;
  statuses: ReadonlyMap<number, { name: string; bad: boolean }>;
  elements: ReadonlyMap<number, string>;
  /** Tables in it that could not be read. */
  problems: readonly string[];
}

export function readNames(data: Uint8Array, letters: Letters): Names {
  const pack = sections(new Bytes(data));
  const groups = sections(part(pack, 61));
  const cache = new Map<number, Bytes[]>();
  const group = (g: number) => {
    let s = cache.get(g);
    if (!s) cache.set(g, (s = groups[g]?.length ? sections(groups[g]!) : []));
    return s;
  };
  const say = (g: number, row: number) => {
    const b = group(g)[row]?.data;
    if (!b) return undefined;
    const from = b.findIndex((x) => x !== 0);
    if (from < 0) return undefined;
    const to = b.indexOf(0, from);
    return decode(b.subarray(from, to < 0 ? b.length : to), letters) || undefined;
  };
  const text = (id: number) => say(id >>> 11, id & 2047);
  /** Rows that can't be named are left out; a table that can't be read leaves only its own names out. */
  const problems: string[] = [];
  const rows = (section: number): Bytes[] => {
    try {
      return records(part(pack, section));
    } catch (e) {
      problems.push(`table ${section}: ${e instanceof Error ? e.message : String(e)}`);
      return [];
    }
  };
  const table = <T>(section: number, name: (row: Bytes, i: number) => T | undefined): Map<number, T> => {
    const found = new Map<number, T>();
    for (const [i, row] of rows(section).entries()) {
      const n = name(row, i);
      if (n !== undefined) found.set(i, n);
    }
    return found;
  };

  const actions = new Map<number, string>();
  const things = new Map(table(18, (r) => text(r.u16(8))));
  for (const [i, name] of table(13, (r) => text(r.u16(2)))) things.set(0x1000 + i, name);
  rows(14).forEach((r, i) => {
    const [kind, id, name] = [r.u8(0x1e), r.u16(0x22), text(r.u16(0x34))];
    if (name === undefined) return;
    if ((kind === 1 && id >= 0x3000 && id < 0x3051) || (kind === 2 && id >= 0x4000 && id < 0x4018)) things.set(id, name);
    if (kind <= 3) actions.set(i, name);
  });
  const conditions = new Map([...table(7, (r) => say(6, r.u16(0x14) - 0x3000))].map(([i, name]) => [0x6000 + i, name]));
  return {
    things,
    actions,
    conditions,
    licences: table(12, (r) => text(r.u16(0))),
    people: table(16, (r) => text(r.u16(0x30))),
    statuses: table(15, (r) => {
      const name = text(r.u16(0));
      return name === undefined ? undefined : { name, bad: (r.u16(6) & 0x2000) !== 0 };
    }),
    elements: table(41, (r) => text(r.u16(0))),
    problems,
  };
}

function part(all: Bytes[], n: number): Bytes {
  const s = all[n];
  if (!s) throw new Error(`the battle table has no part ${n}`);
  return s;
}

/** u32 how many, then where each starts. */
function sections(d: Bytes): Bytes[] {
  const n = count(d.u32(0), 65536, "parts");
  return Array.from({ length: n }, (_, i) => d.cut(d.u32(4 + 4 * i), i + 1 < n ? d.u32(8 + 4 * i) : d.length));
}

/** "st2e" again: u32 how many, how long each, where the first is. */
function records(d: Bytes): Bytes[] {
  d.need("st2e");
  const [n, size, at] = [count(d.u32(4), 65536, "rows"), d.u32(8), d.u32(12)];
  return Array.from({ length: n }, (_, i) => d.cut(at + i * size, at + (i + 1) * size));
}

/** A licence board: columns, rows, and the licence on each square, undefined where there is none. */
export interface Board {
  width: number;
  height: number;
  squares: readonly (number | undefined)[];
}
export function readBoard(data: Uint8Array): Board {
  const d = new Bytes(data).need("licd");
  const [width, height] = [count(d.u16(4), 64, "columns"), count(d.u16(6), 64, "rows")];
  if (d.length !== 8 + 2 * width * height) throw new Error("the board does not fit its size");
  return {
    width,
    height,
    squares: Array.from({ length: width * height }, (_, i) => (d.u16(8 + 2 * i) === 0xffff ? undefined : d.u16(8 + 2 * i))),
  };
}
