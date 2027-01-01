// The game side, tested without the game: reader.c on made-up memory, and the built DLL's table of functions.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkBuilt, checkPort, checkVersion } from "@mods/cli/testing";
import { parseLine } from "@mods/kit";
import { afterAll, beforeAll, expect, test } from "vitest";
import { namesInUse } from "./logic/archive.ts";
import { Bytes } from "./logic/bytes.ts";
import { readTiles } from "./logic/painting.ts";
import { joinScene, type ScenePart } from "./logic/scene.ts";
import { protocol } from "./protocol.ts";
import { madeUpField, madeUpFile, toFf7 } from "./testing/made-up.ts";

const src = join(import.meta.dirname, "../game-src");
const dir = mkdtempSync(join(tmpdir(), "ff7-reader-"));
const HEAP = 0x10000000;

beforeAll(() => {
  execFileSync("cc", [
    "-std=c11",
    "-Wall",
    "-Wextra",
    "-Werror",
    "-fsanitize=undefined",
    "-fno-sanitize-recover",
    "-o",
    join(dir, "harness"),
    join(src, "test/harness.c"),
    join(src, "reader.c"),
  ]);
}, 60_000);
afterAll(() => rmSync(dir, { recursive: true }));

const poke = (at: number, bytes: ArrayLike<number>) => `poke ${at.toString(16)} ${Buffer.from(Array.from(bytes, (v) => v & 255)).toString("hex")}`;
const u16 = (...v: number[]) => v.flatMap((n) => [n, n >> 8]);
const u32 = (...v: number[]) => v.flatMap((n) => [n, n >> 8, n >> 16, n >> 24]);

type Message = Record<string, unknown> & { t: string };
/** Runs the reader and returns the messages of each sample. Every one must fit the protocol. */
function run(...commands: string[]): Message[][] {
  const out = execFileSync(join(dir, "harness"), { input: commands.join("\n") + "\n", maxBuffer: 1 << 28, stdio: ["pipe", "pipe", "ignore"] }).toString();
  return out
    .split("--\n")
    .slice(0, -1)
    .map((sample) =>
      sample
        .split("\n")
        .filter(Boolean)
        .map((line) => {
          const at = line.indexOf(" ");
          const text = `{"t":"${line.slice(0, at)}","v":1,"session":"s","seq":1${line.slice(at + 1)}}`;
          const parsed = parseLine(protocol, text);
          if (!parsed.ok) throw new Error(parsed.error);
          return { ...(parsed.data as object), t: parsed.env.t };
        }),
    );
}
const find = (sample: Message[] | undefined, t: string) => sample?.find((m) => m.t === t);

const SAVE = 0xdbfd38;
const CLOUD = SAVE + 0x54;
const save = [
  poke(SAVE + 0x4f8, [0, 0xff, 0xff]),
  poke(CLOUD, [0, 7]),
  poke(CLOUD + 0x0f, [255, ...toFf7('Cl"oud')]),
  poke(CLOUD + 0x2c, u16(300, 350, 50, 60)),
  poke(CLOUD + 0x38, u16(357, 62)),
  poke(CLOUD + 0x40, Array(64).fill(0xff)),
  poke(CLOUD + 0x44, [51, 0x2c, 0x01, 0]),
  poke(SAVE + 0xb7c, u32(1234)),
  poke(SAVE + 0xba4, u16(100)),
  poke(SAVE + 0xf0c, toFf7("Platform")),
];
const mode = (m: number) => poke(0xcbf9dc, u16(m));

test("says nothing about a save until a game is under way", () => {
  const [title, field] = run(...save, mode(20), "sample 0", mode(1), "sample 500");
  expect(title!.map((m) => m.t)).toEqual(["mode"]);
  expect(find(field, "party")).toMatchObject({
    moment: 100,
    gil: 1234,
    place: "Platform",
    members: [{ slot: 0, name: 'Cl"oud', level: 7, hp: 300, maxHp: 357, materia: [[1, 51, 300]] }],
  });
});

test("sends the window colours across, though the game keeps them down each side", () => {
  // blue, green, red, unused: upper left, lower left, upper right, lower right
  const [s] = run(...save, poke(0x91efc8, [3, 2, 1, 0, 6, 5, 4, 0, 9, 8, 7, 0, 12, 11, 10, 0]), mode(1), "sample 0");
  expect(find(s, "party")!.window).toEqual([[1, 2, 3], [7, 8, 9], [4, 5, 6], [10, 11, 12]]); // prettier-ignore
});

test("leaves the window colours out until the game has set them", () => {
  const [s] = run(...save, mode(1), "sample 0");
  expect(find(s, "party")).not.toHaveProperty("window");
});

test("knows that you are on the world map, also behind a menu or a fight", () => {
  // field, world, menu, fight, after the fight, back in a field, its menu, world, the title
  const modes = [1, 3, 5, 2, 17, 1, 5, 3, 20];
  const samples = run(...save, ...modes.flatMap((m, i) => [mode(m), `sample ${i * 500}`]));
  expect(samples.map((s) => find(s, "mode")!.world)).toEqual([undefined, true, true, true, true, undefined, undefined, true, undefined]);
});

test("finds young Cloud and Sephiroth in the records of Cait Sith and Vincent", () => {
  const record = (n: number) => CLOUD + 0x84 * n;
  const guest = (n: number, id: number, name: number[]) => [
    poke(record(n), [id, 50]),
    poke(record(n) + 0x10, name),
    poke(record(n) + 0x2c, u16(900, 900, 90, 90)),
    poke(record(n) + 0x38, u16(900, 90)),
    poke(record(n) + 0x40, Array(64).fill(0xff)),
  ];
  const [s] = run(...save, poke(SAVE + 0x4f8, [9, 10, 7]), ...guest(6, 9, [0xff]), ...guest(7, 10, toFf7("Sephiroth")), mode(1), "sample 0");
  // 7 is Vincent, who has no record while Sephiroth is in it
  expect(find(s, "party")!.members).toMatchObject([{ slot: 0, id: 9, name: 'Cl"oud', hp: 900 }, { slot: 1, id: 10, name: "Sephiroth" }]); // prettier-ignore
  expect(find(s, "party")!.members).toHaveLength(2);
});

test("a scene stays the same when the game writes in its doors section, close behind a small floor", () => {
  const file = madeUpFile();
  const at = (n: number) => new Bytes(file).u32(6 + 4 * n);
  const direction = at(7) + 4 + 9;
  expect(direction).toBeLessThan(at(4) + 256);
  const samples = run(...save, poke(0xcff594, u32(HEAP)), poke(HEAP, file), mode(1), "sample 0", "sample 500", poke(HEAP + direction, [77]), "sample 1000");
  expect(samples.map((s) => find(s, "field")!.rev)).toEqual([undefined, 1, 1]);
  expect(find(samples[2], "sceneA")).toBeUndefined();
});

test("sends a scene once, in two halves, when it has stood still for two samples", () => {
  const file = madeUpFile();
  const scene = [poke(0xcc15d0, u16(150)), poke(0xcff594, u32(HEAP + 64)), poke(HEAP + 64, file)];
  const samples = run(
    ...save,
    ...scene,
    mode(1),
    "sample 0",
    "sample 500",
    "sample 1000",
    poke(0xcff594, u32(HEAP + 0x200000)),
    poke(HEAP + 0x200000, file),
    "sample 1500",
    "sample 2000",
    "free",
    "sample 2500",
  );
  expect(samples.map((s) => !!find(s, "sceneA"))).toEqual([false, true, false, false, false, false]);
  expect(samples.map((s) => find(s, "field")!.rev)).toEqual([undefined, 1, 1, 1, 1, undefined]);
  const joined = joinScene(find(samples[1], "sceneA") as unknown as ScenePart, find(samples[1], "sceneB") as unknown as ScenePart);
  for (const [n, bytes] of madeUpField()) expect(Buffer.from(joined!.sections.get(n)!.raw).equals(Buffer.from(bytes))).toBe(true);
});

test("a wild pointer or a half-loaded scene sends no scene", () => {
  const file = madeUpFile();
  for (const at of [0, 12, 0xfffffff0, HEAP + 0x3fffff])
    expect(find(run(...save, poke(0xcff594, u32(at)), mode(1), "sample 0", "sample 500")[1], "sceneA")).toBeUndefined();
  file[7] = 0xff; // a section far outside the file
  expect(find(run(...save, poke(0xcff594, u32(HEAP)), poke(HEAP, file), mode(1), "sample 0", "sample 500")[1], "sceneA")).toBeUndefined();
});

test("reads you, the models on view and the lines that are off", () => {
  const model = (x: number, y: number, on: number) => [
    ...Array(12).fill(0),
    ...u32(x * 4096, y * 4096, 0),
    ...Array(0x62 - 24).fill(0),
    on,
    ...Array(0x88 - 0x63).fill(0),
  ];
  const [s] = run(
    ...save,
    poke(0xcc0b60, u32(HEAP)),
    poke(HEAP, [...model(-10, 25, 1), ...model(5, 5, 0)]),
    poke(0xcff73e, u16(2)),
    poke(0xcbf600, Array(64).fill(0xff)),
    poke(0xcbf603, [0]),
    poke(0xcc088c, u16(1)),
    mode(1),
    "sample 0",
  );
  expect(find(s, "field")).toMatchObject({ you: [-10, 25, 0], shown: [0], linesOff: [3] });
});

test("reads a fight, with the HP the game shows and not the one that spoils the hit", () => {
  const actor = (i: number, type: number, hp: number, max: number) =>
    [
      poke(0x9ab0dc + 0x68 * i, [0, 0, 0, 0, 0, 0, 0, 0, type]),
      poke(0x9ab0dc + 0x68 * i + 0x28, u16(40, 50)),
      poke(0x9ab0dc + 0x68 * i + 0x2c, u32(hp, max)),
    ].join("\n");
  const shown = (i: number, hp: number) => poke(0x9a8b14 + 0x44 * i + 0x38, u16(hp));
  const record = Array(0xb8).fill(0xff);
  toFf7("Air Buster").forEach((c, i) => (record[i] = c));
  record[0x20] = 15;
  record.splice(0x28, 1, 2);
  record.splice(0x30, 1, 2);
  record.splice(0x88, 1, 63);
  record.splice(0x8c, 2, ...u16(257));
  record[0xa2] = 40;
  const samples = run(
    ...save,
    poke(0x9ab0ba, u16(0x30)),
    actor(0, 0, 200, 357),
    actor(4, 0, 700, 1200),
    actor(5, 0, 60000, 88000),
    poke(0x9a8e9c, record),
    shown(0, 250),
    poke(0x9a8b14, u16(0xffff)),
    shown(4, 860),
    shown(5, 62000),
    mode(2),
    "sample 0",
    "sample 2000",
    mode(1),
    "sample 2500",
  );
  expect(find(samples[0], "battle")).toMatchObject({ enemies: [{ hp: 700 }, { hp: 60000 }] });
  expect(find(samples[1], "battle")).toMatchObject({
    party: [{ slot: 0, hp: 250, maxHp: 357, mp: 40, atb: 255, limit: false }],
    enemies: [{ slot: 4, hp: 860, maxHp: 1200 }, { slot: 5, hp: 62000, maxHp: 88000 }],
    types: [{ type: 0, name: "Air Buster", level: 15, elements: [[2, 2]], loot: [[63, 257]], back: 40 }],
  }); // prettier-ignore
  expect(find(samples[2], "battle")).toMatchObject({ enemies: [] });
});

test("counts the known code addresses that match, so a changed exe is noticed", () => {
  const known = [...readFileSync(join(src, "ff7_102_us.h"), "utf8").matchAll(/\{(0x[0-9A-F]+), (A_\w+)\}/g)];
  const address = (name: string) => Number(new RegExp(`#define ${name} (0x[0-9A-F]+)u`).exec(readFileSync(join(src, "ff7_102_us.h"), "utf8"))![1]);
  const pokes = known.map(([, at, name]) => poke(Number(at), u32(address(name!))));
  const checks = (...commands: string[]) => execFileSync(join(dir, "harness"), { input: [...commands, "checks", ""].join("\n") }).toString();
  expect(known).toHaveLength(10);
  expect(checks()).toBe("checks 0\n");
  expect(checks(...pokes)).toBe("checks 10\n");
  expect(checks(...pokes.slice(3))).toBe("checks 7\n");
});

const fighter = (i: number, type: number, hp: number, max: number) =>
  [poke(0x9ab0dc + 0x68 * i + 8, [type]), poke(0x9ab0dc + 0x68 * i + 0x2c, u32(hp, max)), poke(0x9a8b14 + 0x44 * i + 0x38, u16(hp))].join("\n");
const present = (...slots: number[]) => poke(0x9ab0ba, u16(slots.reduce((n, i) => n | (1 << i), 0)));

test("a fight: the dead stay in it with no HP, the absent and the half set up are left out", () => {
  const [, s] = run(
    ...save,
    fighter(0, 0, 0, 357), // Cloud is down
    fighter(4, 0, 0, 100),
    fighter(5, 1, 80, 100),
    fighter(6, 2, 90, 100), // not present
    fighter(7, 0, 200, 100), // more than it can have: still being set up
    fighter(8, 255, 50, 100), // no such kind of enemy
    present(4, 5, 7, 8),
    mode(2),
    "sample 0",
    "sample 2000",
  );
  const battle = find(s, "battle") as unknown as { party: object[]; enemies: object[]; types: { type: number }[] };
  expect(battle.party).toMatchObject([{ slot: 0, hp: 0 }]);
  expect(battle.enemies).toEqual([{ slot: 4, type: 0, hp: 0, maxHp: 100 }, { slot: 5, type: 1, hp: 80, maxHp: 100 }]); // prettier-ignore
  expect(battle.types.map((t) => t.type)).toEqual([0, 1]);
});

test("Limit follows the game's own flags in the fight, not the gauge in the save", () => {
  const inFight = [...save, fighter(0, 0, 300, 357), fighter(1, 0, 200, 300), fighter(2, 0, 100, 300), mode(2)];
  const ready = 0x9a889e;
  const samples = run(
    ...inFight,
    poke(CLOUD + 0x0f, [255]), // full in the save: how the last fight ended, or a mod's own use of the byte
    "sample 0",
    poke(ready, u16(1 << 1)), // the second one gets it
    "sample 500",
    poke(ready, u16((1 << 1) | (1 << 0))),
    "sample 1000",
    poke(ready, u16(1 << 0)), // the second one used it
    "sample 1500",
  );
  const limits = samples.map((s) => (find(s, "battle") as unknown as { party: { limit: boolean }[] }).party.map((p) => p.limit));
  expect(limits).toEqual([
    [false, false, false],
    [false, true, false],
    [true, true, false],
    [true, false, false],
  ]);
});

test("a second fight starts with real HP, not with what the last one showed", () => {
  const samples = run(
    ...save,
    fighter(4, 0, 10, 500),
    present(4),
    mode(2),
    "sample 0",
    "sample 2000",
    mode(1),
    "sample 2500",
    mode(23), // the swirl: a fight is coming, its records are the old ones
    "sample 3000",
    mode(2),
    poke(0x9ab0dc + 0x68 * 4 + 0x2c, u32(400, 400)),
    "sample 3500",
  );
  const hp = samples.map((s) => (find(s, "battle") as unknown as { enemies: { hp: number }[] }).enemies.map((e) => e.hp));
  expect(hp).toEqual([[10], [10], [], [], [400]]);
  expect(find(samples[3], "mode")).toMatchObject({ mode: "battle" });
});

test.each([
  ["the title", 20],
  ["game over", 26],
])("menus keep the game going, %s ends it", (_, end) => {
  const samples = run(...save, "sample 0", mode(1), "sample 500", mode(5), "sample 1000", mode(end), "sample 1500", mode(5), "sample 2000");
  expect(samples.map((s) => find(s, "mode")!.inGame)).toEqual([false, true, true, false, false]); // last: the title's load menu
  // where you stand stays as it was while a menu is open, and nothing is read outside a game
  expect(samples.map((s) => !!find(s, "field"))).toEqual([false, true, false, false, false]);
  expect(samples.map((s) => !!find(s, "party"))).toEqual([false, true, true, false, false]);
});

test("going to another place: no scene number until the new one is there, then the new one", () => {
  const place = (id: number, at: number, file: Uint8Array) => [poke(0xcc15d0, u16(id)), poke(HEAP + at, file), poke(0xcff594, u32(HEAP + at))];
  const samples = run(
    ...save,
    ...place(150, 0, madeUpFile()),
    mode(1),
    "sample 0",
    "sample 500",
    poke(0xcff594, u32(0)), // the old one is gone, the new one is being unpacked
    "sample 1000",
    ...place(151, 0x200000, madeUpFile(224)),
    "sample 1500",
    "sample 2000",
  );
  expect(samples.map((s) => find(s, "field")!.rev)).toEqual([undefined, 1, undefined, undefined, 2]);
  expect(samples.map((s) => find(s, "sceneA")?.id)).toEqual([undefined, 150, undefined, undefined, 151]);
  const joined = joinScene(find(samples[4], "sceneA") as unknown as ScenePart, find(samples[4], "sceneB") as unknown as ScenePart);
  expect(readTiles(joined!.sections.get(8)!).width).toBe(224);
});

/** Sections of kernel2.bin as the game keeps them: an offset for each text, then the texts. */
const section = (count: number, ...texts: number[][]) => {
  let at = 2 * count;
  const all = Array.from({ length: count }, (_, i) => texts[i] ?? [0xff]);
  return [...all.flatMap((t) => (at += t.length) && u16(at - t.length)), ...all.flat()];
};
const SECTIONS: [string, number][] = [["attacks", 256], ["items", 128], ["weapons", 128], ["armour", 32], ["accessories", 32], ["materia", 96]]; // prettier-ignore
const textIn = (base: number) => SECTIONS.map(([key, count], i) => ({ at: base + 0x1000 * i, bytes: section(count, toFf7(key), toFf7("Second")) }));
type Sent = Parameters<typeof namesInUse>[0];

test("sends the names FFNx put away, which a mod may have changed", () => {
  const list = HEAP + 0x100;
  const jump = [0xe9, ...u32(HEAP - 0x419379 - 5)];
  const code = [0x55, 0x8b, 0xec, 0xa1, 1, 2, 3, 4, 0x89, 0x34, 0x85, ...u32(list), 0xc3];
  const text = textIn(HEAP + 0x1000);
  const game = [...save, poke(0x419379, jump), poke(HEAP, code), ...text.map((t) => poke(t.at, t.bytes)), mode(1)];
  const all = poke(list + 36, u32(...text.map((t) => t.at)));
  const sent = find(run(...game, all, "sample 0")[0], "names") as unknown as Sent;
  const names = namesInUse(sent);
  expect(Object.entries(names).map(([key, texts]) => [key, texts.length, texts[0], texts[1], texts[2]])).toEqual(SECTIONS.map(([key, n]) => [key, n, key, "Second", ""])); // prettier-ignore
  // one that is not there yet, or nonsense: none are sent, and the page goes by the file
  expect(find(run(...game, all, poke(list + 36, u32(0)), "sample 0")[0], "names")).toBeUndefined();
  expect(find(run(...game, all, poke(text[3]!.at, u16(3)), "sample 0")[0], "names")).toBeUndefined();
  expect(find(run(...game, all, poke(HEAP + 8, [0]), "sample 0")[0], "names")).toBeUndefined();
  expect(find(run(...game, all, "free", "sample 0")[0], "names")).toBeUndefined();
});

test("without FFNx the names are where the game itself puts them", () => {
  const text = textIn(0x9a13c8);
  const game = [...save, poke(0x9a7fc8 + 18, u16(...text.map((t) => t.at - 0x9a13c8))), ...text.map((t) => poke(t.at, t.bytes)), mode(1)];
  const [some, all] = run(...game, poke(0x9a8124, u32(17)), "sample 0", poke(0x9a8124, u32(18)), ...Array.from({ length: 11 }, (_, i) => `sample ${i + 1}`)).filter((_, i) => !(i % 11)); // prettier-ignore
  expect(find(some, "names")).toBeUndefined();
  expect(namesInUse(find(all, "names") as unknown as Sent).materia.slice(0, 2)).toEqual(["materia", "Second"]);
});

test("rubbish in memory never breaks a message", () => {
  // the harness stops with an error on any read outside the exe
  const noise = (seed: number, n: number) => Array.from({ length: n }, () => (seed = (seed * 16807) % 2147483647) & 255);
  for (const m of [1, 2, 3, 5]) {
    const at = [SAVE, 0x9ab0a0, 0x9a8b14, 0xcc0880, 0xcc15d0, 0xcff570, 0xcbf600, 0xcc1f70, 0x91efc8, 0x7ba070, 0x419379, 0x9a7fc8];
    const commands = at.map((a, i) => poke(a, noise(a + m + i, a === SAVE ? 0x10f4 : 0x400)));
    expect(run(...commands, mode(m), "sample 0", "sample 9000")).toHaveLength(2);
  }
});

test("the DLL is 32-bit and sends every msacm32 function to the system copy", () => {
  const b = new Bytes(new Uint8Array(readFileSync(join(src, "../game/ff7/workingdir/msacm32.dll"))));
  const pe = b.u32(0x3c);
  expect(b.u16(pe + 4)).toBe(0x14c);
  const tables = pe + 24 + b.u16(pe + 20);
  const offset = (rva: number) => {
    for (let s = tables; s < tables + 40 * b.u16(pe + 6); s += 40)
      if (rva >= b.u32(s + 12) && rva < b.u32(s + 12) + b.u32(s + 16)) return rva - b.u32(s + 12) + b.u32(s + 20);
    throw new Error("outside every section");
  };
  const table = offset(b.u32(pe + 24 + 96));
  const count = b.u32(table + 24);
  const forwards = Array.from({ length: count }, (_, i) => {
    const name = b.ascii(offset(b.u32(offset(b.u32(table + 32)) + 4 * i)), 80);
    const ordinal = b.u16(offset(b.u32(table + 36)) + 2 * i);
    return [name, b.ascii(offset(b.u32(offset(b.u32(table + 28)) + 4 * ordinal)), 120)];
  });
  for (const [name, to] of forwards) expect(to).toBe(`C:\\Windows\\System32\\msacm32.${name}`);
  const names = forwards.map(([n]) => n);
  // what ff7_en.exe asks for
  expect(names).toEqual(
    expect.arrayContaining(["acmStreamOpen", "acmStreamClose", "acmStreamSize", "acmStreamConvert", "acmStreamPrepareHeader", "acmStreamUnprepareHeader"]),
  );
  expect(names).toHaveLength(44);
});

test("the shipped DLL was built from this source: run game-src/build.sh after changing it", () =>
  checkBuilt(join(src, ".."), { folders: ["game-src"], only: /game-src\/[^/]+\.(c|h|def)$/ }));

test("version and port are the same on both sides", () => {
  checkVersion(join(src, ".."), { file: "game-src/main.c", pattern: /#define HELPER_VERSION "([^"]+)"/ });
  checkPort(join(src, ".."), { file: "game-src/main.c", pattern: /#define PORT (\d+)/ });
});
