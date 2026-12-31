/**
 * Writes the fixtures and, for a picture under them, an invented act in the form the helper sends it: bun scripts/made-up.ts
 * The picture goes to game-files/, which git ignores. With SMDS/art.bin from your own game beside it (the helper writes one),
 * the preview has the game's letters too; without, the page draws its own.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { bundled, gameConfig, gif, sceneFile, stageConfig } from "../game-src/test/pack.ts";
import { Seen } from "../src/logic/seen.ts";

const dir = join(import.meta.dir, "..");
const [ACT, ART] = [41, 40];
const [W, H] = [384, 64]; // tiles of 16 pixels

/* ------------------------------------------------------------------ the act: heaps of paper with holes and shelves */
const height = (column: number) => Math.round(38 + 7 * Math.sin(column / 17) + 4 * Math.sin(column / 7.3) - 6 * Math.sin(column / 61));
const hole = (column: number) => column % 97 > 84;
const [TOP, BODY, DEEP, SHELF, PILLAR] = [1, 2, 3, 4, 5];
const low = new Uint16Array(W * H).fill(0xffff);
const high = low.slice();
for (let x = 0; x < W; x++) {
  if (!hole(x)) for (let y = height(x); y < H; y++) low[y * W + x] = (y === height(x) ? TOP : y < height(x) + 5 ? BODY : DEEP) | (x & 1 ? 0x400 : 0);
  if (x % 41 < 11) low[(20 + (x - (x % 41)) / 41 - 3 * ((x / 82) & 1)) * W + x] = SHELF;
  if (x % 53 === 30) for (let y = height(x) - 6; y < height(x); y++) high[y * W + x] = PILLAR;
}
const COLOURS = [
  [0, 0, 0],
  [240, 232, 206],
  [214, 200, 160],
  [168, 146, 104],
  [96, 150, 210],
  [96, 66, 52],
  [66, 44, 40],
  [220, 90, 70],
] as const;
const DRAW: Record<number, (x: number, y: number) => number> = {
  [TOP]: (x, y) => (y < 3 ? 1 : y < 5 ? 4 : (x + y) % 8 < 1 ? 3 : 2),
  [BODY]: (x, y) => (y % 8 === 7 ? 3 : (x * 3 + y) % 13 === 0 ? 1 : 2),
  [DEEP]: (x, y) => (y % 8 === 7 || (x === 5 && y < 8) ? 6 : 5),
  [SHELF]: (x, y) => (y > 9 ? 0 : y < 3 ? 1 : y < 6 ? 7 : x % 4 < 2 ? 5 : 6),
  [PILLAR]: (x, y) => (x < 3 || x > 12 ? 0 : x < 5 ? 1 : y % 8 < 2 ? 4 : 2),
};
const tiles = Uint8Array.from({ length: 16 * 16 * 1024 }, (_, i) => DRAW[i >> 8]?.(i & 15, (i >> 4) & 15) ?? 0);
const act = bundled(ACT, {
  "game.bin": gameConfig([], []),
  "stage.bin": stageConfig([]),
  "scene.bin": sceneFile(
    [low, high].map((t, i) => ({ name: i ? "FG High" : "FG Low", w: W, h: H, tiles: t })),
    [],
  ),
  "tiles.gif": gif(16, 16 * 1024, COLOURS, tiles),
});
mkdirSync(join(dir, "game-files/SMDS"), { recursive: true });
await Bun.write(join(dir, "game-files/SMDS/act.bin"), act);

/* ------------------------------------------------------------------ the fixtures */
type Line = Record<string, unknown>;
/** On the ground at this column. */
const on = (column: number, up = 0) => ({ x: column * 16, y: height(column) * 16 - 20 - up });
const hello = { t: "hello", exporter: "0.1.0", game: "1.06.0503", art: ART };
const good = { attached: "ok", build: "ok", files: "ok", scene: "ok", save: "ok" };
const steps = { t: "steps", ...good, calls: 212, kb: 9, slowest: 1.4 };
const status = (stage: string) => ({ t: "status", stage });
const rings = [
  { id: 1, ...on(118, 60) },
  { id: 2, ...on(236, 210) },
  { id: 3, ...on(352, 40) },
];
const paper = {
  t: "act",
  active: true,
  visit: 3,
  key: "PMZ-1",
  zone: "Paper Mill",
  act: "1",
  encore: false,
  width: W * 16,
  height: H * 16,
  rings,
  posts: [82, 150, 215, 305].map((c, i) => ({ id: i + 1, ...on(c, 4) })),
  goals: [on(372, 4)],
  file: ACT,
};
const marks = { t: "marks", visit: 3, used: [1], passed: [[82 * 16, on(82, 4).y]] };
const player = { t: "player", who: 1, rings: 37, lives: 5, ringsToLife: 63, pointsToLife: 38200 };
const save = { t: "save", emeralds: [0, 1, 3], continues: 2 };
const at = (column: number, up = 0) => ({ t: "at", visit: 3, ...on(column, up), vx: 0, vy: 0 });
const playing = [hello, steps, status("act")];
const idle = { t: "act", active: false };
const all = [0, 1, 2, 3, 4, 5, 6];

const fixtures: Record<string, Line[]> = {
  act: [...playing, paper, marks, player, save, at(152)],
  // the nearest ring is in view, the player at the very start
  "ring-in-view": [...playing, { ...paper, visit: 4 }, { ...marks, visit: 4, used: [], passed: [] }, player, save, { ...at(108), visit: 4 }],
  encore: [
    ...playing,
    { ...paper, key: "PMZ-1-encore", encore: true },
    { ...marks, used: [1, 2, 3] },
    { t: "player", who: 8, rings: 112 },
    { ...save, emeralds: all, continues: 0 },
    at(300, 90),
  ],
  "time-attack": [
    ...playing,
    paper,
    { t: "marks", visit: 3, closed: true, passed: [] },
    { ...player, who: 4, rings: 8, lives: 1 },
    { ...save, emeralds: [] },
    at(40),
  ],
  // everything that can be unknown is
  "little-known": [
    hello,
    { ...steps, save: "failed", note: "no save like it in memory" },
    status("act"),
    { ...paper, posts: [], goals: [], act: undefined },
    { t: "marks", visit: 3, passed: [] },
    { t: "player", who: 2, rings: 0 },
    at(112),
  ],
  "no-player": [hello, { ...steps, scene: "failed", note: "the player is not where he should be" }, status("act"), paper, save],
  "no-rings-in-act": [...playing, { ...paper, rings: [] }, { t: "marks", visit: 3, used: [], passed: [] }, player, save, at(12)],
  "no-picture": [
    { ...hello, art: undefined },
    { ...steps, files: "failed", note: "Data.rsdk could not be read" },
    status("act"),
    { t: "act", active: true, visit: 3, key: "PMZ-1", zone: "Paper Mill", act: "1", encore: false },
    player,
    save,
    at(152),
  ],
  // wider than any act of the game: a long name with five rings, the most there are
  "long-name": [
    ...playing,
    { ...paper, key: "OMZ-2", zone: "Cardboard Canyon", act: "2", rings: [60, 118, 200, 260, 352].map((c, i) => ({ id: i + 1, ...on(c, 60) })) },
    { ...marks, used: [1, 4] },
    { ...player, who: 16, rings: 999, lives: 99, ringsToLife: 200, pointsToLife: 50000 },
    { ...save, emeralds: all, continues: 12 },
    at(230),
  ],
  "whole-act": [...playing, paper, marks, player, save, at(152), { tap: "Whole act" }],
  // no room for the head above him
  "whole-act-high": [...playing, paper, marks, player, save, { ...at(152), y: 90 }, { tap: "Whole act" }],
  // the act's lower right end, where the buttons are, with a ring in the corner
  "act-end": [
    ...playing,
    { ...paper, visit: 5, rings: [{ id: 1, x: W * 16 - 60, y: H * 16 - 40 }] },
    { ...marks, visit: 5, used: [], passed: [] },
    player,
    save,
    { t: "at", visit: 5, x: W * 16 - 300, y: H * 16 - 60, vx: 0, vy: 0 },
  ],
  special: [...playing.slice(0, 2), status("special"), idle, player, save],
  bonus: [...playing.slice(0, 2), status("bonus"), idle, { ...player, who: 2 }, { ...save, emeralds: all, continues: 1 }],
  menu: [...playing.slice(0, 2), status("menu"), idle],
  unsupported: [
    { t: "hello", exporter: "0.1.0" },
    { t: "steps", ...good, build: "failed", files: "waiting", scene: "waiting", save: "waiting" },
    status("unsupported"),
  ],
  stopped: [hello, { ...steps, scene: "failed", note: "three readings in a row failed" }, status("stopped")],
  setup: [...playing, paper, marks, player, save, at(152), { tap: "Setup" }],
};
for (const [name, messages] of Object.entries(fixtures)) {
  let seq = 0;
  const lines = messages.map((m) => {
    if (!("t" in m)) return JSON.stringify(m);
    const { t, ...fields } = m;
    return JSON.stringify({ t, v: 1, session: "made-up", seq: ++seq, ...fields });
  });
  await Bun.write(join(dir, "fixtures", `${name}.jsonl`), `${lines.join("\n")}\n`);
}

/* the same with what the player chose, and with what he has seen by then */
const been = new Seen(W * 16, H * 16);
for (let column = 6; column < 153; column++) been.look(on(column).x, on(column).y - 40);
for (let column = 60; column < 100; column++) been.look(on(column).x, 260);
const seen = { "PMZ-1": been.pack() };
const choose = (choices: Line) => ({ "sonic-mania.seen": seen, "sonic-mania.settings": { rings: true, all: false, near: false, ...choices } });
const variants = {
  explored: { store: choose({}), fixtures: ["act", "whole-act"] },
  near: { store: choose({ near: true }), fixtures: ["act"] },
  "all-shown": { store: choose({ all: true }), fixtures: ["act", "whole-act", "encore"] },
  "no-rings": { store: choose({ rings: false }), fixtures: ["act", "whole-act", "setup"] },
};
await Bun.write(join(dir, "fixtures/variants.json"), `${JSON.stringify(variants, null, 2)}\n`);
