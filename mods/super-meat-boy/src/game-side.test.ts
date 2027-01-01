// The real reading code (game-src/game.c, built for this machine) against a made-up game and a stand-in for DroidDeck.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { buildNative, checkBuilt, checkPort, checkVersion, replaceFile, startHelper, until } from "@mods/cli/testing";
import { Memory, NEVER, SCREEN } from "../game-src/test/memory.ts";
import { protocol } from "./protocol.ts";

const mod = join(import.meta.dirname, "..");
const shared = mkdtempSync(join(tmpdir(), "smbds-"));
let program: string;
beforeAll(() => void (program = buildNative([join(mod, "game-src/game.c")], ["-DSETTLE_MS=100u"])), 60_000);
afterAll(() => rmSync(shared, { recursive: true, force: true }));

test("the shipped helper was built from this source", () =>
  checkBuilt(mod, { folders: ["game-src"], shared: ["game-link/native"], only: /^(?!.*\/test\/).*\.[ch]$/ }));
test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: "game-src/game.c", pattern: /#define EXPORTER "([^"]+)"/ });
  checkPort(mod, { file: "game-src/game.c", pattern: /\.port = (\d+)/ });
});

/** A helper of its own for every test, so they run side by side. */
async function start(onTestFinished: (fn: () => void) => void) {
  const work = mkdtempSync(join(shared, "game-"));
  const memory = join(work, "memory");
  const helper = await startHelper({ program, args: (port) => [memory, work, work, String(port)], protocol });
  onTestFinished(helper.stop);
  const run = (m: Memory) => replaceFile(memory, m.file());
  return {
    ...helper,
    run,
    quit: () => rmSync(memory),
    /** Runs the game with this memory until the check holds. */
    see: (m: Memory, check: () => void) => (run(m), until(check)),
  };
}
const slow = { timeout: 25_000 };

/** 1-1 to 1-3 beaten, the bandage of 1-3 found, on 1-3's pad. */
function begun() {
  const m = new Memory();
  m.record(0, 2, 5.5);
  m.record(1, 2, 7.25);
  m.record(2, 3, 9);
  m.chapter(1, [3, 0, 1, 0]);
  m.deaths(40);
  m.place(1, 0, 2);
  m.screen(SCREEN.levels);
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

test.concurrent("another build is not read", slow, async ({ onTestFinished }) => {
  const { newest, see, log } = await start(onTestFinished);
  await see(new Memory(0x342000), () => expect(newest("status")).toEqual({ stage: "unsupported" }));
  expect(newest("steps")).toMatchObject({ attached: "ok", build: "failed", progress: "waiting" });
  expect(newest("progress")).toBeUndefined();
  expect(log()).toContain("342000 bytes");
});

test.concurrent("the save, only what was done", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = begun();
  m.record(30, 8);
  m.chapter(6, [5, 1, 0, 0], 4);
  await see(m, () => expect(newest("progress")).toBeDefined());
  const { chapters, levels, ...rest } = newest("progress");
  expect(rest).toEqual({ deaths: 40, open: 1 });
  expect(chapters).toHaveLength(7);
  expect(chapters[0]).toEqual({ light: 3, dark: 0, bandages: 1, warpLevels: 0, warps: 0, flags: 0 });
  expect(chapters[5]).toMatchObject({ light: 5, flags: 4 });
  expect(levels).toEqual([
    [0, 2, 5.5],
    [1, 2, 7.25],
    [2, 3, 9],
    [30, 8],
  ]);
  expect(newest("steps")).toMatchObject({ attached: "ok", build: "ok", progress: "ok" });
  await until(() => expect(newest("place")).toEqual({ active: true, chapter: 1, world: 0, level: 2 }));
});

test.concurrent("a level: deaths here, the finish, a new best, the next attempt, out again", slow, async ({ onTestFinished }) => {
  const { newest, see, run } = await start(onTestFinished);
  const m = begun();
  await see(m, () => expect(newest("progress")).toBeDefined());
  m.screen(SCREEN.play);
  await see(m, () => expect(newest("place")).toMatchObject({ chapter: 1, world: 0, level: 2, deaths: 0 }));
  expect(newest("status").stage).toBe("playing");
  m.deaths(43);
  await see(m, () => expect(newest("place").deaths).toBe(3));
  m.screen(SCREEN.pause);
  await see(m, () => expect(newest("status").stage).toBe("paused"));
  expect(newest("place").deaths).toBe(3);
  m.screen(SCREEN.play);
  await see(m, () => expect(newest("status").stage).toBe("playing"));
  m.time(8.125);
  m.record(2, 3, 8.125);
  await see(m, () => expect(newest("result")).toEqual({ active: true, chapter: 1, world: 0, level: 2, time: 8.125, before: 9 }));
  await until(() => expect(newest("status").stage).toBe("finished"));
  await until(() => expect(newest("progress").levels).toContainEqual([2, 3, 8.125]));
  expect(newest("result").before).toBe(9); // not the one just written
  m.time(NEVER);
  await see(m, () => expect(newest("result")).toEqual({ active: false }));
  expect(newest("place").deaths).toBe(3); // the same visit
  m.time(8.5);
  await see(m, () => expect(newest("result")).toMatchObject({ time: 8.5, before: 8.125 }));
  // the next level: the old time is still there for a moment and is not a result
  m.place(1, 0, 3);
  await see(m, () => expect(newest("place")).toMatchObject({ level: 3, deaths: 0 }));
  await until(() => expect(newest("result")).toEqual({ active: false }));
  m.time(NEVER);
  run(m);
  await new Promise((r) => setTimeout(r, 400));
  m.time(12);
  m.record(3, 2, 12);
  await see(m, () => expect(newest("result")).toEqual({ active: true, chapter: 1, world: 0, level: 3, time: 12, first: true }));
  m.record(3, 3, 12); // the bandage is written down a little later
  await see(m, () => expect(newest("result").bandage).toBe(true));
  m.screen(SCREEN.chapters);
  await see(m, () => expect(newest("status").stage).toBe("chapters"));
  await until(() => expect(newest("result")).toEqual({ active: false }));
  await until(() => expect(newest("place")).toEqual({ active: false }));
});

test.concurrent("time here stands still during a pause", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = begun();
  m.screen(SCREEN.play);
  await see(m, () => expect(newest("place")?.seconds).toBe(1));
  m.screen(SCREEN.pause);
  await see(m, () => expect(newest("status").stage).toBe("paused"));
  const { seconds } = newest("place");
  await new Promise((r) => setTimeout(r, 1500));
  expect(newest("place").seconds).toBe(seconds);
  m.screen(SCREEN.play);
  await see(m, () => expect(newest("place").seconds).toBe(seconds + 1));
});

test.concurrent("a quick second finish is compared with the first, also when the save is written late", slow, async ({ onTestFinished }) => {
  const { newest, see, run } = await start(onTestFinished);
  const m = begun();
  m.record(1, 2, 9);
  m.place(1, 0, 1);
  await see(m, () => expect(newest("progress")).toBeDefined());
  m.screen(SCREEN.play);
  await see(m, () => expect(newest("place").deaths).toBe(0));
  m.time(8);
  await see(m, () => expect(newest("result")).toMatchObject({ time: 8, before: 9 }));
  m.time(NEVER);
  await see(m, () => expect(newest("result")).toEqual({ active: false }));
  m.time(8.5);
  await see(m, () => expect(newest("result")).toMatchObject({ time: 8.5, before: 8 }));
  m.time(7); // the attempt between was not seen
  await see(m, () => expect(newest("result")).toMatchObject({ time: 7, before: 8 }));
  m.time(1e-30); // no time at all
  run(m);
  await until(() => expect(newest("result")).toEqual({ active: false }));
});

test.concurrent("the result stays through the replay and goes with the next attempt", slow, async ({ onTestFinished }) => {
  const { newest, see, run } = await start(onTestFinished);
  const m = begun();
  m.screen(SCREEN.play);
  await see(m, () => expect(newest("status")?.stage).toBe("playing"));
  await until(() => expect(newest("progress")).toBeDefined());
  m.time(8);
  await see(m, () => expect(newest("result")).toMatchObject({ active: true, time: 8 }));
  m.replay();
  run(m);
  await new Promise((r) => setTimeout(r, 600));
  expect(newest("result")).toMatchObject({ active: true, time: 8 });
  expect(newest("status").stage).toBe("finished");
  m.time(NEVER);
  await see(m, () => expect(newest("result")).toEqual({ active: false }));
  await until(() => expect(newest("status").stage).toBe("playing"));
});

test.concurrent("the next level takes over from the replay without the old one coming back", slow, async ({ onTestFinished }) => {
  const { newest, see, run, lines } = await start(onTestFinished);
  const m = begun();
  m.screen(SCREEN.play);
  await see(m, () => expect(newest("status")?.stage).toBe("playing"));
  await until(() => expect(newest("progress")).toBeDefined());
  m.time(8);
  await see(m, () => expect(newest("result")).toMatchObject({ active: true, time: 8 }));
  const from = lines.length;
  m.time(NEVER);
  m.leaving(true);
  run(m);
  await new Promise((r) => setTimeout(r, 500));
  expect(newest("result")).toMatchObject({ active: true, time: 8 });
  m.place(1, 0, 3);
  await see(m, () => expect(newest("place")).toMatchObject({ level: 3, deaths: 0 }));
  await until(() => expect(newest("result")).toEqual({ active: false }));
  expect(lines.slice(from).filter((l) => l.includes('"stage":"playing"')).length).toBeLessThanOrEqual(1);
});

test.concurrent("times that the game does not keep are not compared with the best one", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = begun();
  m.screen(SCREEN.play);
  await see(m, () => expect(newest("status")?.stage).toBe("playing"));
  await until(() => expect(newest("progress")).toBeDefined());
  const bare = { active: true, chapter: 1, world: 0, level: 2 };
  m.character(7);
  m.time(8);
  await see(m, () => expect(newest("result")).toEqual({ ...bare, time: 8 }));
  m.time(NEVER);
  await see(m, () => expect(newest("result")).toEqual({ active: false }));
  m.character(0);
  m.race(true);
  m.time(8.25);
  await see(m, () => expect(newest("result")).toEqual({ ...bare, time: 8.25 }));
  m.time(NEVER);
  await see(m, () => expect(newest("result")).toEqual({ active: false }));
  m.race(false);
  m.time(8.5);
  await see(m, () => expect(newest("result")).toEqual({ ...bare, time: 8.5, before: 9 }));
});

test.concurrent("a saved replay is not a level being played; the glitch pad and the way into a warp zone", slow, async ({ onTestFinished }) => {
  const { newest, see, run } = await start(onTestFinished);
  const m = begun();
  m.place(1, 0, 98);
  await see(m, () => expect(newest("place")).toEqual({ active: true, chapter: 1, world: 0, level: 98 }));
  m.screen(SCREEN.play);
  m.watching(true);
  await see(m, () => expect(newest("status").stage).toBe("menu"));
  await until(() => expect(newest("place")).toEqual({ active: false }));
  m.watching(false);
  m.place(1, 0, 11);
  await see(m, () => expect(newest("place")).toMatchObject({ level: 11, deaths: 0 }));
  m.place(1, 2, 11);
  run(m);
  await new Promise((r) => setTimeout(r, 500));
  expect(newest("place")).toMatchObject({ world: 0, level: 11 });
  m.place(1, 2, 0);
  await see(m, () => expect(newest("place")).toMatchObject({ world: 2, level: 0 }));
});

test.concurrent("on the level select a warp zone's sign is not the level of the same number", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = begun();
  m.place(1, 0, 4);
  m.sign(0, 3); // walked there from 1-5
  await see(m, () => expect(newest("place")).toEqual({ active: true, chapter: 1, world: 2, level: 0 }));
  m.place(1, 0, 0);
  m.sign(0, 3); // came out of the zone
  await new Promise((r) => setTimeout(r, 500));
  expect(newest("place")).toMatchObject({ world: 2, level: 0 });
  m.sign(3, 3);
  await see(m, () => expect(newest("place")).toEqual({ active: true, chapter: 1, world: 5, level: 0 }));
  m.place(1, 0, 3);
  await see(m, () => expect(newest("place")).toEqual({ active: true, chapter: 1, world: 0, level: 3 }));
  m.place(1, 1, 4);
  m.noSign();
  await see(m, () => expect(newest("place")).toEqual({ active: true, chapter: 1, world: 1, level: 4 }));
});

test.concurrent("a beaten warp zone has 5 s for each level in the save, which is no time", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = begun();
  for (const id of [40, 41, 42]) m.record(id, 2, 5);
  m.record(3, 2, 5);
  m.screen(SCREEN.play);
  m.place(1, 2, 0);
  await see(m, () => expect(newest("place")).toMatchObject({ world: 2, level: 0 }));
  await until(() => expect(newest("progress")).toBeDefined());
  expect(newest("progress").levels).toEqual(expect.arrayContaining([[3, 2, 5], [40, 2]])); // prettier-ignore
  m.time(7);
  await see(m, () => expect(newest("result")).toEqual({ active: true, chapter: 1, world: 2, level: 0, time: 7 }));
});

test.concurrent("what was before is left out when it is not known: a boss, and a save that cannot be read", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = begun();
  m.loaded(2);
  m.screen(SCREEN.play);
  await see(m, () => expect(newest("status").stage).toBe("playing"));
  await until(() => expect(newest("steps").progress).toBe("failed"));
  m.time(12);
  await see(m, () => expect(newest("result")).toEqual({ active: true, chapter: 1, world: 0, level: 2, time: 12 }));
  m.loaded(1);
  m.time(NEVER);
  m.place(1, 0, 99);
  await see(m, () => expect(newest("place").level).toBe(99));
  await until(() => expect(newest("progress")).toBeDefined());
  m.time(40);
  await see(m, () => expect(newest("result")).toEqual({ active: true, chapter: 1, world: 0, level: 99, time: 40 }));
});

test.concurrent("warp zones, The Kid's zone and a boss", slow, async ({ onTestFinished }) => {
  const { newest, see, run } = await start(onTestFinished);
  const m = begun();
  m.record(310, 2, 4);
  m.screen(SCREEN.play);
  m.place(5, 3, 0);
  await see(m, () => expect(newest("place")).toMatchObject({ chapter: 5, world: 3, level: 0 }));
  await until(() => expect(newest("progress")).toBeDefined());
  m.time(3.5);
  await see(m, () => expect(newest("result")).toMatchObject({ time: 3.5, before: 4 }));
  m.time(NEVER);
  m.place(1, 0, 99);
  await see(m, () => expect(newest("place")).toMatchObject({ chapter: 1, level: 99 }));
  m.place(1, 0, 57);
  await see(m, () => expect(newest("place")).toEqual({ active: false })); // nonsense is not told
  m.time(20);
  run(m);
  await new Promise((r) => setTimeout(r, 500));
  expect(newest("result")).toEqual({ active: false });
  m.place(1, 0, 4);
  m.deaths(4_000_000_000);
  await see(m, () => expect(newest("place")).toMatchObject({ active: true, level: 4 }));
  expect(newest("place").deaths).toBeUndefined();
});

test.concurrent("a save that makes no sense is refused, once in the log, and the last good one stays", slow, async ({ onTestFinished }) => {
  const { newest, see, log } = await start(onTestFinished);
  const m = begun();
  await see(m, () => expect(newest("progress")).toBeDefined());
  m.record(7, 2, Number.NaN);
  await see(m, () => expect(newest("steps").progress).toBe("failed"));
  await new Promise((r) => setTimeout(r, 2200));
  expect(log().match(/refused/g)).toHaveLength(1);
  expect(newest("progress").levels).toHaveLength(3);
  m.record(7, 2, 6);
  await see(m, () => expect(newest("progress").levels).toHaveLength(4));
  await until(() => expect(newest("steps").progress).toBe("ok"));
});

test.concurrent("records of other games in the save do no harm; an empty table is not a perfect one", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = begun();
  m.record(500, 2, -1);
  await see(m, () => expect(newest("progress")?.levels).toHaveLength(3));
  for (let i = 0; i < 313; i++) m.record(i, 0, 0);
  await see(m, () => expect(newest("steps").progress).toBe("failed"));
  expect(newest("progress").levels).toHaveLength(3);
});

test.concurrent("nothing is told before the save is loaded, and no pointers are followed that are none", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = begun();
  m.loaded(0);
  await see(m, () => expect(newest("status").stage).toBe("levels"));
  await new Promise((r) => setTimeout(r, 1300));
  expect(newest("progress")).toBeUndefined();
  m.screen(SCREEN.play);
  m.time(7);
  await see(m, () => expect(newest("place")).toMatchObject({ active: true, deaths: 0 }));
  expect(newest("result")).toEqual({ active: false }); // it was there before the player came
  m.pointers(0, 0);
  await see(m, () => expect(newest("status").stage).toBe("menu"));
  await until(() => expect(newest("place")).toEqual({ active: false }));
  m.pointers(0x66666660, 0x3000000);
  await see(m, () => expect(newest("status").stage).toBe("stopped"));
  await until(() => expect(newest("steps").note).toContain("could not be read"));
});

test.concurrent("closing the game starts anew; a new link hears everything again", slow, async ({ onTestFinished }) => {
  const { newest, see, quit, lines, hangUp, connections } = await start(onTestFinished);
  await see(begun(), () => expect(newest("progress")).toBeDefined());
  const at = lines.length;
  hangUp();
  await until(() => expect(connections()).toBe(2));
  await until(() => expect(lines.slice(at).some((l) => l.includes('"t":"progress"'))).toBe(true));
  const session = JSON.parse(lines.at(-1)!).session;
  quit();
  await until(() => expect(newest("status").stage).toBe("starting"));
  expect(JSON.parse(lines.at(-1)!).session).not.toBe(session);
});
