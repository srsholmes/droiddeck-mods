/**
 * Writes made-up game files into game-files/, so the check can draw the Map, Magic and Fight screens without the game:
 *   bun scripts/stand-in.ts
 * Everything here is invented for this purpose: names, numbers, rooms and pictures. The fixtures ask for these files with the hash "standin".
 */
import { lstatSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { writeBundle, type Content, type Drawing } from "./bundle-writer.ts";

const HASH = "standin";
const folder = join(import.meta.dir, "../game-files/FINAL FANTASY VI_Data/StreamingAssets/aa/StandaloneWindows64");
if (lstatSync(folder, { throwIfNoEntry: false })?.isSymbolicLink()) {
  console.error(`${folder} is a link, perhaps to your own game: nothing is written there. Make it a folder and link the files inside it instead.`);
  process.exit(1);
}
mkdirSync(folder, { recursive: true });
const save = (key: string, files: Content, upright?: (path: string) => boolean) =>
  writeFileSync(join(folder, `${key}_assets_all_${HASH}.bundle`), writeBundle(files, upright));

// ---- words and numbers

const NAMES: Record<string, string> = {
  AREA_WORKS: "Boiler Works",
  AREA_MINE: "Lantern Mine",
  AREA_TOWN: "Millbrook",
  AREA_WORLD: "Wide World",
  SHOP: "Tool Shop",
  HEN: "Marsh Hen",
  GHOST: "Road Ghost",
  GRUMBLER: "Old Grumbler",
};
/** Content id, name, and for spells: element, power, MP, and what kind (2 magic, 602 blitz, 1 other). */
const CONTENT: [id: number, name: string, spell?: [element: number, power: number, mp: number, kind: number]][] = [
  [2, "Salve"],
  [8, "Bedroll"],
  [32, "Smog Pot"],
  [40, "Brass Ring"],
  [41, "Lucky Glove"],
  [62, "Quill"],
  [63, "Bramble"],
  [66, "Emberwing"],
  [67, "Rimehart"],
  [361, "Mend", [0, 10, 5, 1]],
  [362, "Mend All", [0, 28, 25, 1]],
  [366, "Unpoison", [0, 0, 3, 1]],
  [368, "Rouse", [0, 0, 30, 1]],
  [370, "Cinder", [1, 21, 4, 2]],
  [371, "Rime", [2, 25, 5, 2]],
  [372, "Jolt", [3, 20, 6, 2]],
  [373, "Murk", [6, 25, 3, 2]],
  [375, "Cinder Storm", [1, 60, 20, 2]],
  [376, "Rime Storm", [2, 62, 21, 2]],
  [377, "Jolt Storm", [3, 61, 22, 2]],
  [394, "Shade", [0, 0, 5, 1]],
  [396, "Drowse", [0, 0, 5, 1]],
  [399, "Hush", [0, 0, 2, 1]],
  [411, "Slowfall", [0, 0, 5, 1]],
  [462, "Quick Knuckle", [0, 80, 0, 602]],
  [463, "Lamp Fist", [7, 120, 0, 602]],
];
/** Esper, spell, percent for each magic point. */
const TEACHES = [
  [62, 372, 10],
  [62, 373, 3],
  [62, 377, 2],
  [63, 361, 5],
  [63, 362, 1],
  [63, 368, 5],
  [63, 366, 10],
  [66, 370, 10],
  [66, 375, 2],
  [67, 371, 10],
  [67, 376, 5],
  [67, 396, 3],
  [67, 411, 4],
];
const csv = (head: string, rows: (string | number)[][]) => [head, ...rows.map((r) => r.join(","))].join("\r\n");

const spells = CONTENT.filter((c) => c[2]);
const tables: Record<string, string> = {
  area: csv("id,area_name", [
    [43, "AREA_WORKS"],
    [9, "AREA_MINE"],
    [33, "AREA_TOWN"],
    [1, "AREA_WORLD"],
  ]),
  content: csv(
    "id,mes_id_name,type_id,type_value",
    CONTENT.map(([id, , spell]) => [id, `C${id}`, spell ? 4 : 1, id]),
  ),
  ability: csv(
    "id,attribute_id,standard_value,use_value,type_id",
    spells.map(([id, , s]) => [id, ...s!]),
  ),
  monster_asset: csv("id,group_name,asset_name", [
    [1, "mn_ff6_hen", "c00"],
    [2, "mn_ff6_ghost", "c00"],
    [3, "mn_ff6_grumbler", "c00"],
  ]),
  battle_background_asset: csv("id,asset_name", [
    [1, "bg_ff6_town"],
    [2, "bg_ff6_field"],
  ]),
  attribute_group: csv("id,group_id,attribute_id,type_id", [
    [1, 1, 2, 1],
    [2, 1, 5, 4],
    [3, 2, 6, 1],
    [4, 2, 1, 1],
    [5, 2, 3, 3],
    [6, 3, 6, 1],
  ]),
  map: csv("id,map_name,asset_name,area_id,map_title", [
    [396, "Works_1", "map_works_1", 43, "None"],
    [397, "Works_2", "map_works_2", 43, "None"],
    [317, "Mine_1", "map_mine", 9, "None"],
    [264, "Town_1", "map_town", 33, "SHOP"],
    [1, "World_1", "map_10099", 1, "None"],
  ]),
  monster: csv("id,mes_id_name,boss,lv,hp,resistance_attribute,steal_content_id1,steal_content_id2,monster_asset_id", [
    [62, "HEN", 0, 18, 545, 1, 2, 8, 1],
    [64, "GHOST", 0, 14, 1300, 2, 2, 2, 2],
    [264, "GRUMBLER", 1, 22, 3270, 3, 40, 41, 3],
  ]),
  monster_party: csv("id,battle_background_asset_id", [
    [439, 1],
    [12, 2],
  ]),
  learning: csv(
    "id,type_id,value1,value2,content_id",
    TEACHES.map(([esper, spell, rate], i) => [i + 1, 2, esper!, rate!, spell!]),
  ),
};
save("master", Object.fromEntries(Object.entries(tables).map(([name, text]) => [`made-up/${name}.csv`, text])));
save("message", {
  "made-up/system_en.txt": [...Object.entries(NAMES), ...CONTENT.map(([id, name]) => [`C${id}`, name])].map(([key, word]) => `${key}\t${word}`).join("\n"),
});

// ---- drawing

type Colour = readonly [number, number, number];
const hex = (s: string): Colour => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)) as unknown as Colour;
/** 0 to 1, always the same for the same place. */
const chance = (x: number, y: number, salt = 0) => {
  let n = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32;
};

class Paper implements Drawing {
  readonly rgba: Uint8Array;
  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.rgba = new Uint8Array(width * height * 4);
  }
  dot(x: number, y: number, c: Colour, light = 1) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    this.rgba.set([...c.map((v) => Math.max(0, Math.min(255, Math.round(v * light)))), 255], (Math.floor(y) * this.width + Math.floor(x)) * 4);
  }
  /** Calls `paint` for each pixel of a box; it gives a colour and how light it is, or nothing. */
  box(x: number, y: number, w: number, h: number, paint: (px: number, py: number) => [Colour, number?] | undefined) {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const c = paint(i, j);
        if (c) this.dot(x + i, y + j, ...c);
      }
  }
  oval(cx: number, cy: number, rx: number, ry: number, c: Colour) {
    this.box(Math.floor(cx - rx), Math.floor(cy - ry), Math.ceil(rx * 2) + 1, Math.ceil(ry * 2) + 1, (i, j) => {
      const dx = (Math.floor(cx - rx) + i - cx) / rx;
      const dy = (Math.floor(cy - ry) + j - cy) / ry;
      const d = dx * dx + dy * dy;
      return d <= 1 ? [c, d > 0.78 ? 0.45 : 1.12 - 0.35 * (dx + dy)] : undefined;
    });
  }
}

const stone = hex("6d6a86");
const brick = hex("7d5648");
const earth = hex("8a6846");
const rock = hex("5a4a48");
const grass = hex("4f9448");
const speck =
  (c: Colour, salt: number, rough = 0.18) =>
  (x: number, y: number): [Colour, number] => [c, 1 - rough / 2 + rough * chance(x, y, salt)];
const slab =
  (c: Colour, salt: number) =>
  (x: number, y: number): [Colour, number] => [c, (x === 0 || y === 0 ? 1.15 : x === 15 || y === 15 ? 0.72 : 1) * (0.94 + 0.1 * chance(x, y, salt))];
const bricks =
  (c: Colour) =>
  (x: number, y: number): [Colour, number] => [c, (y % 5 === 4 || (x + (Math.floor(y / 5) % 2) * 4) % 8 === 7 ? 0.55 : 1) * (0.92 + 0.14 * chance(x, y, 9))];
/** Every tile, 16 by 16 pixels. */
const TILES: Record<string, (x: number, y: number) => [Colour, number?] | undefined> = {
  slab: slab(stone, 1),
  slabWorn: (x, y) => (Math.abs(x - y + 3 * chance(x, 0, 2)) < 1.2 && x > 3 && x < 12 ? [stone, 0.6] : slab(stone, 2)(x, y)),
  grate: (x, y) => [stone, x % 4 === 1 || y % 8 === 0 ? 1.1 : 0.35],
  brick: bricks(brick),
  pipe: (x, y) => (y > 5 && y < 11 ? [hex("8fa3a8"), y === 6 ? 1.3 : y === 10 ? 0.6 : 1] : bricks(brick)(x, y)),
  dark: speck(hex("1b1626"), 3),
  earth: speck(earth, 4),
  pebbles: (x, y) => (chance(x >> 1, y >> 1, 5) > 0.86 ? [earth, 1.25] : speck(earth, 6)(x, y)),
  rock: (x, y) => [rock, 0.75 + 0.5 * chance(x >> 2, y >> 1, 7) - (y > 12 ? 0.3 : 0)],
  rail: (x, y) => (y === 4 || y === 11 ? [hex("a9b0ba")] : x % 5 < 2 && y > 2 && y < 14 ? [hex("5b3a20")] : speck(earth, 4)(x, y)),
  boards: (x, y) => [hex("9a6b3c"), (y % 4 === 3 ? 0.6 : 1) * (0.92 + 0.14 * chance(x >> 2, y, 8))],
  grass: speck(grass, 10, 0.25),
  forest: (x, y) => (Math.hypot((x % 8) - 3.5, (y % 8) - 3.5) < 4 ? [hex("2c6636"), 1.3 - (y % 8) * 0.09] : [hex("1e4a28")]),
  hills: (x, y) => (y > Math.abs(x - 8) * 1.4 + 1 ? [hex("8d7a5e"), x < 8 ? 1.2 : 0.7] : speck(grass, 10, 0.25)(x, y)),
  sand: speck(hex("cdb67c"), 11),
  town: (x, y) =>
    x < 2 || x > 13 || y < 3 ? speck(grass, 10)(x, y) : y < 9 ? [hex("b4483a"), y === 8 ? 0.6 : 1] : x > 6 && x < 10 ? [hex("3a2418")] : [hex("e2d3ac")],
  crate: (x, y) => (x < 1 || x > 14 || y < 1 ? undefined : [hex("a87440"), x === 1 || x === 14 || y === 1 || y === 15 || Math.abs(x - y) < 1 ? 0.6 : 1]),
  lamp: (x, y) =>
    Math.hypot(x - 7.5, y - 7) < 4 ? [hex("ffd98a"), 1.1 - Math.hypot(x - 7.5, y - 7) * 0.06] : x > 6 && x < 9 && y > 9 ? [hex("4b4350")] : undefined,
};
const names = Object.keys(TILES);
const COLUMNS = 8;
const sheet = new Paper(COLUMNS * 16, Math.ceil(names.length / COLUMNS) * 16);
names.forEach((name, i) => sheet.box((i % COLUMNS) * 16, Math.floor(i / COLUMNS) * 16, 16, 16, TILES[name]!));
const id = (name: string) => names.indexOf(name) + 1;

// ---- rooms

type Box = readonly [x: number, y: number, w: number, h: number];
type Thing = { type: number; at: Box; props?: Record<string, unknown> };
const properties = (o: Record<string, unknown>) => Object.entries(o).map(([name, value]) => ({ name, value }));
const chest = (flag: number, x: number, y: number): Thing => ({ type: 7, at: [x, y, 1, 1], props: { flag_id: flag, link_object_id: 1 } });
const exit = (map: number, x: number, y: number): Thing => ({ type: 3, at: [x, y, 1, 1], props: { map_id: map } });
const frame = (...at: Box): Thing => ({ type: 27, at });

function saveRoom(bundle: string, room: string, width: number, height: number, ground: number[], on: number[], things: Thing[]) {
  const layer = (data: number[]) => ({ type: "tilelayer", data });
  save(
    bundle,
    {
      [`made-up/${room}/tilemap.json`]: JSON.stringify({
        width,
        height,
        properties: properties({ backdrop: "#ff0b0918" }),
        tilesets: [{ firstgid: 1, image: "made_up_tiles.png", columns: COLUMNS }],
        layers: [layer(ground), layer(on)],
      }),
      [`made-up/${room}/entity_default.json`]: JSON.stringify({
        layers: [
          {
            type: "objectgroup",
            objects: things.map(({ type, at: [x, y, w, h], props }) => ({
              x: x * 16,
              y: (type === 27 ? y : y + 1) * 16,
              width: w * 16,
              height: h * 16,
              ...(type !== 27 && { gid: 1 }),
              properties: properties({ object_type: type, ...props }),
            })),
          },
        ],
      }),
      "made-up/made_up_tiles.png": sheet,
    },
    () => true,
  );
}

/** Floors cut out of the dark, with a wall two tiles high above each. */
function indoors(width: number, height: number, floors: Box[], look: { floor: string[]; wall: string[] }, extras: [name: string, x: number, y: number][]) {
  const open = new Set<number>();
  for (const [x, y, w, h] of floors) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) open.add(j * width + i);
  const pick = (list: string[], x: number, y: number) => id(chance(x, y, 20) < 0.82 ? list[0]! : list[1 + Math.floor(chance(x, y, 21) * (list.length - 1))]!);
  const ground = Array.from({ length: width * height }, (_, n) => {
    const [x, y] = [n % width, Math.floor(n / width)];
    if (open.has(n)) return pick(look.floor, x, y);
    return open.has(n + width) || open.has(n + 2 * width) ? pick(look.wall, x, y) : id("dark");
  });
  const on = new Array<number>(width * height).fill(0);
  for (const [name, x, y] of extras) on[y * width + x] = id(name);
  return [ground, on] as const;
}
const WORKS = { floor: ["slab", "slabWorn", "grate"], wall: ["brick", "pipe"] };
const MINE = { floor: ["earth", "pebbles"], wall: ["rock", "rock"] };

/* The works: chests with the treasure bits src/data/missables.json knows for area 43. The fixtures have 121 and 124 open. */
saveRoom(
  "map_works_1",
  "Works_1",
  34,
  64,
  ...indoors(
    34,
    64,
    [
      [5, 44, 20, 11],
      [14, 34, 3, 10],
      [4, 25, 26, 9],
    ],
    WORKS,
    [
      ["crate", 6, 44],
      ["crate", 7, 44],
      ["crate", 23, 53],
      ["lamp", 9, 42],
      ["lamp", 20, 42],
      ["lamp", 8, 23],
      ["lamp", 24, 23],
      ["crate", 5, 32],
    ],
  ),
  [
    chest(121, 10, 46),
    chest(122, 19, 46),
    chest(123, 21, 51),
    chest(124, 8, 51),
    chest(125, 26, 28),
    chest(126, 6, 27),
    exit(397, 14, 54),
    exit(397, 15, 54),
    exit(397, 16, 54),
    exit(397, 29, 29),
  ],
);
saveRoom(
  "map_works_2",
  "Works_2",
  30,
  24,
  ...indoors(30, 24, [[3, 5, 24, 14]], WORKS, [["lamp", 14, 3]]),
  [127, 128, 129, 130, 177, 272].map((flag, i) => chest(flag, 5 + 4 * i, 8)),
);
saveRoom(
  "map_mine",
  "Mine_1",
  48,
  40,
  ...indoors(
    48,
    40,
    [
      [3, 14, 20, 14],
      [23, 20, 6, 3],
      [30, 14, 14, 16],
    ],
    MINE,
    [...Array.from({ length: 20 }, (_, i) => ["rail", 3 + i, 25] as [string, number, number]), ["lamp", 7, 12], ["lamp", 17, 12]],
  ),
  [frame(1, 10, 28, 20), frame(29, 10, 17, 22), exit(1, 3, 20), exit(1, 3, 21)],
);
saveRoom("map_town", "Town_1", 24, 20, ...indoors(24, 20, [[4, 6, 16, 10]], { floor: ["boards", "boards"], wall: ["brick", "brick"] }, [["crate", 5, 6]]), [
  exit(1, 12, 15),
]);

/* The world: land where a few slow waves are high, sea (nothing) elsewhere. */
{
  const [w, h] = [160, 96];
  const height = (x: number, y: number) =>
    Math.sin(x / 13 + 1.5) +
    Math.cos(y / 9 - 0.6) +
    0.6 * Math.sin((x + 2 * y) / 11) +
    0.35 * chance(x >> 1, y >> 1, 30) +
    2.4 * Math.exp(-((x - 85) ** 2 + (y - 37) ** 2) / 160);
  const ground = Array.from({ length: w * h }, (_, n) => {
    const [x, y] = [n % w, Math.floor(n / w)];
    const at = Math.min(height(x, y), (91 + 1.5 * Math.sin(y / 2) - x) / 2); // a coast near the party, so the sea is in the picture
    if (x === 88 && y === 35) return id("town");
    if (at < 0.9) return 0;
    if (at < 1.15) return id("sand");
    const wild = Math.sin(x / 4) + Math.cos(y / 3 + x / 7);
    return id(Math.hypot(x - 85, y - 37) < 3 ? "grass" : wild > 1.1 ? "hills" : wild < -0.7 ? "forest" : "grass");
  });
  saveRoom("map_10099", "World_1", w, h, ground, new Array<number>(w * h).fill(0), [exit(264, 88, 35)]);
}

// ---- people, enemies and places to fight

const skin = hex("f0c39a");
const ink = hex("2a1a22");
for (const [who, hair, coat] of [
  [1, "7cc48a", "b03a4a"],
  [2, "b9b4c8", "3c5a9c"],
  [5, "e8c860", "3a4f86"],
  [6, "d8a850", "8a5a34"],
  [7, "f0e2a8", "e6e2ea"],
] as const) {
  const p = new Paper(40, 40);
  p.box(0, 0, 40, 40, (_, y) => [hex("3a4478"), 1.2 - y * 0.02]);
  p.oval(20, 42, 17, 13, hex(coat));
  p.oval(20, 18, 13, 14, hex(hair));
  p.oval(20, 22, 9, 10, skin);
  p.box(10, 9, 20, 6, (x, y) => (y < 4 + chance(x >> 1, 0, who) * 4 ? [hex(hair)] : undefined));
  for (const x of [16, 23]) p.box(x, 21, 2, 3, () => [ink]);
  p.box(18, 28, 5, 1, () => [hex("a8604e")]);
  save(`fa_ff6_p${String(who).padStart(3, "0")}`, { "made-up/Default_00.png": p });
}

const eyes = (p: Paper, x: number, y: number, gap: number) => {
  for (const at of [x - gap, x + gap]) {
    p.oval(at, y, 3.4, 3.4, hex("ffffff"));
    p.box(Math.round(at) - 1, y - 1, 2, 3, () => [ink]);
  }
};
const hen = new Paper(64, 64);
hen.oval(32, 38, 20, 16, hex("7fa86a"));
hen.oval(44, 20, 10, 10, hex("92bd78"));
hen.oval(24, 36, 11, 7, hex("5d8650"));
for (const x of [26, 36]) hen.box(x, 53, 2, 9, () => [hex("d89a3c")]);
hen.box(53, 19, 7, 4, (x, y) => (x < 7 - y ? [hex("e8b04a")] : undefined));
hen.box(40, 7, 8, 5, (x) => (x % 3 ? [hex("c8443c")] : undefined));
eyes(hen, 46, 18, 3);
const ghost = new Paper(56, 72);
ghost.oval(28, 28, 20, 24, hex("a9b6e8"));
ghost.box(8, 28, 41, 36, (x, y) => (y < 26 + 6 * Math.sin(x / 2.6) ? [hex("a9b6e8"), 1 - y * 0.012] : undefined));
eyes(ghost, 28, 26, 8);
ghost.oval(28, 40, 4, 6, ink);
const grumbler = new Paper(96, 88);
grumbler.oval(48, 56, 38, 30, hex("9a5aa0"));
grumbler.oval(48, 34, 24, 20, hex("b070b4"));
for (const x of [10, 30, 66, 86]) grumbler.oval(x, 76, 10, 9, hex("864a8c"));
grumbler.box(26, 8, 44, 12, (x, y) => (y > 8 || (x > 10 && x < 34) ? [hex("4a3524"), y === 8 ? 1.5 : 1] : undefined));
eyes(grumbler, 48, 34, 9);
grumbler.box(36, 46, 25, 3, (x, y) => (Math.abs(x - 12) / 6 + y > 1.4 ? [ink] : undefined));
for (const [key, p] of [
  ["hen", hen],
  ["ghost", ghost],
  ["grumbler", grumbler],
] as const)
  save(`mn_ff6_${key}`, { [`made-up/MN_FF6_${key.toUpperCase()}_C00.png`]: p });

const hand = new Paper(16, 16);
hand.box(1, 4, 14, 9, (x, y) => (x < 6 || (y > 1 && y < 5) ? [hex("f4f0ff"), y > 6 ? 0.7 : 1] : undefined));
save("common", { "made-up/UI_Common_Cursor01.png": hand });

for (const [key, sky, far, near] of [
  ["town", "4a3a6c", "5c4458", "6a4c3a"],
  ["field", "6a9cd8", "5f8f86", "4c8040"],
] as const) {
  const p = new Paper(480, 270);
  p.box(0, 0, 480, 270, (x, y) => {
    const hills = 120 + 18 * Math.sin(x / 47) + 9 * Math.sin(x / 17);
    if (y > 165) return [hex(near), 1.15 - (y - 165) * 0.004 - 0.12 * chance(x >> 2, y >> 1, 40)];
    if (key === "town" && y > hills - 30 * (chance(x >> 5, 0, 41) > 0.4 ? 1 : 0)) return [hex(far), chance((x % 32) >> 3, y >> 3, x >> 5) > 0.86 ? 2.2 : 0.85];
    return y > hills ? [hex(far), 1.1 - (y - hills) * 0.006] : [hex(sky), 0.6 + y * 0.004];
  });
  save(`bg_ff6_${key}`, { [`made-up/BG_FF6_${key.toUpperCase()}.png`]: p });
}
