/**
 * Invented files in the game's own formats: for the tests of src/art, and for looking at the page without the game
 * (made-up-files.ts writes them to game-files/). Nothing in here comes from the game: the country of Velmora, its people
 * and its words are made up.
 */
type Row = { at: number; of: "u8" | "u16" | "u32" | "f32"; v: number };
const row = (size: number, ...fields: Row[]) => {
  const b = Buffer.alloc(size);
  for (const { at, of, v } of fields)
    if (of === "u8") b.writeUInt8(v, at);
    else if (of === "u16") b.writeUInt16LE(v & 0xffff, at);
    else if (of === "u32") b.writeUInt32LE(v >>> 0, at);
    else b.writeFloatLE(v, at);
  return b;
};
const u8 = (at: number, v: number): Row => ({ at, of: "u8", v });
const u16 = (at: number, v: number): Row => ({ at, of: "u16", v });
const u32 = (at: number, v: number): Row => ({ at, of: "u32", v });
const f32 = (at: number, v: number): Row => ({ at, of: "f32", v });
const u16s = (...v: number[]) => row(2 * v.length, ...v.map((n, i) => u16(2 * i, n)));
const u32s = (...v: number[]) => row(4 * v.length, ...v.map((n, i) => u32(4 * i, n)));
const ascii = (s: string) => Buffer.from(s, "latin1");
const join = Buffer.concat;

const PUNCTUATION = new Map([...` %&+-=,.:'<`].map((c, i) => [c, [0x04, 0x9e, 0xa0, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xaa, 0xac, 0xb2][i]!]));
/** Letters only the font table knows. */
const EXTRA = new Map([["!", 0xd0], ["?", 0xd1], ["é", 0xd2]]); // prettier-ignore
export function text(s: string): Buffer {
  return Buffer.from(
    [...s].map((c) => {
      const n = c.charCodeAt(0);
      if (n >= 65 && n <= 90) return n - 65 + 0x20;
      if (n >= 97 && n <= 122) return n - 97 + 0x3a;
      if (n >= 48 && n <= 57) return n - 48 + 0x85;
      if (c === "\n") return 2;
      return PUNCTUATION.get(c) ?? EXTRA.get(c) ?? raise(`no letter for ${c}`);
    }),
  );
}
const raise = (why: string): never => {
  throw new Error(why);
};
const zero = Buffer.alloc(1);
const ended = (s: string | Buffer) => join([typeof s === "string" ? text(s) : s, zero]);

export function font(): Buffer {
  const n = 224;
  const letters = new Map([...EXTRA].map(([c, b]) => [b, c]));
  const glyphs = Array.from({ length: n }, (_, i) => {
    const g = row(36, u32(0, i));
    Buffer.from(letters.get(i + 32) ?? "").copy(g, 4);
    return g;
  });
  return join([row(40, u32(0, 1), u32(4, n), u32(36, 36)), ...glyphs]);
}

export function texts(all: Record<number, string>): Buffer {
  const ids = Object.keys(all).map(Number);
  const words = ids.map((id) => ended(all[id]!));
  const base = 4 + 4 * ids.length;
  let at = base;
  const offsets = words.map((w) => (at += w.length) - w.length);
  const body = join([u32s(ids.length, ...offsets), ...words]);
  const outer = 32 + 4 * ids.length;
  return join([row(32, u32(0, 0x65327473), u32(4, ids.length), u32(8, 4), u32(12, 32), u32(20, outer)), u32s(...ids), u32s(1, 12, 12 + body.length), body]);
}

export function areas(names: Record<number, string>, count: number): Buffer {
  const offsets: number[] = Array.from({ length: count + 1 }, () => 0); // one region without a name
  let at = 16 + 2 * offsets.length;
  const words = Object.entries(names).map(([id, name]) => {
    offsets[Number(id)] = at;
    const w = ended(name);
    at += w.length;
    return w;
  });
  return join([ascii("PLMN"), u32s(count, 1, count + 1), u16s(...offsets), ...words]);
}

export function people(names: string[]): Buffer {
  const words = names.flatMap((n) => [ended(n), ended(n)]);
  let at = 12 + 4 * words.length;
  return join([ascii("NPC0"), u32s(0, words.length, ...words.map((w) => (at += w.length) - w.length)), ...words]);
}
/** What a hunt's text has where the game inserts somebody's name. */
export const insert = (who: number): Buffer => Buffer.from([15, 0x38, 1 | ((who >> 14) & 1 ? 0x40 : 0), 0x80 | (who >> 8), 0x80 | (who & 0x7f)]);

/** The story's gates: rows of numbers. */
export function gates(rows: (number[] | undefined)[]): Buffer {
  let at = 10 + 2 * rows.length;
  const offsets = rows.map((r) => (r ? (at += 2 * r.length) - 2 * r.length : 0));
  return join([ascii("FLAGROM1"), u16s(rows.length, ...offsets, ...rows.flatMap((r) => r?.map((v, i) => (i === r.length - 1 ? v | 0x8000 : v)) ?? []))]);
}

export function directions(rows: { from: number; gate: number; text: number }[]): Buffer {
  const head = row(16, u32(0, 0x70616d63), u16(8, 16), u16(10, 16));
  return join([head, u16s(0, 0), u32s(rows.length), ...rows.map((r) => row(8, u16(0, r.from), u16(2, r.gate), u16(6, r.text)))]);
}
export function guide(lines: string[]): Buffer {
  const words = lines.map(ended);
  const base = 16 + 8 * words.length;
  let at = 0;
  return join([row(16, u32(0, 0x70616d67), u16(8, base), u16(14, words.length)), ...words.map((w) => row(8, u16(4, (at += w.length) - w.length))), ...words]);
}

export interface MadeUpHunt {
  quest: number;
  title: number;
  /** One a stage of five. */
  phases: number[];
  pages: (string | Buffer)[];
}
export function hunts(all: MadeUpHunt[]): { list: Buffer; journal: Buffer } {
  // a quest that is no hunt stands in between, as in the game
  const list = [row(8, u32(0, 1), u32(4, (1 << 8) | 2)), ...all.map((h) => row(8, u32(0, h.title), u32(4, (h.quest << 8) | 1)))];
  const stories = all.map((h) => ended(join(h.pages.flatMap((p, i) => [...(i ? [Buffer.from([3])] : []), typeof p === "string" ? text(p) : p]))));
  const phases = all.map((h) =>
    Buffer.from(Array.from({ length: 28 }, (_, i) => (h.phases[2 * i] ?? h.phases.at(-1)!) | ((h.phases[2 * i + 1] ?? h.phases.at(-1)!) << 4))),
  );
  const tale = 16 + 20 * all.length;
  let at = 0;
  const rows = stories.map((s) => row(20, u16(4, (at += s.length) - s.length), u16(6, 0xffff)));
  return {
    list: join([row(12, u32(0, 0x64747371), u16(8, 1), u16(10, list.length)), ...list]),
    journal: join([row(16, u16(4, tale), u16(6, 0xffff), u16(10, tale + at), u16(14, all.length)), ...rows, ...stories, ...phases]),
  };
}

const sections = (parts: Buffer[]) => {
  let at = 4 + 4 * parts.length;
  return join([u32s(parts.length, ...parts.map((p) => (at += p.length) - p.length)), ...parts]);
};
const records = (rows: Buffer[], size: number, at = 16) => join([row(at, u32(0, 0x65327473), u32(4, rows.length), u32(8, size), u32(12, at)), ...rows]);

export interface MadeUpNames {
  items: string[];
  equipment: string[];
  magicks: string[];
  technicks: string[];
  conditions: string[];
  licences: string[];
  people: string[];
  statuses: { name: string; bad: boolean }[];
  elements: string[];
}
/** The large table. Its texts: group 0 holds all names, group 6 what gambits ask. */
export function battle(n: MadeUpNames): Buffer {
  const words: Buffer[] = [];
  const say = (s: string) => words.push(join([zero, ended(s)])) - 1;
  const parts: Buffer[] = Array.from({ length: 62 }, () => Buffer.alloc(0));
  parts[7] = records(
    n.conditions.map((_, i) => row(32, u16(0x14, 0x3000 + i))),
    32,
  );
  parts[12] = records(
    n.licences.map((s) => row(24, u16(0, say(s)))),
    24,
  );
  parts[13] = records(
    n.equipment.map((s) => row(52, u16(2, say(s)))),
    52,
  );
  const action = (kind: number, id: number, name: number) => row(0x38, u8(0x1e, kind), u16(0x22, id), u16(0x34, name));
  const actions = Array.from({ length: 0xb6 }, () => action(9, 0, say("")));
  n.magicks.forEach((s, i) => (actions[i] = action(1, 0x3000 + i, say(s))));
  n.items.forEach((s, i) => (actions[0x52 + i] = action(0, i, say(s))));
  actions[0x96] = action(3, 0, say("Attack"));
  n.technicks.forEach((s, i) => (actions[0x9e + i] = action(2, 0x4000 + i, say(s))));
  parts[14] = records(actions, 0x38);
  parts[15] = records(
    n.statuses.map((s) => row(40, u16(0, say(s.name)), u16(6, s.bad ? 0x2000 : 0))),
    40,
    32,
  );
  parts[16] = records(
    n.people.map((s) => row(0x34, u16(0x30, say(s)))),
    0x34,
  );
  parts[18] = records(
    n.items.map((s) => row(12, u16(8, say(s)))),
    12,
  );
  parts[41] = records(
    n.elements.map((s) => u16s(say(s))),
    2,
    32,
  );
  parts[61] = sections([sections(words), ...Array.from({ length: 5 }, () => Buffer.alloc(0)), sections(n.conditions.map((s) => ended(s)))]);
  return sections(parts);
}

export const board = (width: number, height: number, squares: (number | undefined)[]): Buffer =>
  join([ascii("licd"), u16s(width, height, ...squares.map((n) => n ?? 0xffff))]);

export interface MadeUpSheet {
  map: number;
  width: number;
  height: number;
  ink: Uint8Array;
  x0: number;
  z0: number;
}
export interface MadeUpMark {
  map: number;
  group: number;
  type: number;
  sx: number;
  sy: number;
  dx: number;
  dy: number;
  gate: number;
}
export function region(sheets: MadeUpSheet[], marks: MadeUpMark[]): Buffer {
  const maps = [...new Set(sheets.map((s) => s.map))];
  const infos = maps.map((map) => {
    const head = Buffer.alloc(0x40);
    head.writeUInt16LE(map, 0);
    ascii("NAVIICN2").copy(head, 8);
    head.writeUInt16LE(10, 16);
    const rows: Buffer[] = [];
    for (let g = 1; g < 10; g++) {
      const mine = marks.filter((m) => m.map === map && m.group === g);
      head.writeUInt16LE(0x38 + 16 * rows.length, 8 + 0xa + 4 * g);
      head.writeUInt16LE(mine.length, 8 + 0xc + 4 * g);
      rows.push(...mine.map((m) => row(16, u16(0, m.sx), u16(2, m.sy), u16(4, m.dx), u16(6, m.dy), u16(8, m.type), u16(10, m.gate))));
    }
    return join([head, ...rows]);
  });
  let at = 4 + 2 * maps.length + (maps.length % 2 ? 2 : 0);
  const starts = infos.map((b) => (at += b.length) - b.length);
  const table = 16 + at;
  const pictures = sheets.map((s) => {
    const head = row(
      64,
      u32(0, 0x324d4954),
      u16(6, 1),
      u32(16, 48 + s.ink.length),
      u32(24, s.ink.length),
      u16(28, 48),
      u8(35, 5),
      u16(36, s.width),
      u16(38, s.height),
    );
    return join([head, s.ink]);
  });
  return join([
    row(16, u32(0, 0x636f6c73), u16(10, table)),
    row(4 + 2 * maps.length + (maps.length % 2 ? 2 : 0), u32(0, maps.length), ...starts.map((v, i) => u16(4 + 2 * i, v))),
    ...infos,
    u16s(sheets.length, 4),
    u32s(...sheets.map((s) => s.map)),
    ...pictures,
    ...sheets.map((s) => row(32, u32(0, 0x3253504e), f32(16, s.x0), f32(20, s.z0), f32(24, s.width / 4), f32(28, s.height / 4))),
  ]);
}

export interface MadeUpLayout {
  places: { map: number; x: number; y: number }[];
  exits: {
    x: number;
    y: number;
    lx: number;
    ly: number;
    text: number;
    gate: number;
  }[];
  links: {
    a: number;
    b: number;
    ax: number;
    ay: number;
    bx: number;
    by: number;
  }[];
}
export function layouts(all: MadeUpLayout[]): Buffer {
  const bodies = all.map((l) =>
    join([
      Buffer.from([l.places.length, l.exits.length, l.links.length, 0]),
      ...l.places.map((p) => row(24, u16(0, p.x), u16(2, p.y), u16(12, p.map))),
      ...l.exits.map((e) => row(24, u16(0, e.x), u16(2, e.y), u16(8, e.lx), u16(10, e.ly), u16(12, e.text), u16(18, e.gate))),
      ...l.links.map((k) => row(20, u16(0, k.a), u16(2, k.b), u16(4, k.ax), u16(6, k.ay), u16(12, k.bx), u16(14, k.by))),
      Buffer.alloc(8),
    ]),
  );
  let at = 10 + 2 * all.length;
  const offsets = bodies.map((b) => (at += b.length) - b.length);
  return join([row(10, u32(0, 0x70616d6c), u8(9, all.length)), u16s(...offsets), ...bodies]);
}

export function slots(all: Record<number, number>, count: number): Buffer {
  const b = Buffer.alloc(8 + 3 * count);
  b.write("NAV");
  b.writeUInt32LE(count, 4);
  for (let i = 0; i < count; i++) b.writeUInt16LE(all[i] ?? 0xfff, 8 + 3 * i);
  return b;
}

/** 29 symbols of 24 by 24 pixels, all in one palette; `ink` gives each pixel's colour number. */
export function symbols(palette: [number, number, number, number][], ink: (type: number, x: number, y: number) => number): Buffer {
  const [width, height, size] = [256, 96, 24];
  const pixels = Buffer.alloc(width * height);
  const cuts = Array.from({ length: 29 }, (_, t) => ({
    x: (t % 10) * size,
    y: Math.floor(t / 10) * size,
  }));
  cuts.forEach((c, t) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) pixels[(c.y + y) * width + c.x + x] = ink(t, x, y);
  });
  const colours = Buffer.alloc(1024);
  palette.forEach((c, i) => colours.set(c.map((v, k) => (k === 3 ? v / 2 : v)), 4 * ((i & ~24) | ((i & 8) << 1) | ((i & 16) >> 1)))); // prettier-ignore
  const [uv, banks] = [0x20, 0x1c];
  const ext = row(
    uv + 8 * 38,
    u32(0, 0x00745865),
    u16(0x10, uv),
    u16(0x12, banks),
    ...cuts.flatMap((c, t) => [u16(uv + 8 * (9 + t), c.x), u16(uv + 8 * (9 + t) + 2, c.y), u32(uv + 8 * (9 + t) + 4, size | (size << 12))]),
  );
  const head = 48 + ext.length;
  return join([
    row(
      64,
      u32(0, 0x324d4954),
      u16(6, 1),
      u32(16, head + pixels.length + 1024),
      u32(20, 1024),
      u32(24, pixels.length),
      u16(28, head),
      u16(30, 256),
      u8(35, 5),
      u16(36, width),
      u16(38, height),
    ),
    ext,
    pixels,
    colours,
  ]);
}
