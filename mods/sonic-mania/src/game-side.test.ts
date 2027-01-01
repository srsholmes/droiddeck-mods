// The real reading code (game-src, built for this machine) against a made-up game and a stand-in for DroidDeck.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { buildNative, checkBuilt, checkPort, checkVersion, replaceFile, startHelper, until } from "@mods/cli/testing";
import { Memory, STATE } from "../game-src/test/memory.ts";
import { gameConfig, makePack, sceneFile, stageConfig, type Placed, type SceneName } from "../game-src/test/pack.ts";
import { protocol } from "./protocol.ts";

const mod = join(import.meta.dirname, "..");
const shared = mkdtempSync(join(tmpdir(), "smds-"));
let program: string;
beforeAll(
  () =>
    void (program = buildNative([join(mod, "game-src/game.c"), join(mod, "game-src/pack.c")], ["-DSETTLE_MS=100u", "-DCOMES_MS=1000u", "-DLEAVE_MS=2000u"])),
  60_000,
);
afterAll(() => rmSync(shared, { recursive: true, force: true }));

test("the shipped helper was built from this source", () =>
  checkBuilt(mod, { folders: ["game-src"], shared: ["game-link/native"], only: /^(?!.*\/test\/).*\.[ch]$/ }));
test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: "game-src/game.c", pattern: /#define EXPORTER "([^"]+)"/ });
  checkPort(mod, { file: "game-src/game.c", pattern: /\.port = (\d+)/ });
});

const scene = (category: string, name: string, folder: string, id: string, filter: number): SceneName => ({ category, name, folder, id, filter });
const SCENES = [
  scene("Presentation", "Menu", "Menu", "1", 0),
  scene("Mania Mode", "Paper Mill Zone 1", "PMZ", "1", 3),
  scene("Mania Mode", "2", "PMZ", "2", 3),
  scene("Encore Mode", "Paper Mill Zone+ 1", "PMZ", "1", 5),
  scene("Special Stage", "Special Stage 1", "UFO1", "1", 0),
  scene("Pinball", "Pinball Bonus Stage", "Pinball", "1", 0),
  scene("Extras", "Garden", "Garden", "1", 3),
];
const [MENU, MILL, MILL_2, MILL_ENCORE, UFO, PINBALL] = SCENES.keys() as unknown as number[];
/** Slot 1 and the text are only in Encore Mode, slot 7 only in Mania Mode; "Ghost" is a class the game does not have, so its filter counts for nothing. */
const THINGS: Placed[] = [
  { cls: "Crate", slot: 0, x: 10, y: 10 },
  { cls: "Crate", slot: 1, x: 20, y: 10, filter: 4, note: "only Encore" },
  { cls: "Ghost", slot: 2, x: 0, y: 0, filter: 8 },
  { cls: "SpecialRing", slot: 3, x: 900, y: 300, id: 1, filter: 2 },
  { cls: "SpecialRing", slot: 4, x: 1500, y: 80, id: 2, filter: 2 },
  { cls: "SpecialRing", slot: 5, x: 640, y: 90, id: 10, filter: 4 },
  { cls: "SpecialRing", slot: 0x900, x: 1700, y: 60, id: 3, filter: 1 },
  { cls: "StarPost", slot: 6, x: 1000, y: 260, id: 1 },
  { cls: "SignPost", slot: 7, x: 1900, y: 250, filter: 2 },
];
/** Where the game puts them: Mania Mode has 3, 4, 6, 7 behind 0 and 2, then the one with a high number. */
const RING_1 = 0x42;
const RING_2 = 0x43;
const POST = 0x44;
const RING_3 = 0x46;

const ground = () => ({ name: "FG Low", w: 128, h: 32, tiles: new Uint16Array(128 * 32).fill(0xffff) });
const act1 = sceneFile(
  [{ ...ground(), name: "Background", w: 300 }, ground()].map((l) => ({ ...l, tiles: new Uint16Array(l.w * l.h).fill(1) })),
  THINGS,
);
const stage = stageConfig(["SpecialRing", "StarPost", "SignPost"]);
const ART = [
  "Global/Display.gif Global/HUD.bin Global/TitleCard.bin Global/Items.gif Global/Ring.bin Global/Objects.gif Global/StarPost.bin",
  "Global/Objects2.gif Global/SignPost.bin Special/Emeralds.gif Special/Results.bin UI/SaveSelectEN.gif UI/SaveSelect.bin",
].flatMap((s) => s.split(" "));
const FILES: Record<string, Buffer> = {
  "Data/Game/GameConfig.bin": gameConfig(SCENES, ["Crate"]),
  "Data/Stages/PMZ/StageConfig.bin": stage,
  "Data/Stages/PMZ/Scene1.bin": act1,
  "Data/Stages/PMZ/Scene2.bin": Buffer.from(act1.subarray(0, 400)), // cut off
  "Data/Stages/PMZ/16x16Tiles.gif": Buffer.from("the tiles"),
  "Data/Palettes/EncorePMZ.act": Buffer.alloc(768, 7),
  ...Object.fromEntries(ART.map((name) => [`Data/Sprites/${name}`, Buffer.from(`art of ${name}`)])),
};

/** A helper of its own for every test, so they run side by side. */
async function start(onTestFinished: (fn: () => void) => void, pack: Buffer | null = makePack(FILES, ["Data/Palettes/EncorePMZ.act"])) {
  const work = mkdtempSync(join(shared, "game-"));
  const memory = join(work, "memory");
  if (pack) writeFileSync(join(work, "Data.rsdk"), pack);
  for (const name of ["act.bin", "art.bin"]) writeFileSync(join(work, name), "");
  const helper = await startHelper({ program, args: (port) => [memory, work, work, String(port)], protocol });
  onTestFinished(helper.stop);
  const run = (m: Memory) => replaceFile(memory, m.file());
  return {
    ...helper,
    run,
    break: (m: Memory) => replaceFile(memory, m.unreadable()),
    quit: () => rmSync(memory),
    /** Runs the game with this memory until the check holds. */
    see: (m: Memory, check: () => void) => (run(m), until(check)),
    /** A file the helper made for the page: its number and its parts. */
    file(name: string) {
      const b = readFileSync(join(work, name));
      const parts = Array.from({ length: b.length ? b.readUInt32LE(8) : 0 }, (_, i) => {
        const e = 12 + 32 * i;
        return [
          b.toString("latin1", e, e + 24).replace(/\0.*/s, ""),
          b.subarray(b.readUInt32LE(e + 24), b.readUInt32LE(e + 24) + b.readUInt32LE(e + 28)),
        ] as const;
      });
      return { mark: b.toString("latin1", 0, 4), number: b.length ? b.readUInt32LE(4) : 0, parts: Object.fromEntries(parts) };
    },
  };
}
const slow = { timeout: 25_000 };

/** In the first act, everything still there. */
function begun() {
  const m = new Memory(SCENES);
  m.scene(MILL!);
  m.player({ x: 200, y: 300, rings: 12, score: 1200, lives: 4 });
  m.thing(RING_1, 5, 1, 900, 300);
  m.thing(RING_2, 5, 2, 1500, 80);
  m.thing(RING_3, 5, 3, 1700, 60);
  m.thing(POST, 6, 1, 1000, 260);
  for (const slot of [RING_1, RING_2, RING_3]) m.ringOn(slot, true);
  return m;
}

test.concurrent("token first, then hello; beats while nothing happens", slow, async ({ onTestFinished }) => {
  const { newest, lines, log } = await start(onTestFinished);
  await until(() => expect(newest("status")).toEqual({ stage: "starting" }));
  expect(lines[0]).toBe("secret");
  expect(lines[1]).toContain('"t":"hello"');
  await until(() => expect(lines.at(-1)).toContain('"t":"beat"'));
  expect(log()).not.toContain("secret");
});

test.concurrent.each([
  ["size", new Memory(SCENES, undefined, 0xb57000), "b57000 bytes"],
  ["stamp", new Memory(SCENES, 0x5c7e8ba3), "5c7e8ba3"],
])("another build is not read: its %s", slow, async (_, m, words) => {
  const stops: (() => void)[] = [];
  const { newest, see, log } = await start((fn) => stops.push(fn));
  try {
    await see(m, () => expect(newest("status")).toEqual({ stage: "unsupported" }));
    expect(newest("steps")).toMatchObject({ attached: "ok", build: "failed", scene: "waiting" });
    expect(newest("hello").game).toBeUndefined();
    expect(log()).toContain(words);
  } finally {
    stops.forEach((fn) => fn());
  }
});

test.concurrent("an act: where things are in this mode, the files for the page, the player", slow, async ({ onTestFinished }) => {
  const { newest, see, file } = await start(onTestFinished);
  await see(begun(), () => expect(newest("at")).toBeDefined());
  expect(newest("status")).toEqual({ stage: "act" });
  const act = newest("act");
  expect(act).toMatchObject({ active: true, key: "PMZ-1", zone: "Paper Mill", act: "1", encore: false, width: 2048, height: 512 });
  expect(act.rings).toEqual([
    { id: 1, x: 900, y: 300 },
    { id: 2, x: 1500, y: 80 },
    { id: 3, x: 1700, y: 60 },
  ]);
  expect(act.posts).toEqual([{ id: 1, x: 1000, y: 260 }]);
  expect(act.goals).toEqual([{ x: 1900, y: 250 }]);
  expect(newest("at")).toEqual({ visit: act.visit, x: 200, y: 300, vx: 0, vy: 0 });
  expect(newest("player")).toEqual({ who: 1, rings: 12, lives: 4, ringsToLife: 88, pointsToLife: 48800 });
  await until(() => expect(newest("marks")).toEqual({ visit: act.visit, used: [], passed: [] }));
  const { mark, number, parts } = file("act.bin");
  expect([mark, number]).toEqual(["SMDS", act.file]);
  expect(Object.keys(parts)).toEqual(["game.bin", "stage.bin", "scene.bin", "tiles.gif"]);
  expect(parts["scene.bin"]!.equals(act1)).toBe(true);
  const art = file("art.bin");
  expect(art.number).toBe(newest("hello").art);
  expect(String(art.parts["hud.bin"])).toBe("art of Global/HUD.bin");
  expect(Object.keys(art.parts)).toHaveLength(13);
  expect(newest("hello").game).toBe("1.06.0503");
  await until(() => expect(newest("steps")).toMatchObject({ attached: "ok", build: "ok", files: "ok", scene: "ok" }));
});

test.concurrent("rings used up, by the game's mark and by being gone; a star post passed", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = begun();
  await see(m, () => expect(newest("marks")?.used).toEqual([]));
  m.ringOn(RING_2, false);
  m.passed(POST);
  await see(m, () => expect(newest("marks")).toMatchObject({ used: [2], passed: [[1000, 260]] }));
  m.gone(RING_1);
  await see(m, () => expect(newest("marks").used).toEqual([1, 2]));
});

test.concurrent("a ring the act moved up is still there", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = begun();
  await see(m, () => expect(newest("marks")?.used).toEqual([]));
  m.thing(RING_1, 5, 1, 900, 300 - 0xa00);
  m.ringOn(RING_2, false);
  await see(m, () => expect(newest("marks").used).toEqual([2]));
});

test.concurrent("nothing is said about rings when one is not where it should be", slow, async ({ onTestFinished }) => {
  const { newest, see, log } = await start(onTestFinished);
  const m = begun();
  m.thing(RING_2, 5, 2, 1501, 80);
  m.ringOn(RING_1, false);
  await see(m, () => expect(newest("marks")).toBeDefined());
  expect(newest("marks")).toEqual({ visit: newest("act").visit, passed: [] });
  expect(log()).toContain("not where it should be: ring 2");
});

test.concurrent("all rings off: closed when the save has none, used when it has, else nothing is said", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = begun();
  for (const slot of [RING_1, RING_2, RING_3]) m.ringOn(slot, false);
  await see(m, () => expect(newest("marks")).toBeDefined());
  expect(newest("marks")).toEqual({ visit: newest("act").visit, passed: [] });
  m.save();
  await see(m, () => expect(newest("marks")).toMatchObject({ closed: true }));
  m.save({ rings: 7 });
  await see(m, () => expect(newest("marks").used).toEqual([1, 2, 3]));
});

test.concurrent("the last ring used is not a closed one, even before the save says so", slow, async ({ onTestFinished }) => {
  const { newest, see, lines } = await start(onTestFinished);
  const m = begun();
  m.save();
  await see(m, () => expect(newest("marks")?.used).toEqual([]));
  for (const slot of [RING_1, RING_2, RING_3]) m.ringOn(slot, false);
  await see(m, () => expect(newest("marks").used).toEqual([1, 2, 3]));
  expect(lines.some((l) => l.includes('"closed"'))).toBe(false);
});

test.concurrent("the save: refused with odd values", slow, async ({ onTestFinished }) => {
  const { newest, see, log } = await start(onTestFinished);
  const m = begun();
  m.save({ emeralds: 0x80 });
  await see(m, () => expect(log()).toContain("save: odd values"));
  expect(newest("save")).toBeUndefined();
  m.save({ emeralds: 0b1000101, continues: 2 });
  await see(m, () => expect(newest("save")).toEqual({ emeralds: [0, 2, 6], continues: 2 }));
  expect(newest("steps").save).toBe("ok");
});

test.concurrent("without a save, that is said after some seconds in an act", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  await see(begun(), () => expect(newest("steps")).toMatchObject({ save: "failed", note: "the save is not where it should be" }));
  expect(newest("save")).toBeUndefined();
});

test.concurrent("Encore Mode: its own rings and colours, no lives", slow, async ({ onTestFinished }) => {
  const { newest, see, file } = await start(onTestFinished);
  const m = begun();
  m.scene(MILL_ENCORE!);
  await see(m, () => expect(newest("player")).toEqual({ who: 1, rings: 12 }));
  expect(newest("act")).toMatchObject({ key: "PMZ-1-encore", zone: "Paper Mill", act: "1", encore: true, goals: [] });
  expect(newest("act").rings.map((r: { id: number }) => r.id)).toEqual([10, 3]);
  expect(file("act.bin").parts["encore.act"]).toHaveLength(768);
});

test.concurrent("the place comes five times a second, with the speed; not during a pause; everything else at most twice", slow, async ({ onTestFinished }) => {
  const { newest, see, run, lines } = await start(onTestFinished);
  const m = begun();
  await see(m, () => expect(newest("at")).toBeDefined());
  const count = (topic: string) => lines.filter((l) => l.includes(`"t":"${topic}"`)).length;
  const before = [count("at"), count("player")];
  const from = Date.now();
  for (let i = 1; Date.now() - from < 3000; i++) {
    m.player({ x: 200 + 20 * i, y: 300 - i, vx: 400, vy: -30, rings: i });
    run(m);
    await new Promise((r) => setTimeout(r, 50));
  }
  const [at, player] = [count("at") - before[0]!, count("player") - before[1]!];
  expect(at).toBeGreaterThan(8);
  expect(at).toBeLessThanOrEqual(16);
  expect(player).toBeLessThanOrEqual(7);
  // not the newest one: whoever looks late finds the player standing still, at speed 0
  const places = lines.filter((l) => l.includes('"t":"at"')).slice(before[0]);
  expect(places.map((l) => JSON.parse(l))).toContainEqual(expect.objectContaining({ vx: 400, vy: -30 }));
  m.scene(MILL!, STATE.paused);
  run(m);
  await new Promise((r) => setTimeout(r, 500));
  const still = count("at");
  m.player({ x: 5, y: 5 });
  run(m);
  await new Promise((r) => setTimeout(r, 700));
  expect(count("at")).toBe(still);
});

test.concurrent("special and bonus stages, menus, back into the act", slow, async ({ onTestFinished }) => {
  const { newest, see, run, file } = await start(onTestFinished);
  const m = begun();
  await see(m, () => expect(newest("act")).toMatchObject({ active: true }));
  const first = newest("act");
  m.scene(UFO!, STATE.loading);
  run(m);
  await new Promise((r) => setTimeout(r, 700));
  expect(newest("status").stage).toBe("act"); // while loading, the last screen stays
  const load = async (n: number) => {
    m.scene(n, STATE.loading);
    run(m);
    await new Promise((r) => setTimeout(r, 300));
    m.scene(n);
  };
  for (const [n, stage] of [
    [UFO, "special"],
    [PINBALL, "bonus"],
    [MENU, "menu"],
  ] as const) {
    await load(n!);
    await see(m, () => expect(newest("status").stage).toBe(stage));
    expect(newest("act")).toEqual({ active: false });
  }
  await load(MILL!);
  await see(m, () => expect(newest("act").visit).toBe(first.visit + 1));
  expect(newest("act").file).not.toBe(first.file);
  expect(file("act.bin").number).toBe(newest("act").file);
});

test.concurrent("the next act is named while this one still runs: nothing changes until it is loaded", slow, async ({ onTestFinished }) => {
  const { newest, see, run, lines } = await start(onTestFinished);
  const m = begun();
  await see(m, () => expect(newest("at")).toBeDefined());
  const visit = newest("act").visit;
  m.scene(MILL_ENCORE!);
  m.gone(POST); // the only thing both have in one place
  m.player({ x: 1800, y: 300 });
  run(m);
  await new Promise((r) => setTimeout(r, 3500)); // the outro of an act takes longer than the wait for a menu
  expect(newest("act")).toMatchObject({ visit, key: "PMZ-1" });
  expect(lines.some((l) => l.includes(`"visit":${visit + 1}`))).toBe(false);
  m.scene(MILL_ENCORE!, STATE.loading);
  run(m);
  await new Promise((r) => setTimeout(r, 200));
  m.scene(MILL_ENCORE!);
  m.player({ x: 50, y: 300 });
  await see(m, () => expect(newest("at")).toMatchObject({ visit: visit + 1, x: 50 }));
  expect(newest("act").key).toBe("PMZ-1-encore");
  // a loading too short to be seen: the rings of the act are there, so it is
  m.scene(MILL!);
  await see(m, () => expect(newest("act")).toMatchObject({ visit: visit + 2, key: "PMZ-1" }));
});

test.concurrent("the link comes back during the outro: the next act still waits until it is there, moved up or not", slow, async ({ onTestFinished }) => {
  const { newest, see, run, hangUp, lines } = await start(onTestFinished);
  const m = begun();
  await see(m, () => expect(newest("at")).toBeDefined());
  const visit = newest("act").visit;
  m.scene(MILL_ENCORE!);
  m.gone(POST);
  run(m);
  await new Promise((r) => setTimeout(r, 500));
  const before = lines.length;
  hangUp();
  await until(() => expect(lines.length).toBeGreaterThan(before));
  await new Promise((r) => setTimeout(r, 3500));
  expect(newest("act")).toMatchObject({ visit, key: "PMZ-1" });
  m.thing(POST, 6, 1, 1000, 260 - 0xa00); // no loading was seen
  await see(m, () => expect(newest("act")).toMatchObject({ visit: visit + 1, key: "PMZ-1-encore" }));
});

test.concurrent("a damaged act with two things in one slot: the one that was left out is not looked for", slow, async ({ onTestFinished }) => {
  const twice = sceneFile([ground()], [...THINGS, { cls: "SignPost", slot: 4, x: 0, y: 0, filter: 8 }]);
  const { newest, see } = await start(onTestFinished, makePack({ ...FILES, "Data/Stages/PMZ/Scene1.bin": twice }));
  await see(begun(), () => expect(newest("act")).toMatchObject({ active: true }));
  expect(newest("act").rings.map((r: { id: number }) => r.id)).toEqual([1, 3]);
  await until(() => expect(newest("marks")).toBeDefined());
});

test.concurrent("the game's memory can't be read any more: said, not left standing", slow, async ({ onTestFinished }) => {
  const helper = await start(onTestFinished);
  const { newest, see } = helper;
  const m = begun();
  m.save({ emeralds: 1 });
  await see(m, () => expect(newest("save")).toBeDefined());
  helper.break(m);
  await until(() => expect(newest("status")).toEqual({ stage: "stopped" }));
  expect(newest("steps").note).toBe("the game's memory could not be read");
  expect(newest("act")).toEqual({ active: false });
});

test.concurrent("an act with a damaged file: its name, no picture and no rings", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = begun();
  m.scene(MILL_2!);
  await see(m, () => expect(newest("player")).toBeDefined());
  expect(newest("act")).toEqual({ active: true, visit: 1, key: "PMZ-2", zone: "Paper Mill", act: "2", encore: false });
});

test.concurrent.each([
  ["none", null],
  ["another game's", Buffer.from("RSDKv3 and more of it")],
  ["one that is cut off", makePack(FILES).subarray(0, 300)],
  ["one with a damaged scene list", makePack({ ...FILES, "Data/Game/GameConfig.bin": FILES["Data/Game/GameConfig.bin"]!.subarray(0, 90) })],
])("Data.rsdk is %s: Setup says so", slow, async (_, pack) => {
  const stops: (() => void)[] = [];
  const { newest, see } = await start((fn) => stops.push(fn), pack);
  try {
    await see(begun(), () => expect(newest("steps")).toMatchObject({ build: "ok", files: "failed", note: "Data.rsdk could not be read" }));
    await until(() => expect(newest("status")).toEqual({ stage: "stopped" }));
    expect(newest("act")).toEqual({ active: false });
  } finally {
    stops.forEach((fn) => fn());
  }
});

test.concurrent("a scene list that is not the one of Data.rsdk is not believed", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = new Memory(SCENES.map((s) => ({ ...s, folder: `X${s.folder}` })));
  m.scene(MILL!);
  await see(m, () => expect(newest("steps").scene).toBe("failed"));
  expect(newest("act")).toEqual({ active: false });
});

test.concurrent("a player with impossible values is not believed", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = begun();
  m.player({ x: 200, y: 300, who: 3 });
  await see(m, () => expect(newest("steps").scene).toBe("failed"));
  expect(newest("player")).toBeUndefined();
  expect(newest("at")).toBeUndefined();
});

test.concurrent("the game is closed and started again: a new session from nothing", slow, async ({ onTestFinished }) => {
  const { newest, see, quit, lines } = await start(onTestFinished);
  await see(begun(), () => expect(newest("act")).toMatchObject({ active: true }));
  const session = (line: string) => JSON.parse(line).session as string;
  const first = session(lines.at(-1)!);
  quit();
  await until(() => expect(newest("status").stage).toBe("starting"));
  expect(session(lines.at(-1)!)).not.toBe(first);
  expect(newest("act")).toEqual({ active: false });
  await see(begun(), () => expect(newest("act")).toMatchObject({ active: true, key: "PMZ-1" }));
});
