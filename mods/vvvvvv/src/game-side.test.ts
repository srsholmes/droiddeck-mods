// The real reading code (game-src/, built for this machine) against a made-up game and a stand-in for DroidDeck.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { buildNative, checkBuilt, checkPort, checkVersion, replaceFile, startHelper, until } from "@mods/cli/testing";
import { Memory, STATE } from "../game-src/test/memory.ts";
import { AT, program as exe } from "../game-src/test/program.ts";
import { protocol } from "./protocol.ts";

const mod = join(import.meta.dirname, "..");
const shared = mkdtempSync(join(tmpdir(), "vvvvvvds-"));
let program: string;
beforeAll(
  () =>
    void (program = buildNative(
      ["game.c", "find.c"].map((f) => join(mod, "game-src", f)),
      ["-DSETTLE_MS=100u"],
    )),
  60_000,
);
afterAll(() => rmSync(shared, { recursive: true, force: true }));

test("the shipped helper was built from this source", () =>
  checkBuilt(mod, { folders: ["game-src"], shared: ["game-link/native"], only: /^(?!.*\/test\/).*\.[ch]$/ }));
test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: "game-src/game.c", pattern: /#define EXPORTER "([^"]+)"/ });
  checkPort(mod, { file: "game-src/game.c", pattern: /\.port = (\d+)/ });
});

/** A helper of its own for every test, so they run side by side. */
async function start(onTestFinished: (fn: () => void) => void, file: Uint8Array | null = exe()) {
  const work = mkdtempSync(join(shared, "game-"));
  mkdirSync(join(work, "own"));
  if (file) writeFileSync(join(work, "VVVVVV.exe"), file);
  const memory = join(work, "memory");
  const helper = await startHelper({ program, args: (port) => [memory, work, join(work, "own"), String(port)], protocol });
  onTestFinished(helper.stop);
  const run = (m: Memory) => replaceFile(memory, m.file());
  return {
    ...helper,
    run,
    quit: () => rmSync(memory),
    /** Runs the game with this memory until the check holds. */
    see: (m: Memory, check: () => void) => (run(m), until(check)),
    all: (topic: string) =>
      helper.lines
        .slice(1)
        .map((l) => JSON.parse(l))
        .filter((l) => l.t === topic),
  };
}
const slow = { timeout: 25_000 };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

test.concurrent("token first, then hello; beats while nothing happens", slow, async ({ onTestFinished }) => {
  const { newest, lines, log } = await start(onTestFinished);
  await until(() => expect(newest("status")).toEqual({ stage: "starting" }));
  expect(lines[0]).toBe("secret");
  expect(lines[1]).toContain('"t":"hello"');
  await until(() => expect(lines.at(-1)).toContain('"t":"beat"'));
  expect(log()).not.toContain("secret");
});

test.concurrent("a game in play: the room, Viridian, the numbers and the map", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = new Memory();
  m.time(1, 2, 3);
  m.deaths(87);
  m.game.writeInt32LE(1200, 1052);
  m.game.set([1, 0, 1, 0, 0, 0], 710);
  m.string(m.game, 1056, "Short Name"); // short enough to be kept in the object
  m.game.writeInt32LE(12, 1084);
  m.obj.set([1, 0, 1], 136);
  m.map[8004 + 4 * 20 + 14] = 1;
  m.map.writeInt32LE(5, 4 + 4 * (4 * 20 + 14));
  m.map[8584] = 1;
  await see(m, () => expect(newest("place")).toEqual({ active: true, at: [14, 4], name: "First Place" }));
  expect(newest("hello").game).toBe("2.4.4");
  expect(newest("steps")).toMatchObject({ attached: "ok", build: "ok", data: "ok" });
  expect(newest("status")).toEqual({ stage: "playing", mode: "story" });
  expect(newest("me")).toEqual({ x: 0.5, y: 0.5, flipped: false });
  expect(newest("clock")).toEqual({ seconds: 3723 });
  expect(newest("run")).toEqual({
    deaths: 87,
    flips: 1200,
    crew: [true, false, true, false, false, false],
    trinkets: [0, 2],
    hardest: { deaths: 12, name: "Short Name" },
  });
  const { seen, ...rest } = newest("map");
  expect(seen.indexOf("1")).toBe(94);
  expect(seen.lastIndexOf("1")).toBe(94);
  expect(rest).toEqual({
    teleporters: [
      [4, 15],
      [12, 9],
    ],
    trinkets: [
      [15, 13],
      [6, 3],
      [11, 12],
    ],
    shows: { teleporters: true, targets: false, trinkets: false },
  });
  expect(newest("deaths")).toEqual({ rooms: [[94, 5]] });
  expect(newest("trial")).toEqual({ active: false });
  // the longer text of the hardest room is kept outside of the object
  m.string(m.game, 1056, "It's a Longer Name in Here");
  m.game.writeInt32LE(1, 188);
  m.game.writeInt32LE(30, 920);
  m.viridian(148, 108, true); // dying, the game hides Viridian again and again
  await see(m, () => expect(newest("run").hardest.name).toBe("It's a Longer Name in Here"));
  await until(() => expect(newest("me")).toMatchObject({ x: 0.5, y: 0.5, flipped: true, dead: true }));
});

test.concurrent("a new room is told with its own name, never with the last one's", slow, async ({ onTestFinished }) => {
  const { newest, see, run, all } = await start(onTestFinished);
  const m = new Memory();
  await see(m, () => expect(newest("place").name).toBe("First Place"));
  // each time the game has moved on for a moment before the name has; looks are 250 ms apart, so some fall in between
  for (let x = 109; x <= 115; x++) {
    m.room(x, 104);
    run(m);
    await wait(150);
    m.text(0, `Room ${x}`);
    await see(m, () => expect(newest("place").name).toBe(`Room ${x}`));
  }
  for (const p of all("place")) if (p.at && p.at[0] !== 14) expect(p.name).toBe(`Room ${p.at[0] + 100}`);
  m.text(0, "Next Door");
  await see(m, () => expect(newest("place")).toEqual({ active: true, at: [15, 4], name: "Next Door" }));
  m.text(200, "Somewhere Without a Name"); // the game shows the hidden name first
  await see(m, () => expect(newest("place").name).toBe("Somewhere Without a Name"));
});

test.concurrent("names of player-made levels: whole characters only, an end to their length, their title", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = new Memory();
  m.map[8506] = 1;
  m.map[8507] = 1;
  m.string(m.game, 2516, 'My "own" level, a long one');
  m.text(0, Uint8Array.from([0x4e, 0xc3, 0xa9, 0xff, 0x01, 0xe2, 0x82, 0x21])); // "Né", two bad bytes, half a character, "!"
  await see(m, () => expect(newest("place")).toEqual({ active: true, name: "Né!", level: 'My "own" level, a long one' }));
  expect(newest("status").mode).toBe("level");
  expect(newest("map")).toBeUndefined();
  m.text(0, "é".repeat(100));
  await see(m, () => expect(newest("place").name).toBe("é".repeat(60)));
  m.map[8507] = 0; // tried out in the editor: the title is another level's
  await see(m, () => expect(newest("place").level).toBeUndefined());
  m.state(STATE.ending);
  await see(m, () => expect(newest("status")).toEqual({ stage: "complete", mode: "level" }));
});

test.concurrent("title, play, map, options in play, back to the title: nothing of the old game is taken for a new one", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = new Memory();
  m.save(16, 600, 3, [1, 1, 0, 0, 0, 0]);
  m.state(STATE.title);
  await see(m, () => expect(newest("status")).toEqual({ stage: "menu" }));
  await until(() => expect(newest("saves")).toEqual({ auto: { seconds: 600, trinkets: 3, crew: [true, true, false, false, false, false] } }));
  expect(newest("place")).toEqual({ active: false });
  expect(newest("run")).toBeUndefined();
  m.state(STATE.play);
  await see(m, () => expect(newest("place").active).toBe(true));
  for (const [state, ingame] of [
    [STATE.map, false],
    [STATE.title, true],
    [STATE.teleporter, false],
  ] as const) {
    m.state(state, ingame);
    await see(m, () => expect(newest("status").stage).toBe("paused"));
    expect(newest("place").active).toBe(true);
    m.state(STATE.play);
    await see(m, () => expect(newest("status").stage).toBe("playing"));
  }
  m.state(STATE.title, true);
  m.game[2743] = 1; // the options of the level editor
  await see(m, () => expect(newest("status").stage).toBe("menu"));
  m.game[2743] = 0;
  m.state(STATE.ending);
  await see(m, () => expect(newest("status")).toEqual({ stage: "complete" }));
  m.state(STATE.title);
  await see(m, () => expect(newest("status").stage).toBe("menu"));
  expect(newest("place")).toEqual({ active: false });
});

test.concurrent("the tower, the final level, a time trial and the other ways to play", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const m = new Memory();
  m.room(109, 109);
  m.map[8448] = 1;
  m.viridian(148, 2788);
  await see(m, () => expect(newest("me")).toMatchObject({ x: 0.5, y: 0.5 }));
  await until(() => expect(newest("place").at).toEqual([9, 9]));
  m.map[8448] = 0;
  m.map[8504] = 1;
  m.room(46, 54);
  await see(m, () => expect(newest("place")).toEqual({ active: true, final: true, name: "First Place" }));
  m.map[8504] = 0;
  m.room(114, 104);
  m.game[613] = 1;
  m.game.writeInt32LE(75, 628);
  m.game.writeInt32LE(2, 620);
  m.game.writeInt32LE(100, 616);
  await see(m, () => expect(newest("trial")).toEqual({ active: true, par: 75, trinkets: 2, late: false, ready: true }));
  await until(() => expect(newest("status").mode).toBe("trial"));
  m.game[614] = 1;
  m.game.writeInt32LE(0, 616);
  await see(m, () => expect(newest("trial")).toMatchObject({ late: true, ready: false }));
  m.game[613] = 0;
  for (const [at, mode] of [
    [556, "nodeath"],
    [709, "replay"],
    [708, "lab"],
  ] as const) {
    m.game[at] = 1;
    await see(m, () => expect(newest("status").mode).toBe(mode));
    m.game[at] = 0;
  }
});

test.concurrent("numbers that make no sense are refused, once in the log, and the last good ones stay", slow, async ({ onTestFinished }) => {
  const { newest, see, run, log } = await start(onTestFinished);
  const m = new Memory();
  m.deaths(4);
  await see(m, () => expect(newest("run")?.deaths).toBe(4));
  m.deaths(-5);
  m.map[8004] = 77;
  run(m);
  await wait(2500);
  expect(log().match(/refused: deaths -5/g)).toHaveLength(1);
  expect(log().match(/refused: a room's mark 77/g)).toHaveLength(1);
  expect(newest("run").deaths).toBe(4);
  m.deaths(5);
  m.map[8004] = 1;
  await see(m, () => expect(newest("run").deaths).toBe(5));
  await until(() => expect(newest("map").seen[0]).toBe("1"));
  m.list(8552, 0, [[25, 3]]);
  await see(m, () => expect(log()).toContain("refused: the list of teleporters or trinkets"));
  expect(newest("map").teleporters).toHaveLength(2);
});

test.concurrent("the game object is found wherever it is, by its own mark", slow, async ({ onTestFinished }) => {
  const { newest, see, log } = await start(onTestFinished);
  const m = new Memory();
  m.gameAt = AT.elsewhere;
  await see(m, () => expect(newest("place")).toMatchObject({ active: true }));
  expect(log()).toContain("not right before the map");
});

test.concurrent("without the mark nothing is read", { timeout: 40_000 }, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const m = new Memory();
  m.game.fill(0, 0, 16);
  run(m);
  await until(() => expect(newest("status")).toEqual({ stage: "stopped" }), 30_000);
  expect(newest("steps")).toMatchObject({ build: "ok", data: "failed" });
  expect(newest("run")).toBeUndefined();
});

test.concurrent.for([
  ["another order of its numbers", exe({ moved: { hours: 4 } }), "another order"],
  ["fields of the map that do not agree", exe({ moved: { worldmap: 4, finalmode: 8, showtargets: 12 } }), "map was not found"],
  ["things that do not agree", exe({ moved: { flags: 4 } }), "map was not found"],
  ["fields it does not name", exe({ without: ["worldmap", "finalmode", "showtargets"] }), "map was not found"],
  ["64 bit", exe({ machine: 0x8664 }), "not the 32-bit one"],
  ["a cut-off program", exe().subarray(0, 0x900), "cut off"],
  ["no program at all", null, "could not be read from disk"],
  ["something else", Buffer.alloc(5000, 7), "not a Windows program"],
] as const)("a build that is not read: %s", slow, async ([, file, why], { onTestFinished }) => {
  const { newest, see } = await start(onTestFinished, file);
  await see(new Memory(), () => expect(newest("status")).toEqual({ stage: "unsupported" }));
  expect(newest("steps")).toMatchObject({ attached: "ok", build: "failed", data: "waiting" });
  expect(newest("steps").note).toContain(why);
  expect(newest("run")).toBeUndefined();
});
test.concurrent("two fields of the map may be missing, and a later version with the same order is read", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished, exe({ without: ["worldmap", "finalmode"], version: "v2.4.5" }));
  await see(new Memory(), () => expect(newest("place")).toMatchObject({ active: true }));
  expect(newest("hello").game).toBe("2.4.5");
});

test.concurrent("closing the game starts anew; a new link hears everything again", slow, async ({ onTestFinished }) => {
  const { newest, see, quit, lines, hangUp, connections } = await start(onTestFinished);
  await see(new Memory(), () => expect(newest("place")).toMatchObject({ active: true }));
  const at = lines.length;
  hangUp();
  await until(() => expect(connections()).toBe(2));
  await until(() => expect(lines.slice(at).filter((l) => /"t":"(hello|run|map|place)"/.test(l)).length).toBeGreaterThanOrEqual(4));
  expect(lines[at]).toBe("secret");
  const session = JSON.parse(lines.at(-1)!).session;
  quit();
  await until(() => expect(newest("status")).toEqual({ stage: "starting" }));
  expect(JSON.parse(lines.at(-1)!).session).not.toBe(session);
  const again = lines.length;
  hangUp();
  await until(() => expect(connections()).toBe(3));
  await until(() => expect(lines.slice(again).join()).toContain('"t":"status"'));
  expect(lines.slice(again).filter((l) => /"t":"(run|me|clock|map|deaths|saves)"/.test(l))).toEqual([]);
  await see(new Memory(), () => expect(newest("status")).toEqual({ stage: "playing", mode: "story" }));
});
