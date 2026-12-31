/**
 * An invented region, Velmora, to look at the page without the game: `bun game-src/test/made-up-world.ts` writes its files
 * to game-files/ (git-ignored) and the messages of every situation to fixtures/. The people have their names, and a few plain words such as Antidote are the game's too; every other name, text, map and number is invented.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { PEOPLE } from "../../src/data/words.ts";
import * as made from "./made-up.ts";

/** Numbers that look random and are the same every time. */
function dice(seed: number) {
  let s = seed;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

// ---------------------------------------------------------------- the land, in units of the region's map

type Way = [x0: number, y0: number, x1: number, y1: number, width: number];
const WAYS: Way[] = [
  [40, 60, 92, 50, 13], [92, 50, 130, 74, 9], [40, 60, 34, 104, 8], [34, 104, 70, 118, 11], [70, 118, 92, 50, 5], [92, 50, 100, 18, 7],
  [130, 74, 172, 60, 8], [172, 60, 214, 84, 14], [172, 60, 178, 20, 7], [214, 84, 200, 130, 8], [214, 84, 262, 70, 8],
  [262, 70, 306, 52, 12], [306, 52, 330, 96, 10], [330, 96, 280, 112, 7], [280, 112, 262, 70, 5], [330, 96, 366, 104, 6],
  [200, 130, 190, 172, 9], [190, 172, 226, 206, 13], [190, 172, 152, 196, 7], [226, 206, 262, 190, 6],
  [70, 118, 64, 150, 6], [64, 150, 98, 190, 12], [64, 150, 26, 180, 8], [98, 190, 152, 196, 6],
]; // prettier-ignore
const CLEARINGS: [x: number, y: number, r: number][] = [
  [40, 60, 15], [92, 50, 18], [70, 118, 15], [214, 84, 22], [178, 24, 11], [306, 52, 19], [330, 96, 15], [226, 206, 19], [98, 190, 17], [26, 180, 12],
]; // prettier-ignore
const ROCKS: [x: number, y: number, r: number][] = [[92, 50, 5], [214, 84, 7], [306, 55, 5], [226, 209, 6], [98, 188, 4], [52, 62, 3]]; // prettier-ignore

const sway = (x: number, y: number) =>
  2.1 * Math.sin(x * 0.31 + 1.7 * Math.sin(y * 0.13)) + 1.6 * Math.sin(y * 0.37 + 1.3 * Math.sin(x * 0.17)) + 0.7 * Math.sin((x + y) * 0.9);
/** How far a point is inside the paths; negative outside. */
function depth(x: number, y: number): number {
  let best = -Infinity;
  for (const [x0, y0, x1, y1, w] of WAYS) {
    const [dx, dy] = [x1 - x0, y1 - y0];
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)));
    best = Math.max(best, w - Math.hypot(x - x0 - t * dx, y - y0 - t * dy));
  }
  for (const [cx, cy, r] of CLEARINGS) best = Math.max(best, r - Math.hypot(x - cx, y - cy));
  best += sway(x, y);
  for (const [cx, cy, r] of ROCKS) best = Math.min(best, Math.hypot(x - cx, y - cy) - r + 0.4 * sway(y, x));
  return best;
}
const AREAS = [
  { map: 40, name: "Glasswater Weir", at: [0, 0], size: [512, 512], slot: 60 },
  {
    map: 41,
    name: "The Long Terrace",
    at: [128, 0],
    size: [512, 512],
    slot: 61,
  },
  {
    map: 42,
    name: "Saltwind Crossing",
    at: [256, 0],
    size: [512, 512],
    slot: 62,
  },
  {
    map: 43,
    name: "Hollow of Bells",
    at: [128, 128],
    size: [512, 384],
    slot: 63,
  },
  { map: 44, name: "Tamarisk Steps", at: [0, 128], size: [512, 384], slot: 64 },
] as const;
const [X0, Z0] = [-212.5, 96.25];

function sheet({ map, at, size }: (typeof AREAS)[number]): made.MadeUpSheet {
  const [width, height] = size;
  const ink = new Uint8Array(width * height);
  for (let py = 0; py < height; py++)
    for (let px = 0; px < width; px++) {
      const border = Math.min(px, py, width - px, height - py) / 4 - 7;
      const [x, y] = [at[0] + px / 4, at[1] + py / 4];
      const d = Math.min(depth(x, y), border + 0.8 * sway(y, x));
      const line = Math.max(0, 1 - Math.abs(d - 0.6) / 0.75);
      const shade = d > 0 ? 34 + 30 * Math.exp(-d / 2.4) : 0;
      const steps = d > 1.4 && d < 3.4 && (px + py) % 14 < 2 ? 34 : 0;
      const hatch = d < 0 && d > -3.2 && (px * 2 + py) % 11 < 2 ? 46 * (1 + d / 3.2) : 0;
      ink[py * width + px] = Math.min(128, Math.max(shade + steps, hatch) + 100 * line);
    }
  return { map, width, height, ink, x0: X0 + at[0] * 1, z0: Z0 + at[1] };
}

// ---------------------------------------------------------------- words

const ITEMS = ["Tonic", "Strong Tonic", "Grand Tonic", "Clear Water", "Deep Water", "Sunleaf", "Eye Salve", "Antidote", "Wake Bell", "Soft Balm", "Handkerchief", "Quicksand", "Red Phial", "Blue Phial"]; // prettier-ignore
const GEAR = ["Reed Blade", "Harbour Sword", "Ash Staff", "Kingfisher Bow", "Tin Arrows", "Salt Spear", "Twin Hooks", "Oak Buckler", "Heron Shield", "Felt Cap", "Glass Helm", "Reed Hat", "Linen Coat", "Scale Jacket", "Bell Robe", "Copper Band", "Wind Charm", "Miller's Belt"]; // prettier-ignore
const MAGICKS = ["Mend", "Greater Mend", "Ember", "Spark", "Frost", "Hush", "Haze", "Quicken", "Ward", "Raise"];
const TECHNICKS = ["Whistle", "Borrow", "First Aid", "Measure", "Charge"];
const WHEN = ["Foe: nearest", "Foe: party leader's target", "Foe: HP < 50%", "Ally: HP < 50%", "Ally: HP < 30%", "Ally: any", "Self", "Foe: flying", "Ally: status = Hushed"]; // prettier-ignore
const STATUSES = ["Down", "Stone", "Stopped", "Asleep", "Dizzy", "Hushed", "Poisoned", "Slow", "Oiled", "Quick", "Warded", "Shell"].map((name, i) => ({ name, bad: i < 9 })); // prettier-ignore
const JOBS = ["Harbour Guard", "Salt Witch", "Reedcutter", "Bellringer", "Glassblower", "Pilgrim", "Ferryman", "Hawker", "Kiln Mage", "Lantern Knight", "Drover", "Wayfinder"]; // prettier-ignore
const ELEMENT_NAMES = ["Fire", "Lightning", "Ice", "Earth", "Water", "Wind", "Holy", "Dark"];

/** Kinds of licences: how the name starts, the type in the game's table, how many there are. */
const LICENCES: [name: string, type: number, of: number][] = [["Quickening", 19, 18], ["Great Spirit", 20, 13], ["Blades", 1, 40], ["Spears", 2, 24], ["Bows", 3, 24], ["Shields", 4, 20], ["Light Armor", 5, 30], ["Heavy Armor", 6, 30], ["Accessories", 8, 30], ["Mending", 9, 30], ["Embers", 10, 30], ["Technicks", 14, 24], ["Swiftness", 15, 24], ["Channel", 16, 24]]; // prettier-ignore
const licences = LICENCES.flatMap(([name, type, of]) =>
  Array.from({ length: of }, (_, i) => ({
    name: `${name} ${i + 1}`,
    type,
    cost: 15 + 5 * ((i * 7) % 16),
  })),
);
const nodes = licences.map(({ cost, type }) => [cost, type, type === 19 ? 2 : type === 20 ? 3 : 0]);

/** A board that grows out from its middle. */
function board(seed: number): (number | undefined)[] {
  const next = dice(seed * 7919 + 13);
  const size = 24;
  const cells: (number | undefined)[] = Array.from({ length: size * size }, () => undefined);
  const left = licences.map((_, i) => i).filter((i) => (i * 31 + seed * 17) % 5 !== 0);
  const edge = [12 * size + 12];
  for (let n = 0; n < 210 && edge.length;) {
    const i = edge.splice(Math.floor(next() ** 1.7 * edge.length), 1)[0]!;
    if (cells[i] !== undefined) continue;
    const kind = Math.floor(next() * left.length);
    cells[i] = left.splice(kind, 1)[0];
    n++;
    const [x, y] = [i % size, Math.floor(i / size)];
    for (const [a, b] of [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ] as const)
      // prettier-ignore
      if (a >= 1 && b >= 1 && a < size - 1 && b < size - 1 && cells[b * size + a] === undefined && next() < 0.72) edge.push(b * size + a);
  }
  return cells;
}
const boards = JOBS.map((_, i) => board(i + 1));
/** The licences someone would own after buying outwards from the middle. */
function bought(job: number, many: number, seed: number): number[] {
  const next = dice(seed);
  const cells = boards[job]!;
  const own = new Set([12 * 24 + 12]);
  while (own.size < many) {
    const from = [...own][Math.floor(next() * own.size)]!;
    const to = from + [1, -1, 24, -24][Math.floor(next() * 4)]!;
    if (cells[to] !== undefined) own.add(to);
  }
  return [...own].map((i) => cells[i]!);
}
const bits = (bytes: number, on: Iterable<number>) => {
  const b = Buffer.alloc(bytes);
  for (const n of on) b[n >> 3]! |= 1 << (n & 7);
  return b.toString("hex");
};

// ---------------------------------------------------------------- symbols: small signs of our own, 24 by 24

const PALETTE = Array.from({ length: 256 }, (_, i): [number, number, number, number] =>
  i === 0 ? [0, 0, 0, 0] : i === 1 ? [40, 22, 12, 254] : i === 2 ? [250, 238, 206, 254] : [[190, 58, 40], [36, 110, 160], [60, 130, 70], [200, 148, 40], [120, 70, 150]][i % 5]!.concat(254) as [number, number, number, number]); // prettier-ignore
function sign(type: number, x: number, y: number): number {
  const [dx, dy] = [x - 11.5, y - 11.5];
  const r = [Math.hypot(dx, dy), Math.abs(dx) + Math.abs(dy) - 1.5, Math.max(Math.abs(dx), Math.abs(dy)) + 1][type % 3]!;
  if (r > 11) return 0;
  if (r > 9.3) return 1;
  if (r > 7.8) return 2;
  const mark = type % 4 < 2 ? Math.abs(dx) < 1.6 || (Math.abs(dy) < 1.6 && Math.abs(dx) < 5) : Math.hypot(dx, dy) < 3;
  return mark ? 2 : 3 + (type % 5);
}

// ---------------------------------------------------------------- the files

const PAGES = {
  boar: ["Posted in the weir house. Nobody has asked for it yet.", "The miller at Glasswater wants the boar gone from the sluice.\nIt comes out when the gates are shut.", "The boar is dead. Tell the miller.", "The miller paid well, and in coins that were dry."],
  moth: ["Posted.", "Something with wings puts out the lamps on the Long Terrace.\nThe lamplighter waits by the third post.", "The lamps burn again.", "Paid."],
  eel: ["Posted.", "A ferryman lost his oar, and then his boat, to an eel as long as the quay.\nHe says it hates bells. He says to bring one. He has said so to everybody who came through Saltwind this week, twice, and has drawn it on the wall of the ferry house for those who will not listen.", "The eel is dead.", "Paid."],
}; // prettier-ignore
const HUNTS: made.MadeUpHunt[] = [
  { quest: 128, title: 500, phases: [1, 2, 3, 4], pages: PAGES.boar },
  { quest: 129, title: 501, phases: [1, 2, 3, 4], pages: PAGES.moth },
  { quest: 130, title: 502, phases: [1, 2, 3, 4], pages: PAGES.eel },
];
const EXITS = {
  700: "Millrace Gate",
  701: "Lampers' Stair",
  702: "Ferry House",
  703: "Drowned Chapel",
  704: "Old Road",
};
const layout: made.MadeUpLayout = {
  places: AREAS.map((a) => ({ map: a.map, x: a.at[0], y: a.at[1] })),
  exits: [
    { x: 100, y: 10, lx: 100, ly: 4, text: 700, gate: 0xffff },
    { x: 178, y: 10, lx: 180, ly: 5, text: 701, gate: 0xffff },
    { x: 372, y: 105, lx: 368, ly: 118, text: 702, gate: 0xffff },
    { x: 262, y: 190, lx: 262, ly: 202, text: 703, gate: 90 },
    { x: 16, y: 184, lx: 24, ly: 198, text: 704, gate: 0xffff },
  ],
  links: [
    { a: 40, b: 41, ax: 122, ay: 69, bx: 134, by: 73 },
    { a: 41, b: 42, ax: 249, ay: 74, bx: 263, by: 70 },
    { a: 41, b: 43, ax: 200, ay: 121, bx: 199, by: 136 },
    { a: 40, b: 40, ax: 100, ay: 13, bx: 100, by: 8 },
    { a: 41, b: 41, ax: 178, ay: 14, bx: 179, by: 9 },
    { a: 42, b: 42, ax: 362, ay: 104, bx: 372, by: 105 },
    { a: 40, b: 44, ax: 65, ay: 121, bx: 66, by: 137 },
  ],
};
const at = (map: number, group: number, type: number, x: number, y: number, gate = 0): made.MadeUpMark => {
  const [ox, oy] = AREAS.find((a) => a.map === map)!.at;
  return {
    map,
    group,
    type,
    sx: x - ox,
    sy: y - oy,
    dx: x - ox,
    dy: y - oy,
    gate,
  };
};
const MARKS = [at(40, 1, 3, 40, 60), at(40, 2, 6, 70, 118), at(41, 1, 5, 209, 98), at(41, 2, 9, 178, 28), at(42, 1, 4, 306, 40), at(42, 6, 14, 366, 104), at(43, 1, 3, 226, 196), at(44, 1, 7, 98, 200)]; // prettier-ignore

function core(): Record<string, Buffer> {
  const hunts = made.hunts(HUNTS);
  return {
    font: made.font(),
    nav: made.slots(Object.fromEntries(AREAS.map((a) => [a.map, a.slot])), 64),
    quest: hunts.list,
    questtext: hunts.journal,
    questtitle: made.texts({
      500: "Rust Boar",
      501: "Lamp Moth",
      502: "Old Knot",
    }),
    symbols: made.symbols(PALETTE, sign),
    hints: made.directions([{ from: 0, gate: 0xffff, text: 0 }, { from: 200, gate: 0xffff, text: 1 }]), // prettier-ignore
    guide: made.guide(["Wait at the weir.", "Take the ferryman's bell to the Drowned Chapel."]),
    location: made.layouts([{ places: [], exits: [], links: [] }, layout]),
    battle: made.battle({ items: ITEMS, equipment: GEAR, magicks: MAGICKS, technicks: TECHNICKS, conditions: WHEN, licences: licences.map((l) => l.name), people: [...PEOPLE, "Tobin"], statuses: STATUSES, elements: ELEMENT_NAMES }), // prettier-ignore
    command: made.texts(Object.fromEntries(JOBS.map((name, i) => [10100 + i, name]))),
    exits: made.texts(EXITS),
    gates: made.gates([undefined, [100, 300]]),
    people: made.people(["Orla"]),
    areas: made.areas(Object.fromEntries(AREAS.map((a) => [a.map, a.name])), 64),
    ...Object.fromEntries(boards.map((b, i) => [`board${i + 1}`, made.board(24, 24, b)])),
  };
}
/** The layout of game-link/vbf/vbf.c. */
export function cacheFile(pieces: Record<string, Buffer>): Buffer {
  const heads: Buffer[] = [];
  const bodies: Buffer[] = [];
  for (const [key, data] of Object.entries(pieces)) {
    const blocks = Array.from({ length: Math.ceil(data.length / 65536) }, (_, i) => data.subarray(65536 * i, 65536 * (i + 1)));
    const packed = blocks.map((b) => [deflateSync(b), b].sort((a, c) => a.length - c.length)[0]!);
    const head = Buffer.alloc(1 + key.length + 8 + 2 * blocks.length);
    head.writeUInt8(key.length, 0);
    head.write(key, 1);
    head.writeUInt32LE(data.length, 1 + key.length);
    head.writeUInt32LE(blocks.length, 5 + key.length);
    packed.forEach((b, i) => head.writeUInt16LE(b.length & 0xffff, 9 + key.length + 2 * i));
    heads.push(head);
    bodies.push(...packed);
  }
  const body = Buffer.concat([...heads, ...bodies]);
  const top = Buffer.alloc(24);
  top.write("DDBLOCKS");
  top.writeUInt32LE(1, 8);
  top.writeUInt32LE(24 + body.length, 12);
  top.writeUInt32LE(heads.length, 20);
  return Buffer.concat([top, body]);
}
export const files = () => ({
  core: cacheFile(core()),
  map01: cacheFile({ map: made.region(AREAS.map(sheet), MARKS) }),
});

// ---------------------------------------------------------------- the messages

type Message = Record<string, unknown> & { t: string };
const RECORD = (map: number, seen: (x: number, y: number) => boolean) => {
  const a = AREAS.find((o) => o.map === map)!;
  const on: number[] = [];
  for (let y = 0; y < a.size[1] / 64; y++) for (let x = 0; x < 8; x++) if (seen(a.at[0] + 16 * x + 8, a.at[1] + 16 * y + 8)) on.push(8 * y + x);
  return bits(32, on);
};
const hello = { t: "hello", exporter: "0.1.0", build: "1.0.4.0" };
const ok = {
  attached: "ok",
  build: "ok",
  save: "ok",
  position: "ok",
  explored: "ok",
};
const steps = { t: "steps", ...ok, calls: 46, kb: 212, slowest: 3 };
const field = { t: "scene", at: "field" };
const art = {
  t: "art",
  state: "ready",
  ready: ["core", "map01"],
  missing: [] as string[],
};
const place = (x: number, y: number) => {
  const a = AREAS.filter((o) => x >= o.at[0] && y >= o.at[1]).at(-1)!;
  return {
    t: "here",
    map: a.map,
    slot: a.slot,
    x: X0 + x,
    z: Z0 + y,
    ox: X0 + a.at[0],
    oz: Z0 + a.at[1],
  };
};
const seen = {
  t: "seen",
  areas: [
    [60, RECORD(40, () => true)],
    [61, RECORD(41, (x, y) => x < 206 && y < 90)],
    [64, RECORD(44, (x, y) => x > 40 && y < 182)],
  ],
};
const fresh = {
  t: "fresh",
  map: 41,
  width: 512,
  height: 512,
  tiles: RECORD(41, (x, y) => x < 232 && y > 40 && y < 128),
};
const story = { t: "story", flags: bits(64, [90]), scenario: 210, exit: 0 };
const gambit = (slot: number, when: number, act: number, on = true) => ({
  slot,
  on,
  when: when < 0 ? 0xffff : 0x6000 + when,
  act: act < 0 ? 0xffff : act,
});
const party = {
  t: "party",
  members: [
    {
      id: 0,
      field: true,
      leader: true,
      level: 24,
      hp: 1284,
      maxHp: 1410,
      mp: 96,
      maxMp: 140,
      status: 1 << 9,
    },
    {
      id: 4,
      field: true,
      level: 25,
      hp: 318,
      maxHp: 1722,
      mp: 61,
      maxMp: 88,
      status: (1 << 6) | (1 << 7) | (1 << 10),
    },
    {
      id: 5,
      field: true,
      level: 23,
      hp: 742,
      maxHp: 1105,
      mp: 212,
      maxMp: 236,
      status: 0,
    },
    {
      id: 2,
      field: false,
      level: 23,
      hp: 1198,
      maxHp: 1198,
      mp: 150,
      maxMp: 150,
      status: 0,
    },
    {
      id: 3,
      field: false,
      level: 24,
      hp: 1302,
      maxHp: 1302,
      mp: 104,
      maxMp: 104,
      status: 0,
    },
    {
      id: 1,
      field: false,
      level: 22,
      hp: 1009,
      maxHp: 1009,
      mp: 198,
      maxMp: 198,
      status: 0,
    },
  ],
};
const foe = {
  handle: 77,
  hp: 2210,
  maxHp: 5400,
  level: 27,
  weak: 0b100,
  absorb: 0b10000,
  half: 0,
  immune: 0,
  by: [0, 4],
};
const target = { t: "target", foes: [] as object[] };
const sets = (...first: ReturnType<typeof gambit>[]) => [{ lines: first }, { lines: [gambit(0, 0, 0x96)] }, { lines: [] }];
const gambits = {
  t: "gambits",
  members: [
    { id: 0, active: 0, sets: sets(gambit(0, 4, 0x53), gambit(1, 5, 0x57), gambit(2, 1, 0x96), gambit(3, 7, 0x9e, false), gambit(4, 6, 7), gambit(5, 0, 0x96)) },
    { id: 4, active: 0, sets: sets(gambit(0, 3, 0x52), gambit(1, 6, 8), gambit(2, 1, 0x96)) },
    { id: 5, active: 1, sets: sets(gambit(0, 4, 1), gambit(1, 3, 0), gambit(2, 8, 0x58), gambit(3, 2, 2)) },
    { id: 2, active: 0, sets: sets(gambit(0, 1, 0x96), gambit(1, 2, 0x9f)) },
    { id: 3, active: 0, sets: sets(gambit(0, 1, 0x96)) },
    { id: 1, active: 0, sets: [{ lines: [] }, { lines: [] }, { lines: [] }] },
  ],
}; // prettier-ignore
const owned = (jobs: number[], many: number, seed: number) => bits(46, jobs.flatMap((j, i) => bought(j, many - 12 * i, seed + i))); // prettier-ignore
const build = {
  t: "build",
  members: [
    {
      id: 0,
      joined: true,
      jobs: [0, 9],
      lp: 32,
      licences: owned([0, 9], 34, 5),
      gear: [0x1000, 0x1007, 0x1009, 0x100c, 0x100f],
    },
    {
      id: 4,
      joined: true,
      jobs: [2],
      lp: 46,
      licences: owned([2], 41, 11),
      gear: [0x1005, null, 0x100a, 0x100d, 0x1011],
    },
    {
      id: 5,
      joined: true,
      jobs: [1],
      lp: 12,
      licences: owned([1], 37, 23),
      gear: [0x1002, null, 0x100b, 0x100e, 0x1010],
    },
    {
      id: 2,
      joined: true,
      jobs: [6],
      lp: 45,
      licences: owned([6], 29, 31),
      gear: [0x1003, 0x1004, 0x1009, 0x100c, null],
    },
    {
      id: 3,
      joined: true,
      jobs: [7],
      lp: 38,
      licences: owned([7], 26, 43),
      gear: [0x1006, null, 0x1009, 0x100c, 0x100f],
    },
    {
      id: 1,
      joined: true,
      jobs: [],
      lp: 90,
      licences: "00".repeat(46),
      gear: [0x1001, 0x1008, 0x100a, 0x100d, null],
    },
  ],
  items: Array.from({ length: 64 }, (_, i) => [14, 3, 0, 9, 1, 0, 4, 12, 0, 2, 6, 1, 0, 3][i] ?? 0),
  keys: bits(8, []),
};
/** The game's own record: always seven people, met or not, the last one for guests. */
const early2 = {
  ...build,
  members: [
    ...build.members.map((m) => ({ ...m, joined: m.id === 0 || m.id === 5 })),
    { id: 6, joined: false, jobs: [], lp: 7, licences: "00".repeat(46), gear: [null, null, null, null, null] },
  ],
};
const two = { ...party, members: party.members.filter((m) => m.id === 0 || m.id === 5) };
const stages = Buffer.alloc(45);
stages.set([6, 6, 19], 0);
const quests = {
  t: "quests",
  listed: bits(32, [128, 129, 130]),
  first: 128,
  stages: stages.toString("hex"),
};
const nodesLine = { t: "licences", nodes };
const all: Message[] = [hello, steps, field, art, place(196, 74), seen, fresh, story, party, target, gambits, build, nodesLine, quests];
const but = (...changes: Message[]) => all.map((m) => changes.find((c) => c.t === m.t) ?? m);
const without = (...topics: string[]) => all.filter((m) => !topics.includes(m.t));
const tap = (name: string) => ({ tap: name });
const waiting = {
  attached: "ok",
  build: "ok",
  save: "waiting",
  position: "waiting",
  explored: "waiting",
};
const early = (at: string, more: object = {}) => [
  hello,
  { t: "steps", ...waiting, ...more },
  { t: "scene", at },
  { t: "art", state: "copying", ready: [], missing: [] },
];

const situations: Record<string, object[]> = {
  map: [...but(place(186, 69)), { wait: 700 }, place(196, 74)],
  "map-fight": [...but(place(200, 70), { ...target, foes: [foe] }), { wait: 700 }, place(196, 74)],
  "map-two-targets": [...but({ ...target, foes: [foe, { ...foe, handle: 78, hp: 900, maxHp: 900, weak: 0, absorb: 0, by: [5] }] })],
  "map-new-ground": but(place(178, 76), { ...seen, areas: [] }, { ...fresh, tiles: "00".repeat(32) }),
  "map-no-position": but({ t: "here", map: 41, slot: 61 }, { ...steps, position: "failed", note: "the game's own map gives no place" }),
  "map-none": but({ t: "here", map: 12 }),
  "map-no-files": but({ ...art, state: "failed", ready: [] }),
  "map-weir": [...but(place(60, 60)), { wait: 700 }, place(66, 57)],
  party: [...all, tap("Party")],
  "party-guest": [...but({ ...party, members: [...party.members.slice(0, 3), { id: 6, field: true, hp: 900, maxHp: 1500, status: 0 }] }, { ...early2 }), tap("Party"), tap("Guest")],
  "gambits-two-people": [...but(two, early2), tap("Gambits")],
  "licences-two-people": [...but(two, early2), tap("Licences")],
  "party-one": [...but({ ...party, members: [{ id: 0, field: true, leader: true, level: 1, hp: 0, maxHp: 82, mp: 0, maxMp: 12, status: 1 }] }), tap("Party")],
  "party-no-files": [...but({ ...art, state: "failed", ready: [] }), tap("Party")],
  gambits: [...all, tap("Gambits")],
  "gambits-none": [...all, tap("Gambits"), tap("Ashe")],
  "gambits-not-yet": [...without("gambits", "build"), tap("Gambits")],
  "gambits-no-files": [...but({ ...art, state: "failed", ready: [] }), tap("Gambits")],
  licences: [...all, tap("Licences")],
  "licences-second-board": [...all, tap("Licences"), tap("Second board")],
  "licences-buy": [...all, tap("Licences"), tap("Basch"), tap("What you can buy")],
  "licences-whole": [...all, tap("Licences"), tap("The whole board")],
  "licences-no-board": [...all, tap("Licences"), tap("Ashe")],
  "licences-no-files": [...but({ ...art, state: "failed", ready: [] }), tap("Licences")],
  hunts: [...all, tap("Hunts")],
  "hunts-long": [...but({ ...quests, listed: bits(32, [130]), stages: `000006${"00".repeat(42)}` }), tap("Hunts")],
  "hunts-none": [...but({ ...quests, listed: bits(32, []) }), tap("Hunts")],
  setup: [...all, tap("Setup")],
  "setup-missing": [...but({ ...art, missing: ["people", "board7"] }, { ...steps, explored: "failed", note: "the record of explored ground has another size" }), tap("Setup")],
  title: early("title"),
  starting: early("starting", { attached: "waiting", build: "waiting" }),
  loading: [hello, { t: "steps", ...waiting, save: "ok" }, field, { ...art, state: "copying", ready: [] }],
  unsupported: early("unsupported", { build: "failed", note: "FFXII_TZA.exe is another build" }),
  stopped: early("stopped", { attached: "ok", save: "failed", note: "three looks at the save failed in a row" }),
}; // prettier-ignore

if (import.meta.main) {
  const mod = join(import.meta.dir, "../..");
  const cache = join(mod, "game-files/x64/FF12DS/cache");
  mkdirSync(cache, { recursive: true });
  for (const [name, data] of Object.entries(files())) writeFileSync(join(cache, `${name}.bin`), data);
  for (const old of readdirSync(join(mod, "fixtures")).filter((f) => f.endsWith(".jsonl"))) rmSync(join(mod, "fixtures", old));
  for (const [name, lines] of Object.entries(situations)) {
    let seq = 0;
    const said = lines.map((l) => ("t" in l ? { ...l, v: 1, session: "velmora", seq: ++seq } : l));
    writeFileSync(join(mod, "fixtures", `${name}.jsonl`), said.map((l) => `${JSON.stringify(l)}\n`).join(""));
  }
  console.log(`${Object.keys(situations).length} situations`);
}
