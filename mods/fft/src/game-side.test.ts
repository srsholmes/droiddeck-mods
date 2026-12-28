// The real reading code (game-src/*.c, built for this machine) against a made-up game and a stand-in for DroidDeck.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { buildNative, checkBuilt, checkPort, checkVersion, replaceFile, startHelper, until } from "@mods/cli/testing";
import { Memory, program } from "../game-src/test/memory.ts";
import { protocol } from "./protocol.ts";

/** What goes into the exe: not the tests, not the stand-in platform. */
const SHIPPED = /^(?!.*\/test\/).*\.[ch]$/;
const source = join(import.meta.dirname, "../game-src");
const shared = mkdtempSync(join(tmpdir(), "fftds-"));
let helperPath: string;

beforeAll(() => {
  helperPath = buildNative(
    ["game.c", "find.c"].map((f) => join(source, f)),
    ["-DSETTLE_MS=100u"],
  );
}, 60_000);
afterAll(() => rmSync(shared, { recursive: true, force: true }));

/** A helper of its own for every test, so they run side by side. */
async function start(onTestFinished: (fn: () => void) => void, { slowMs = 0, exe = program(), archives = false } = {}) {
  const work = mkdtempSync(join(shared, "game-"));
  const memory = join(work, "memory");
  writeFileSync(join(work, "FFT_enhanced.exe"), exe);
  if (archives) {
    mkdirSync(join(work, "data/enhanced"), { recursive: true });
    for (const name of ["0004.en.pac", "0008.pac"]) writeFileSync(join(work, "data/enhanced", name), "");
  }
  const helper = await startHelper({
    program: helperPath,
    args: (port) => [memory, work, work, String(port)],
    env: slowMs ? { SLOW_MS: String(slowMs) } : {},
    protocol,
  });
  onTestFinished(helper.stop);
  return {
    ...helper,
    /** The game runs with this in memory; calling again changes it, quit() ends it. */
    run: (m: Memory) => replaceFile(memory, m.file()),
    quit: () => rmSync(memory),
  };
}
const mod = join(import.meta.dirname, "..");
test("the shipped helper was built from this source", () => checkBuilt(mod, { folders: ["game-src"], shared: ["game-link/native"], only: SHIPPED }));
test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: "game-src/game.c", pattern: /#define EXPORTER "([^"]+)"/ });
  checkPort(mod, { file: "game-src/game.c", pattern: /\.port = (\d+)/ });
});

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

const fight = () =>
  new Memory()
    .member(0, { who: 1, job: 0x4a, level: 12, name: 1 })
    .unit(0, { enemy: true, hp: 118, maxHp: 164, sign: 4, ct: 30, wears: [0x90, 0xac, 0xd0, 0x13, 0x81] })
    .unit(1, { enemy: true, hp: 90, job: 0x5e, who: 0x82, gender: 0x20, sign: 6 })
    .unit(16, { who: 1, name: 1, hp: 200, sign: 0, ct: 5, acting: true })
    .unit(17, { guest: true, hp: 80, casting: [17, 3], next: true, status: [0, 0x20, 0, 0x08, 0x01] });

test.concurrent(
  "sends the token first, says where the game is, and beats when nothing happens",
  async ({ onTestFinished }) => {
    const { newest, lines, log } = await start(onTestFinished);
    await until(() => expect(newest("scene")).toEqual({ at: "launcher" }));
    expect(lines[0]).toBe("secret");
    expect(lines[1]).toContain('"t":"hello"');
    expect(newest("hello").archives).toBeUndefined();
    expect(newest("hello").missing).toEqual(["names", "portraits"]);
    await until(() => expect(lines.at(-1)).toContain('"t":"beat"'));
    expect(log()).not.toContain("secret");
  },
  10_000,
);

test.concurrent(
  "does not read a version it does not know",
  async ({ onTestFinished }) => {
    const { newest, run, log } = await start(onTestFinished);
    run(new Memory(0x12345678));
    await until(() => expect(newest("scene")).toEqual({ at: "unsupported" }));
    expect(newest("steps")).toMatchObject({ attached: "ok", build: "failed", party: "waiting", battle: "waiting" });
    expect(log()).toContain("find: roster, 1 time");
  },
  10_000,
);

for (const spoil of ["twice", "moved"] as const)
  test.concurrent(
    `does not read when a code pattern is ${spoil}`,
    async ({ onTestFinished }) => {
      const { newest, run, log } = await start(onTestFinished, { exe: program(spoil) });
      run(fight());
      await until(() => expect(newest("scene")).toEqual({ at: "unsupported" }));
      expect(log()).toContain("NOT as expected");
      expect(newest("battle")).toBeUndefined();
    },
    10_000,
  );

test.concurrent(
  "title, then the roster with jobs, JP and what is learned",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished, { archives: true });
    const m = new Memory();
    run(m);
    await until(() => expect(newest("scene")).toEqual({ at: "title" }));
    expect(newest("party")).toBeUndefined();
    run(
      m
        .gil(12345)
        .member(0, { who: 1, job: 0x4a, level: 12, sign: 9, name: 1, jobs: { 0: { jp: 120, total: 450, learned: 0x800020 } } })
        .member(3, { who: 0x82, job: 0x5e, gender: 0x20, level: 9, sign: 14 }),
    );
    await until(() => expect(newest("scene")).toEqual({ at: "world" }));
    const { gil, members } = newest("party");
    expect(gil).toBe(12345);
    expect(members[0]).toMatchObject({ place: 0, who: 1, job: 0x4a, gender: "male", sign: 9, level: 12, brave: 70, faith: 55, name: 1 });
    expect(members[0].jobs).toHaveLength(20);
    expect(members[0].jobs[0]).toEqual({ jp: 120, total: 450, learned: 0x800020 });
    expect(members[1]).toEqual({ place: 3, who: 0x82, job: 0x5e, gender: "monster", level: 9, brave: 70, faith: 55 });
    expect(newest("hello").archives).toBe(true);
  },
  15_000,
);

test.concurrent(
  "battle: who is there, who acts, spells, status; unknown things are left out",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    run(fight());
    await until(() => expect(newest("battle")?.active).toBe(true));
    const b = newest("battle");
    expect(b.acting).toBe(16);
    expect(b.units.map((u: any) => [u.slot, u.side, u.yours])).toEqual([
      [0, "enemy", false],
      [1, "enemy", false],
      [16, "ally", true],
      [17, "ally", false],
    ]);
    expect(b.units[0]).toMatchObject({ hp: 118, maxHp: 164, sign: 4, ct: 30, wears: [0x90, 0xac, 0xd0, 0x13, 0x81], status: [] });
    expect(b.units[0].name).toBeUndefined();
    expect(b.units[3]).toMatchObject({ next: true, casting: { ability: 17, ticks: 3 }, status: ["charging", "blind", "haste", "doom"] });
    await until(() => expect(newest("steps")).toMatchObject({ attached: "ok", build: "ok", battle: "ok" }));
  },
  15_000,
);

test.concurrent("units standing in a story scene are no battle until somebody gets a turn", async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  run(fight().unit(16, { who: 1, hp: 200 }));
  await until(() => expect(newest("scene")?.at).toBe("world"));
  await pause(1000);
  expect(newest("battle")?.active ?? false).toBe(false);
  expect(newest("scene").at).toBe("world");
  run(fight());
  await until(() => expect(newest("battle")?.active).toBe(true));
});

test.concurrent(
  "a battle ends when the game leaves the field, a side is down or the flag goes; a quiet scene is not the end",
  async ({ onTestFinished }) => {
    const { newest, run, log } = await start(onTestFinished);
    run(fight());
    await until(() => expect(newest("scene")?.at).toBe("battle"));
    run(fight().unit(16, { who: 1, hp: 200 }));
    await pause(11_000); // people talk: nobody has the turn and nothing moves
    expect(newest("battle").active).toBe(true);
    expect(newest("scene").at).toBe("battle");
    run(fight().left(3)); // won by the story's own goal: enemies stand, a turn mark is left
    await until(() => expect(newest("battle")).toEqual({ active: false }));
    expect(newest("scene").at).toBe("world");
    expect(log()).toContain("the game has left the battlefield");
    await pause(1500);
    expect(newest("battle").active).toBe(false);
    run(fight()); // the same fight again
    await until(() => expect(newest("battle").active).toBe(true));
    run(fight().unit(16, { who: 1, hp: 200 }).member(0, { who: 1, job: 0x4a, level: 13, name: 1 }));
    await until(() => expect(newest("battle")).toEqual({ active: false }));
    expect(log()).toContain("the experience is handed out");
    run(fight().unit(16, { who: 1, hp: 150, acting: true }).flag(1));
    await until(() => expect(newest("battle").active).toBe(true));
    run(fight().unit(16, { who: 1, hp: 150, acting: true }).flag(0));
    await until(() => expect(newest("battle")).toEqual({ active: false }));
    run(fight());
    await until(() => expect(newest("battle").active).toBe(true));
    run(
      fight()
        .unit(0, { enemy: true, hp: 0, maxHp: 164, status: [0x20] })
        .unit(1, { enemy: true, hp: 5, status: [0, 0x80] }),
    );
    await until(() => expect(newest("battle")).toEqual({ active: false }));
  },
  40_000,
);

test.concurrent(
  "values that make no sense are not shown",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    run(fight());
    await until(() => expect(newest("battle")?.active).toBe(true));
    run(fight().unit(0, { enemy: true, hp: 500, maxHp: 164 }));
    await pause(1200);
    expect(newest("battle").units[0].hp).toBe(118);
    run(fight().unit(0, { enemy: true, hp: 100, acting: true }));
    await pause(1200);
    expect(newest("battle").units[0].hp).toBe(118);
    // it stays like that: only that unit is left out
    run(fight().unit(0, { enemy: true, hp: 500, maxHp: 164 }).unit(1, { enemy: true, hp: 77 }));
    await until(() => expect(newest("battle").units.map((u: any) => u.slot)).toEqual([1, 16, 17]));
    expect(newest("battle").units[0].hp).toBe(77);
  },
  15_000,
);

test.concurrent(
  "a link that comes back gets everything again, and a game started anew is a new session",
  async ({ onTestFinished }) => {
    const h = await start(onTestFinished);
    h.run(fight());
    await until(() => expect(h.newest("battle")?.active).toBe(true));
    h.lines.length = 0;
    h.hangUp();
    await until(() => expect(h.newest("battle")?.active).toBe(true));
    expect(h.lines[0]).toBe("secret");
    expect(h.lines[1]).toContain('"t":"hello"');
    const session = JSON.parse(h.lines[1]!).session;
    h.quit();
    await until(() => expect(h.newest("scene")).toEqual({ at: "launcher" }));
    expect(JSON.parse(h.lines.at(-1)!).session).not.toBe(session);
  },
  20_000,
);

test.concurrent(
  "stops for good when reading takes too long or fails",
  async ({ onTestFinished }) => {
    const slow = await start(onTestFinished, { slowMs: 400 });
    slow.run(fight());
    await until(() => expect(slow.newest("scene")).toEqual({ at: "stopped" }), 25_000);
    expect(slow.newest("steps").note).toContain("too slow");
    const broken = await start(onTestFinished);
    const m = fight();
    m.forget("units");
    broken.run(m);
    await until(() => expect(broken.newest("scene")).toEqual({ at: "stopped" }));
    expect(broken.newest("steps").note).toContain("could not be read");
  },
  45_000,
);

const real = join(import.meta.dirname, "../game-files/FFT_enhanced.exe");
test.skipIf(!existsSync(real))(
  "the patterns fit the real program file, where there is a copy of it",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished, { exe: readFileSync(real) });
    run(fight());
    await until(() => expect(newest("battle")?.active).toBe(true));
  },
  15_000,
);
