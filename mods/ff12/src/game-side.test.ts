// The real reading code (game-src/*.c, built for this machine) against a made-up game and a stand-in for DroidDeck.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildNative, checkBuilt, checkPort, checkVersion, replaceFile, startHelper, until } from "@mods/cli/testing";
import { afterAll, beforeAll, expect, test } from "vitest";
import { Memory, ORIGIN, STAMP } from "../game-src/test/memory.ts";
import { protocol } from "./protocol.ts";

/** What goes into the exe: not the tests, not the stand-in platform. */
const SHIPPED = /^(?!.*\/test\/).*\.[ch]$/;
const mod = join(import.meta.dirname, "..");
const source = join(mod, "game-src");
const vbf = join(mod, "../../game-link/vbf");
const shared = mkdtempSync(join(tmpdir(), "ff12ds-"));
let helperPath: string;

beforeAll(() => {
  helperPath = buildNative(
    [...["game.c", "target.c", "pieces.c"].map((f) => join(source, f)), join(vbf, "vbf.c")],
    ["-DSETTLE_MS=100u", "-DSLOW_LOOK_MS=300u", "-DTABLE_MS=500u", "-DAWAY_MS=200u", `-I${vbf}`],
  );
}, 60_000);
afterAll(() => rmSync(shared, { recursive: true, force: true }));

/** A helper of its own for every test, so they run side by side. */
async function start(onTestFinished: (fn: () => void) => void, { slowMs = 0 } = {}) {
  const work = mkdtempSync(join(shared, "game-"));
  const memory = join(work, "memory");
  mkdirSync(join(work, "cache"));
  const helper = await startHelper({
    program: helperPath,
    args: (port) => [memory, work, work, String(port)],
    env: slowMs ? { SLOW_MS: String(slowMs) } : {},
    protocol,
  });
  onTestFinished(helper.stop);
  return {
    ...helper,
    work,
    /** The game runs with this in memory; calling again changes it, quit() ends it. */
    run: (m: Memory) => replaceFile(memory, m.file()),
    quit: () => rmSync(memory),
  };
}
const session = (line: string) => JSON.parse(line).session as string;
/** The topics of one save that were told since this line. */
const told = (lines: string[], from: number) => new Set(lines.slice(from).map((l) => JSON.parse(l).t as string));
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

test("the shipped helper was built from this source", () =>
  checkBuilt(mod, {
    folders: ["game-src"],
    shared: ["game-link/native", "game-link/vbf"],
    only: SHIPPED,
  }));
test("version and port are the same on both sides", () => {
  checkVersion(mod, {
    file: "game-src/game.c",
    pattern: /#define EXPORTER "([^"]+)"/,
  });
  checkPort(mod, { file: "game-src/game.c", pattern: /\.port = (\d+)/ });
});
test("the corrections made at the start fit together", () => {
  const program = join(shared, "fixes");
  execFileSync("cc", ["-Wall", "-Werror", "-o", program, join(source, "test/fixes.c")]);
  execFileSync(program);
});
test("the shipped helper writes to the game only from start.c", () => {
  const imports = readFileSync(join(mod, "game/x64/FF12DS/FF12DS.exe")).toString("latin1");
  expect(imports).toContain("ReadProcessMemory");
  for (const name of ["VirtualAllocEx", "CreateRemoteThread"]) expect(imports).not.toContain(name);
  const writes = (dir: string) =>
    readdirSync(dir).filter((f) => /\.[ch]$/.test(f) && /WriteProcessMemory|VirtualProtectEx|HELPER_WRITES *$/m.test(readFileSync(join(dir, f), "utf8")));
  expect(writes(source)).toEqual(["start.c"]);
  expect(readFileSync(join(source, "build.sh"), "utf8")).not.toContain("HELPER_WRITES");
});
test("the package brings every file the helper fills, empty", () => {
  const cache = join(mod, "game/x64/FF12DS/cache");
  const files = readdirSync(cache).sort();
  expect(files).toEqual(["core.bin", ...Array.from({ length: 64 }, (_, i) => `map${String(i).padStart(2, "0")}.bin`)].sort());
  for (const f of files) expect(statSync(join(cache, f)).size).toBe(0);
  const tracked = execFileSync("git", ["ls-files", "-s", "game"], {
    cwd: mod,
    encoding: "utf8",
  });
  expect(tracked.split("\n").filter((l) => /\.(bin|log)\t?$/.test(l) && !l.includes("e69de29bb2d1d6434b8b29ae775ad8c2e48c5391"))).toEqual([]);
});

const VAAN = {
  id: 0,
  hp: 88,
  maxHp: 120,
  mp: 9,
  maxMp: 30,
  level: 7,
  jobs: [3, 11],
  lp: 45,
  licences: [0, 9, 360],
  gear: [0x1001, 0xffff, 0x1090],
};
const FRAN = { id: 2, hp: 0, maxHp: 90, status: 1 };

test.concurrent("waits, then leaves an unknown version alone", async ({ onTestFinished }) => {
  const { newest, lines, run } = await start(onTestFinished);
  await until(() => expect(newest("scene")).toEqual({ at: "waiting" }));
  expect(lines[0]).toBe("secret");
  expect(lines[1]).toContain('"t":"hello"');
  const m = new Memory(STAMP + 1);
  m.play(300, [VAAN]);
  run(m);
  await until(() => expect(newest("scene")).toEqual({ at: "unsupported" }));
  expect(newest("steps")).toMatchObject({
    attached: "ok",
    build: "failed",
    save: "waiting",
  });
  for (const topic of ["party", "here", "build"]) expect(newest(topic)).toBeUndefined();
});

test.concurrent("title, then a save: where you are and who is with you", async ({ onTestFinished }) => {
  const { newest, lines, run } = await start(onTestFinished);
  const m = new Memory();
  run(m);
  await until(() => expect(newest("scene")).toEqual({ at: "title" }));
  m.play(
    300,
    [VAAN, FRAN],
    [
      { id: 4, level: 9 },
      { id: 5, joined: false },
    ],
    2,
  );
  m.stand(-60, 72.3);
  run(m);
  await until(() => expect(newest("scene")).toEqual({ at: "field" }));
  await until(() =>
    expect(newest("here")).toEqual({
      map: 300,
      slot: 5,
      x: -60,
      z: 72.3,
      ox: ORIGIN[0],
      oz: ORIGIN[1],
    }),
  );
  expect(newest("party").members).toEqual([
    {
      id: 0,
      field: true,
      level: 7,
      hp: 88,
      maxHp: 120,
      mp: 9,
      maxMp: 30,
      status: 0,
    },
    {
      id: 2,
      field: true,
      leader: true,
      level: 5,
      hp: 0,
      maxHp: 90,
      mp: 20,
      maxMp: 20,
      status: 1,
    },
    {
      id: 4,
      field: false,
      level: 9,
      hp: 100,
      maxHp: 100,
      mp: 20,
      maxMp: 20,
      status: 0,
    },
  ]);
  expect(newest("steps")).toMatchObject({
    attached: "ok",
    build: "ok",
    save: "ok",
    position: "ok",
  });
  const playing = session(lines.at(-1)!);
  m.title(true); // the old save is still in memory; only the area says where the game is
  run(m);
  await until(() => expect(newest("scene")).toEqual({ at: "title" }));
  await until(() => expect(session(lines.at(-1)!)).not.toBe(playing)); // so the page forgets the party of this save
  await pause(800);
  const title = session(lines.at(-1)!);
  expect(
    [
      ...told(
        lines,
        lines.findIndex((l) => l.includes(title)),
      ),
    ].filter((t) => !["hello", "steps", "scene", "art", "beat"].includes(t)),
  ).toEqual([]);
});

test.concurrent("numbers that make no sense are left out, and statuses change the most HP", async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const m = new Memory();
  m.play(300, [
    { id: 0, hp: 500, maxHp: 100 },
    { id: 1, hp: 150, maxHp: 100, status: 1 << 28 },
    { id: 3, hp: 40, maxHp: 100, status: 1 << 16 },
    { id: 4, level: 0, mp: 50, maxMp: 20 },
  ]);
  m.stand(1, 1, 0); // the game's own map is not working
  run(m);
  await until(() => expect(newest("party")?.members).toHaveLength(4));
  const [a, b, c, d] = newest("party").members;
  expect(a).toEqual({
    id: 0,
    field: true,
    leader: true,
    level: 5,
    mp: 20,
    maxMp: 20,
    status: 0,
  });
  expect([b.hp, b.maxHp, c.hp, c.maxHp]).toEqual([150, 200, 40, 40]);
  expect(d).toEqual({ id: 4, field: true, hp: 100, maxHp: 100, status: 0 });
  expect(newest("here")).toEqual({ map: 300, slot: 5 });
});

test.concurrent("explored ground: the save's record, and what is new in this area", async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const m = new Memory();
  m.play(300, [VAAN]);
  m.explored(5, [1, 2, 3]);
  m.explored(0x180, [0xff]);
  m.fresh([0x10, 0x20], 299); // still the last area's
  run(m);
  await until(() => expect(newest("seen")).toBeDefined());
  expect(newest("seen").areas).toEqual([
    [5, "010203".padEnd(64, "0")],
    [0x180, "ff".padEnd(64, "0")],
  ]);
  await pause(1600);
  expect(newest("fresh")).toBeUndefined();
  m.fresh([0x10, 0x20], 300);
  m.navi[0x200] = 0; // the game's own map is off
  run(m);
  await pause(1600);
  expect(newest("fresh")).toBeUndefined();
  expect(newest("here").x).toBeUndefined();
  m.fresh(Array(32).fill(0xff)); // on, but not filled yet
  run(m);
  await pause(1600);
  expect(newest("fresh")).toBeUndefined();
  m.fresh([0x10, 0x20, ...Array(30).fill(0)]);
  run(m);
  await until(() =>
    expect(newest("fresh")).toEqual({
      map: 300,
      width: 1024,
      height: 512,
      tiles: "1020".padEnd(64, "0"),
    }),
  );
  m.enter(-1);
  run(m);
  await pause(700);
  expect(newest("here").map).toBe(300); // loading: what is shown stays, but new ground may be another save's
  expect(newest("fresh")).toMatchObject({ map: 0, width: 0 });
  m.enter(301, null);
  run(m);
  await until(() => expect(newest("here")).toMatchObject({ map: 301 }));
  expect(newest("here").slot).toBeUndefined();
});

test.concurrent("a place is told only when it is this area's, and new ground only a second after that", async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const m = new Memory();
  m.play(300, [VAAN]);
  m.stand(-60, 72);
  m.fresh([1], 299);
  run(m);
  await until(() => expect(newest("here")).toEqual({ map: 300, slot: 5 }));
  await pause(1500); // much longer than the wait, which must not count from the change of area
  m.fresh([2], 300);
  run(m);
  const since = Date.now();
  await until(() => expect(newest("here")).toMatchObject({ x: -60, z: 72 }));
  await until(() => expect(newest("fresh")).toBeDefined());
  expect(Date.now() - since).toBeGreaterThan(900);
});

test.concurrent("new ground is told while more is found all the time", async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const m = new Memory();
  m.play(300, [VAAN]);
  const tiles = Array(32).fill(0) as number[];
  for (let i = 0; i < 12; i++) {
    tiles[i] = 1;
    m.fresh(tiles, 300);
    run(m);
    await pause(300); // more often than it is looked at
  }
  expect(newest("fresh").tiles).toMatch(/^01010101/);
});

test.concurrent("a link that was gone for a while starts from nothing", async ({ onTestFinished }) => {
  const { newest, lines, run, hangUp } = await start(onTestFinished);
  const m = new Memory();
  m.play(300, [VAAN]);
  run(m);
  await until(() => expect(newest("party")).toBeDefined());
  const before = session(lines.at(-1)!);
  hangUp();
  m.play(301, [FRAN]);
  run(m);
  await until(() => expect(newest("here").map).toBe(301));
  const after = lines.filter((l) => l !== "secret" && session(l) !== before);
  expect(after.length).toBeGreaterThan(0);
  expect(after.filter((l) => l.includes('"map":300') || (l.includes('"t":"party"') && l.includes('"id":0')))).toEqual([]);
});

test.concurrent("three looks that fail in a row end the reading", async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const m = new Memory();
  m.play(300, [VAAN]);
  run(m);
  await until(() => expect(newest("scene")).toEqual({ at: "field" }));
  run(m.without(0x2098e10)); // the handles are gone
  await until(() => expect(newest("scene")).toEqual({ at: "stopped" }));
  expect(newest("steps").note).toContain("could not be read");
});

test.concurrent("no record of explored ground when the game's pointer to it is another", async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const m = new Memory();
  m.play(300, [VAAN]);
  m.explored(5, [1]);
  m.seenAt(0);
  run(m);
  await until(() => expect(newest("quests")).toBeDefined());
  await pause(1500);
  expect(newest("seen")).toBeUndefined();
  expect(newest("steps").explored).toBe("waiting");
});

test.concurrent("story, hunts, gambits, licences and the bag", async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const m = new Memory();
  m.play(300, [VAAN]);
  m.story([2, 511], 0x8001, -1);
  m.quest(130, 10);
  m.quest(172, 15, 1);
  m.gambit(0, 1, 0, 0x6007, 0x96);
  m.gambit(0, 1, 11, 0x60b5, 0x52, false);
  m.save.writeUInt16LE((3 << 10) | 10, 0x4748);
  m.save.writeUInt16LE(1 << 4, 0x4f82);
  m.licences([
    [10, 1, 0, 0x1001, 0x1002],
    [50, 19, 2],
  ]);
  run(m);
  await until(() =>
    expect(newest("licences")).toEqual({
      nodes: [
        [10, 1, 0, 0x1001, 0x1002],
        [50, 19, 2],
      ],
    }),
  );
  const { flags, scenario, exit } = newest("story");
  expect([scenario, exit, flags.slice(0, 2), flags.slice(-2)]).toEqual([0x8001, -1, "04", "80"]);
  const { listed, first, stages } = newest("quests");
  expect([first, listed.slice(32, 34), listed.slice(42, 44), stages.slice(4, 6), stages.slice(-2)]).toEqual([128, "04", "10", "0a", "0f"]);
  const [vaan, ashe] = newest("gambits").members;
  expect(vaan.active).toBe(1);
  expect(vaan.sets.map((s: { lines: unknown[] }) => s.lines)).toEqual([
    [],
    [
      { slot: 0, on: true, when: 0x6007, act: 0x96 },
      { slot: 11, on: false, when: 0x60b5, act: 0x52 },
    ],
    [],
  ]);
  expect(ashe.sets[0].lines).toEqual([]);
  const { members, items, keys } = newest("build");
  expect(members).toHaveLength(7);
  expect(members[0]).toMatchObject({
    joined: true,
    jobs: [3, 11],
    lp: 45,
    gear: [0x1001, null, 0x1090, null, null],
  });
  expect([members[0].licences.slice(0, 4), members[0].licences.slice(90, 92), members[1].jobs]).toEqual(["0102", "01", []]);
  expect([items[0], items[1], keys]).toEqual([7, 0, "0000100000000000"]);
});

test.concurrent("a change that is there for one look only is not told", async ({ onTestFinished }) => {
  const { newest, lines, run } = await start(onTestFinished);
  const m = new Memory();
  m.play(300, [VAAN]);
  run(m);
  await until(() => expect(newest("build")?.members[0].lp).toBe(45));
  // half a second between looks: each value is there for one of them at most
  for (let lp = 100; lp < 112; lp++) {
    m.person({ ...VAAN, lp });
    run(m);
    await pause(300);
  }
  await until(() => expect(newest("build").members[0].lp).toBe(111));
  expect(lines.filter((l) => l.includes('"t":"build"') && !l.includes('"lp":45') && !l.includes('"lp":111')).length).toBeLessThanOrEqual(1);
});

test.concurrent("whom the party aims at, the leader's first; not one who is gone", async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const m = new Memory();
  const people = [0, 1, 2, 3].map((id) => ({ id }));
  const foes = [
    { hp: 300, maxHp: 400, weak: 5, level: 12 },
    { hp: 10, maxHp: 10 },
    { hp: 0, maxHp: 50 },
  ];
  m.play(300, people, [], 3);
  m.aims(
    [
      { by: 0, at: 0 },
      { by: 2, at: 0 },
      { by: 3, at: 1 },
      { by: 1, at: 2 },
    ],
    foes,
  );
  run(m);
  await until(() => expect(newest("target")?.foes).toHaveLength(2));
  await until(() => expect(newest("target").foes[1]?.by).toEqual([0, 2]));
  expect(newest("target").foes).toEqual([
    {
      handle: 0x310001,
      hp: 10,
      maxHp: 10,
      level: 7,
      weak: 0,
      absorb: 0,
      half: 0,
      immune: 0,
      by: [3],
    },
    {
      handle: 0x310000,
      hp: 300,
      maxHp: 400,
      level: 12,
      weak: 5,
      absorb: 0,
      half: 0,
      immune: 0,
      by: [0, 2],
    },
  ]);
  const gone = new Memory();
  gone.play(300, people, [], 3);
  gone.aims([{ by: 0, at: 0 }], foes, { stale: true });
  run(gone);
  await until(() => expect(newest("target").foes).toEqual([]));
});

test.concurrent("a target stays while actors come and go, and is gone when nobody aims or an area loads", async ({ onTestFinished }) => {
  const { newest, lines, run } = await start(onTestFinished);
  const m = new Memory();
  m.play(300, [{ id: 0 }]);
  m.aims([{ by: 0, at: 0 }], [{ hp: 5, maxHp: 9 }], { people: [0], twice: 0 }); // the second record comes later in the pool: the first counts
  run(m);
  await until(() => expect(newest("target")?.foes).toHaveLength(1));
  const from = lines.length;
  await pause(1500);
  m.actors.writeInt32LE(58, 0x18);
  run(m);
  await pause(700);
  m.actors.writeInt32LE(60, 0x18);
  run(m);
  await pause(1200);
  expect(lines.slice(from).filter((l) => l.includes('"foes":[]'))).toEqual([]);
  m.targeting[0] = 0;
  run(m);
  await until(() => expect(newest("target").foes).toEqual([]));
  m.targeting[0] = 0x10;
  run(m);
  await until(() => expect(newest("target").foes).toHaveLength(1));
  m.enter(-1);
  run(m);
  await until(() => expect(newest("target").foes).toEqual([]));
});

test.concurrent("someone without MP has none", async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const m = new Memory();
  m.play(300, [{ id: 0, mp: 0, maxMp: 40 }]);
  m.save[8 + 0x6c] = 0x80;
  run(m);
  await until(() => expect(newest("party")?.members[0]).toMatchObject({ mp: 0, maxMp: 0 }));
});

test.concurrent(
  "stays within its budget, and stops when reading is slow",
  async ({ onTestFinished }) => {
    const { newest, run, log } = await start(onTestFinished, { slowMs: 60 });
    const m = new Memory();
    m.play(300, [VAAN]);
    run(m);
    await until(() => expect(newest("scene")).toEqual({ at: "stopped" }), 25_000);
    expect(newest("steps").note).toContain("too slow");
    expect(log()).toContain("stopped reading");
  },
  30_000,
);

test.concurrent("a game that is closed and started again is a new session", async ({ onTestFinished }) => {
  const { newest, lines, run, quit } = await start(onTestFinished);
  const m = new Memory();
  m.play(300, [VAAN]);
  run(m);
  await until(() => expect(newest("scene")).toEqual({ at: "field" }));
  const first = session(lines.at(-1)!);
  quit();
  await until(() => expect(newest("scene")).toEqual({ at: "waiting" }));
  expect(session(lines.at(-1)!)).not.toBe(first);
  run(m);
  await until(() => expect(newest("scene")).toEqual({ at: "field" }));
});

test.concurrent("copies names and maps from the archive above the game's folder", async ({ onTestFinished }) => {
  const { archive } = await import("../../../game-link/vbf/test/archive.ts");
  const { newest, run, work } = await start(onTestFinished);
  for (const f of ["core", "map07"]) writeFileSync(join(work, `cache/${f}.bin`), "");
  // the helper takes <game folder>/../FFXII_TZA.vbf; all the games of this file share that folder, so only this test writes it
  const world = "ps2data/image/ff12/myoshiok/us/worldmap/menumap_";
  writeFileSync(
    join(shared, "FFXII_TZA.vbf"),
    archive({
      [`${world}sub07.bin`]: Buffer.from("made up"),
      "ps2data/image/ff12/in/bin/navimapdata.bin": Buffer.from("NAV"),
    }),
  );
  const m = new Memory();
  m.play(300, [VAAN]);
  run(m);
  await until(() => expect(newest("art").ready).toEqual(["core", "map07"]));
  expect(newest("art").missing).toContain("battle");
  expect(newest("art").missing).not.toContain("nav");
});
