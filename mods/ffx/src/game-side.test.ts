// The real reading code (game-src/*.c, built for this machine) against a made-up game and a stand-in for DroidDeck.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStore, type DroidDeckBridge } from "@mods/kit";
import { afterAll, beforeAll, expect, test } from "vitest";
import { buildNative, checkBuilt, checkPort, checkVersion, replaceFile, startHelper, until } from "@mods/cli/testing";
import { archive } from "../game-src/test/archive.ts";
import { changed, GAME, Memory } from "../game-src/test/memory.ts";
import { readPack } from "./logic/pack.ts";
import { protocol, SWITCHES } from "./protocol.ts";

/** What goes into the exe: not the tests, not the stand-in platform. */
const SHIPPED = /^(?!.*\/test\/).*\.[ch]$/;
const source = join(import.meta.dirname, "../game-src");
const shared = mkdtempSync(join(tmpdir(), "ffxds-"));
let helperPath: string;

beforeAll(() => {
  helperPath = buildNative(
    ["game.c", "art.c", "boost.c"].map((f) => join(source, f)),
    ["-DSETTLE_MS=100u", "-DHELPER_WRITES", "-DHELPER_STARTER"],
  );
}, 60_000);
afterAll(() => rmSync(shared, { recursive: true, force: true }));

/** A helper of its own for every test, so they run side by side. */
async function start(onTestFinished: (fn: () => void) => void, { slowMs = 0, refuse = false, token = "secret" } = {}) {
  const work = mkdtempSync(join(shared, "game-"));
  const memory = join(work, "memory");
  const helper = await startHelper({
    program: helperPath,
    args: (port) => [memory, work, work, String(port)],
    env: { DROIDDECK_COMPANION_TOKEN: token, MODULES: "FFX.exe=e00000", ...(slowMs && { SLOW_MS: String(slowMs) }) },
    protocol,
    refuse,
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

const mod = join(import.meta.dirname, "..");
test("the shipped helper was built from this source", () => checkBuilt(mod, { folders: ["game-src"], shared: ["game-link/native"], only: SHIPPED }));
test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: "game-src/game.c", pattern: /#define EXPORTER "([^"]+)"/ });
  checkPort(mod, { file: "game-src/game.c", pattern: /\.port = (\d+)/ });
});

const PARTY = [
  { slot: 0, name: "Tidus", hp: 520, mp: 12 },
  { slot: 5, name: "Lulu", hp: 380, mp: 92, spells: [65, 67, 71] },
];

test.concurrent(
  "sends the token first, says where the game is, and beats when nothing happens",
  async ({ onTestFinished }) => {
    const { newest, lines, log } = await start(onTestFinished);
    await until(() => expect(newest("scene")).toEqual({ at: "launcher" }));
    expect(lines[0]).toBe("secret");
    expect(lines[1]).toContain('"t":"hello"');
    await until(() => expect(lines.at(-1)).toContain('"t":"beat"'));
    expect(log()).not.toContain("secret");
  },
  10_000,
);

test.concurrent(
  "does not read a version it does not know, also when only its size differs",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory({ ...GAME, size: GAME.size + 0x1000 });
    m.field(241, "Macalania Woods", PARTY);
    run(m);
    await until(() => expect(newest("scene")).toEqual({ at: "unsupported" }));
    expect(newest("steps")).toMatchObject({ attached: "ok", build: "failed", save: "waiting", battle: "waiting", map: "waiting" });
    for (const topic of ["party", "map", "battle"]) expect(newest(topic)).toBeUndefined();
  },
  10_000,
);

test.concurrent(
  "title, field with its map and chest, then opened",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.title();
    run(m);
    await until(() => expect(newest("scene")).toEqual({ at: "title" }));
    m.field(241, "Macalania Woods", PARTY);
    m.map(false);
    run(m);
    await until(() => expect(newest("chests")?.list).toHaveLength(1));
    expect(newest("scene")).toEqual({ at: "field", room: 241, story: 1000, area: "Macalania Woods" });
    expect(newest("party").members).toEqual([
      { slot: 0, name: "Tidus", front: true, hp: 520, maxHp: 520, mp: 12, maxMp: 12, spells: [] },
      { slot: 5, name: "Lulu", front: true, hp: 380, maxHp: 380, mp: 92, maxMp: 92, spells: [65, 67, 71] },
    ]);
    expect(newest("map")).toEqual({ ready: true, room: 241, angle: 0.5, points: [-100, -100, 100, -100, 100, 100, -100, 100], triangles: [0, 1, 2, 0, 2, 3] });
    expect(newest("here").room).toBe(241);
    expect(newest("here").marks).toEqual([
      { kind: "you", who: 0, x: -80, z: -80, face: 0 },
      { kind: "goal", x: 80, z: 80 },
    ]);
    expect(newest("chests").list).toEqual([{ kind: "chest", x: 50.3, z: 0, holds: [{ id: 42, got: false }] }]);
    expect(newest("steps")).toMatchObject({ attached: "ok", build: "ok", save: "ok", map: "ok", battle: "waiting" });
    m.map(true);
    run(m);
    await until(() => expect(newest("chests").list[0].holds).toEqual([{ id: 42, got: true }]));
  },
  20_000,
);

test.concurrent(
  "the pink X is a spot, green is a way out, other marks are neither",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.field(64, "Underwater Ruins", PARTY);
    for (const [own, kind] of [
      [0x80021005, "spot"],
      [0x80000102, "exit"],
      [0x80010002, "exit"],
      [0x80001005, "spot"],
      [0x80000603, "other"],
    ] as const) {
      m.map(false, 1, "at once", own);
      run(m);
      await until(() => expect(newest("here")?.marks[1]).toEqual({ kind, x: 80, z: 80 }));
    }
  },
  20_000,
);

for (const [marks, more] of [
  ["a whole byte", {}],
  ["a byte before", {}],
  ["one of two", { oneOf: true }],
] as const)
  test.concurrent(
    `a chest that remembers with ${marks} is found, closed and opened`,
    async ({ onTestFinished }) => {
      const { newest, run } = await start(onTestFinished);
      const m = new Memory();
      m.field(241, "Macalania Woods", PARTY);
      m.map(false, 1, marks);
      run(m);
      await until(() => expect(newest("chests")?.list).toEqual([{ kind: "chest", x: 50.3, z: 0, holds: [{ id: 42, got: false, ...more }] }]));
      m.map(true, 1, marks);
      run(m);
      await until(() => expect(newest("chests").list[0].holds).toEqual([{ id: 42, got: true, ...more }]));
    },
    20_000,
  );

test.concurrent(
  "a treasure whose mark is not sure is left out",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.map(false, 1, "a mark nobody looks at");
    run(m);
    await until(() => expect(newest("chests")).toEqual({ room: 241, list: [] }));
  },
  20_000,
);

test.concurrent(
  "battle: who is there, weaknesses, turns and the target; hidden parts are left out",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.battle(
      [
        { slot: 0, hp: 400, maxHp: 520, mp: 12 },
        { slot: 5, hp: 380, maxHp: 380, mp: 88 },
      ],
      [
        { slot: 0, name: "Blue Element", hp: 1500, maxHp: 1500, elements: [8, 0, 3, 4] },
        { slot: 1, name: "Arm", hp: 10, maxHp: 10, hidden: true },
      ],
      [0, 5, 20, 0],
      0,
    );
    run(m);
    await until(() => expect(newest("battle")?.active).toBe(true));
    const b = newest("battle");
    expect(b.enemies).toEqual([
      {
        slot: 0,
        name: "Blue Element",
        hp: 1500,
        maxHp: 1500,
        absorbs: ["water"],
        immune: [],
        resists: ["fire", "ice"],
        weak: ["thunder"],
        scanned: false,
        status: [],
      },
    ]);
    expect(b.turns.map((t: { side: string; slot: number }) => `${t.side}${t.slot}`)).toEqual(["party0", "party5", "enemy0", "party0"]);
    expect(b.aim).toBe(0);
    expect(newest("scene").at).toBe("battle");
  },
  20_000,
);

test.concurrent(
  "an impossible battle is reported, not shown",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.battle([{ slot: 0, hp: 9999, maxHp: 520 }], [], [0]);
    run(m);
    await until(() => expect(newest("steps")).toMatchObject({ save: "ok", battle: "failed" }));
    expect(newest("battle")).toEqual({ active: false });
  },
  10_000,
);

test.concurrent(
  "a broken map is given up after three tries and the rest goes on",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.map(false);
    m.forget(0x23003000 + 0); // the mesh is gone
    m.region(0x23003000, 0x20).writeUInt32LE(0x7fffffff, 8);
    run(m);
    await until(() => expect(newest("steps")).toMatchObject({ save: "ok", map: "failed" }));
    expect(newest("map")).toEqual({ ready: false, room: 241 });
  },
  15_000,
);

test.concurrent(
  "unreadable memory stops the reading and says so",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.forget(0x00e00000 + 0x0112a8e0 - 0x00400000);
    run(m);
    await until(() => expect(newest("scene")).toEqual({ at: "stopped" }));
    expect(newest("steps").note).toMatch(/could not be read/);
  },
  10_000,
);

test.concurrent(
  "after a lost link everything current is sent again, token first",
  async ({ onTestFinished }) => {
    const { newest, run, lines, hangUp } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.map(false);
    run(m);
    await until(() => expect(newest("here")).toBeDefined());
    lines.length = 0;
    hangUp();
    await until(() => expect(newest("here")).toBeDefined());
    expect(lines[0]).toBe("secret");
    expect(lines.slice(1, 11).map((l) => JSON.parse(l).t)).toEqual(["hello", "steps", "start", "smooth", "scene", "art", "party", "map", "chests", "here"]);
  },
  15_000,
);

test.concurrent(
  "a new game start is a new session",
  async ({ onTestFinished }) => {
    const { newest, run, lines, quit } = await start(onTestFinished);
    const m = new Memory();
    m.title();
    run(m);
    await until(() => expect(newest("scene")).toEqual({ at: "title" }));
    const first = JSON.parse(lines.at(-1)!).session;
    quit();
    await until(() => expect(newest("scene")).toEqual({ at: "launcher" }));
    expect(JSON.parse(lines.at(-1)!).session).not.toBe(first);
  },
  10_000,
);

test.concurrent(
  "stays inside the read budget in a battle",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.battle([{ slot: 0, hp: 400, maxHp: 520 }], [{ slot: 0, name: "Imp", hp: 100, maxHp: 100 }], [0, 20]);
    run(m);
    await until(() => expect(newest("battle")?.active).toBe(true));
    await until(() => expect(newest("steps").calls).toBeGreaterThan(0), 12_000);
    expect(newest("steps").calls).toBeLessThanOrEqual(200);
    expect(newest("steps").kb).toBeLessThanOrEqual(1000);
  },
  20_000,
);

test.concurrent(
  "fills the package's cache files from the game's archive, and never creates one",
  async ({ onTestFinished }) => {
    const { newest, run, work } = await start(onTestFinished);
    const icon = Buffer.alloc(70_000, "orb ");
    for (const d of ["data", "cache"]) mkdirSync(join(work, d));
    writeFileSync(join(work, "data/FFX_Data.vbf"), archive({ "ffx_data/gamedata/ps3data/menu_us/d3d11/icon.dds.phyre": icon }));
    writeFileSync(join(work, "cache/core.bin"), "");
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    run(m);
    await until(() => expect(newest("art")?.ready).toEqual(["core"]));
    const pack = readPack(new Uint8Array(readFileSync(join(work, "cache/core.bin"))).buffer);
    expect([...pack.keys()]).toEqual(["icon"]);
    expect(Buffer.from(await pack.get("icon")!()).equals(icon)).toBe(true);
    await until(() => expect(newest("art").state).toBe("failed")); // the other pieces are not in this archive
    expect(() => statSync(join(work, "cache/besaid.bin"))).toThrow();
  },
  15_000,
);

const imp = (hp: number) => [{ slot: 0, name: "Imp", hp, maxHp: 100 }];

test.concurrent(
  "a fight that can no longer be read is taken off the page, and comes back when it can",
  async ({ onTestFinished }) => {
    const { newest, run, log } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.battle([{ slot: 0, hp: 400, maxHp: 520 }], imp(100), [0, 20]);
    run(m);
    await until(() => expect(newest("battle")?.active).toBe(true));
    m.battle([{ slot: 0, hp: 9999, maxHp: 520 }], imp(100), [0, 20]);
    run(m);
    await until(() => expect(newest("battle")).toEqual({ active: false }));
    await until(() => expect(newest("steps")).toMatchObject({ battle: "failed", note: "the battle could not be read" }));
    expect(newest("scene").at).toBe("battle");
    m.battle([{ slot: 0, hp: 90, maxHp: 520 }], imp(40), [20, 0]);
    run(m);
    await until(() => expect(newest("battle")).toMatchObject({ active: true, enemies: [{ hp: 40 }] }));
    await until(() => expect(newest("steps").battle).toBe("ok"));
    expect(newest("steps").note).toBeUndefined();
    expect(log().match(/enemy 0/g)).toHaveLength(1); // each enemy once a fight
  },
  20_000,
);

test.concurrent(
  "a fight that never settles again is not left standing",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.battle([{ slot: 0, hp: 400, maxHp: 520 }], imp(100), [0, 20]);
    run(m);
    await until(() => expect(newest("battle")?.active).toBe(true));
    m.game(0x011334d4).writeUInt32LE(0); // the records are gone, the battle flag is not: the results after a win
    run(m);
    await until(() => expect(newest("battle")).toEqual({ active: false }));
    expect(newest("steps").battle).toBe("ok");
  },
  15_000,
);

test.concurrent(
  "a room without a map: what is told about chests names the room it was for",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.map(false);
    run(m);
    await until(() => expect(newest("chests")).toMatchObject({ room: 241, list: [{ kind: "chest" }] }));
    expect(newest("here").room).toBe(241);
    m.field(60, "Hut", PARTY);
    m.game(0x0193bf80).writeUInt32LE(0);
    run(m);
    await until(() => expect(newest("map")).toEqual({ ready: false, room: 60, none: true }));
    expect(newest("chests").room).toBe(241);
    expect(newest("steps").map).toBe("ok");
  },
  15_000,
);

test.concurrent(
  "a failed map is not held against the next room",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.map(false);
    m.bytes(0x23003000).writeUInt32LE(0x7fffffff, 8);
    run(m);
    await until(() => expect(newest("steps")).toMatchObject({ map: "failed", note: "the map of this area could not be read" }));
    m.field(60, "Hut", PARTY);
    m.game(0x0193bf80).writeUInt32LE(0);
    run(m);
    await until(() => expect(newest("steps").map).toBe("waiting"));
    expect(newest("steps").note).toBeUndefined();
  },
  15_000,
);

test.concurrent(
  "an area loaded at the same places as the last one is read anew",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.map(false);
    run(m);
    await until(() => expect(newest("chests")?.list).toHaveLength(1));
    m.field(60, "Hut", PARTY); // the room's number changes first ...
    run(m);
    await until(() => expect(newest("map")).toMatchObject({ ready: true, room: 60, triangles: [0, 1, 2, 0, 2, 3] }));
    const mesh = m.bytes(0x23003000); // ... then its own mesh arrives, one triangle, at the same address
    mesh.writeInt16LE(1, 0x22);
    mesh.writeUInt16LE(3, 0x12);
    const script = m.bytes(0x24000000); // and its script, without a treasure
    script.writeUInt32LE(6, 0);
    run(m);
    await until(() => expect(newest("map")).toMatchObject({ ready: true, room: 60, triangles: [0, 1, 2] }));
    await until(() => expect(newest("chests")).toEqual({ room: 60, list: [] }));
  },
  15_000,
);

test.concurrent(
  "slow reads: 10 ms each is a third of a battle's time, and the reading stops",
  async ({ onTestFinished }) => {
    const { newest, run, send, work } = await start(onTestFinished, { slowMs: 10 });
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.battle([{ slot: 0, hp: 400, maxHp: 520 }], imp(100), [0, 20]);
    run(m);
    await until(() => expect(newest("battle")?.active).toBe(true));
    const before = m.file();
    await until(() => expect(newest("boosters")).toBeTruthy());
    send('{"c":"boost","v":1,"id":1,"args":{"name":"stop","on":true}}\n{"c":"speed","v":1,"id":2,"args":{"times":2}}');
    await until(() => expect(changed(before, readFileSync(join(work, "memory")))).toEqual({ "12fb8fb": 1, ce82b4: 1 }));
    await until(() => expect(newest("scene")).toEqual({ at: "stopped" }), 15_000);
    // the page has no buttons any more: time runs again, the rest can stay
    expect(changed(before, readFileSync(join(work, "memory")))).toEqual({ ce82b4: 1 });
    await until(() => expect(newest("steps").note).toMatch(/too slow/)); // a topic goes out twice a second at most
  },
  25_000,
);

test.concurrent(
  "a link that is always closed is tried ever less often",
  async ({ onTestFinished }) => {
    const h = await start(onTestFinished, { refuse: true });
    await new Promise((r) => setTimeout(r, 6500)); // at 0, 1, 3 and 7 seconds, and not every second
    expect(h.connections()).toBeGreaterThanOrEqual(2);
    expect(h.connections()).toBeLessThanOrEqual(4);
  },
  10_000,
);

test.concurrent(
  "a boss and its helpers keep the letters of the game's turn list",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.field(282, "Kilika - Offshore", PARTY);
    const helper = (slot: number) => ({ slot, name: "Sinscale", hp: 100, maxHp: 100, mark: [0x14, slot - 1] as [number, number] });
    m.battle(
      [{ slot: 0, name: "Tidus", hp: 520, maxHp: 520 }],
      [{ slot: 0, name: "Sinspawn Echuilles", hp: 2000, maxHp: 2000, mark: [0x15, 0] }, helper(1), helper(2)],
      [0, 20, 21, 22],
    );
    run(m);
    await until(() =>
      expect(newest("battle")?.enemies).toMatchObject([
        { slot: 0, group: 1, letter: 0 },
        { slot: 1, group: 0, letter: 0 },
        { slot: 2, group: 0, letter: 1 },
      ]),
    );
  },
  20_000,
);

test.concurrent(
  "enemies still coming in are shown as soon as the turn list has them, the fallen are not",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.battle(
      [{ slot: 0, hp: 400, maxHp: 520 }],
      [
        { slot: 0, name: "Piranha", hp: 150, maxHp: 150, arriving: true },
        { slot: 1, name: "Piranha", hp: 0, maxHp: 150, arriving: true },
        { slot: 2, name: "Old", hp: 70, maxHp: 70, arriving: true }, // left from another fight: not in the list
      ],
      [0, 20, 21],
    );
    run(m);
    await until(() => expect(newest("battle")?.enemies).toMatchObject([{ slot: 0, name: "Piranha", hp: 150 }]));
  },
  15_000,
);

test.concurrent(
  "while an area loads it has no name, and nobody says it has no map",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.field(71, "None", PARTY);
    run(m);
    await until(() => expect(newest("map")).toEqual({ ready: false, room: 71 }));
    expect(newest("scene")).toEqual({ at: "field", room: 71, story: 1000 });
    m.field(71, "Ship", PARTY);
    m.map(false);
    run(m);
    await until(() => expect(newest("map")).toMatchObject({ ready: true, room: 71 }));
    expect(newest("scene").area).toBe("Ship");
  },
  15_000,
);

test.concurrent(
  "a fight from its first blow to the way on: the fallen have no health, then the map is back",
  async ({ onTestFinished }) => {
    const { newest, run, log } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.map(false);
    run(m);
    await until(() => expect(newest("map")).toMatchObject({ ready: true }));
    const tidus = [{ slot: 0, hp: 400, maxHp: 520 }];
    m.battle(tidus, [...imp(100), { slot: 1, name: "Condor", hp: 95, maxHp: 95 }], [0, 20, 21]);
    run(m);
    await until(() => expect(newest("battle")?.enemies).toHaveLength(2));
    m.battle(tidus, [...imp(0), { slot: 1, name: "Condor", hp: 95, maxHp: 95 }], [21, 0]);
    run(m);
    await until(() => expect(newest("battle").enemies.map((e: { hp: number }) => e.hp)).toEqual([0, 95]));
    expect(newest("battle").turns).toEqual([
      { side: "enemy", slot: 1 },
      { side: "party", slot: 0 },
    ]);
    m.battleOver();
    run(m);
    await until(() => expect(newest("scene").at).toBe("field"));
    await until(() => expect(newest("battle")).toEqual({ active: false })); // a topic goes out twice a second at most
    expect(newest("map")).toMatchObject({ ready: true, room: 241 });
    m.battle(tidus, imp(70), [0, 20]); // the next fight is not taken for this one
    run(m);
    await until(() => expect(newest("battle")).toMatchObject({ active: true, enemies: [{ name: "Imp", hp: 70 }] }));
    expect(log().match(/enemy 0/g)).toHaveLength(2);
  },
  20_000,
);

test.concurrent(
  "an aeon takes the place of the three, and they come back after it",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    const three = [0, 5, 1].map((slot) => ({ slot, hp: 300, maxHp: 400 }));
    m.battle(three, imp(100), [1, 0, 5, 20]);
    run(m);
    await until(() => expect(newest("battle")?.party.map((p: { slot: number }) => p.slot)).toEqual([0, 1, 5]));
    m.battle([{ slot: 9, name: "Ifrit", hp: 3000, maxHp: 3400, mp: 55, spells: [66] }], imp(100), [9, 20, 9]);
    run(m);
    await until(() => expect(newest("battle").party).toEqual([{ slot: 9, name: "Ifrit", hp: 3000, maxHp: 3400, mp: 55, spells: [66], status: [] }]));
    expect(newest("battle").turns[0]).toEqual({ side: "party", slot: 9 });
    expect(newest("party").members.map((p: { slot: number }) => p.slot)).toEqual([0, 5]); // an aeon does not travel with you
    m.battle(three, imp(60), [0, 20]);
    run(m);
    await until(() => expect(newest("battle").party).toHaveLength(3));
  },
  20_000,
);

test.concurrent(
  "who you walk as goes with your mark, and nobody when it is not one of the seven",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.field(209, "Via Purifico", [{ slot: 1, name: "Yuna", hp: 475, mp: 84 }]);
    m.map(false, 2);
    run(m);
    await until(() => expect(newest("here")?.marks[0]).toMatchObject({ kind: "you", who: 1 }));
    m.field(60, "Hut", PARTY);
    m.map(false, 0x65);
    run(m);
    await until(() => expect(newest("here")).toMatchObject({ room: 60, marks: [{ kind: "you" }, { kind: "goal" }] }));
    expect(newest("here").marks[0]).not.toHaveProperty("who");
  },
  15_000,
);

test.concurrent(
  "a full party of seven, three in front, against eight; someone swapped in; at most twelve turns",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    const names = ["Tidus", "Yuna", "Auron", "Kimahri", "Wakka", "Lulu", "Rikku"];
    const order = [0, 5, 2, 1, 4, 3, 6];
    m.field(
      241,
      "Macalania Woods",
      order.map((slot) => ({ slot, name: names[slot]!, hp: 100 + slot, mp: 10 })),
    );
    const front = (...slots: number[]) => slots.map((slot) => ({ slot, hp: 100 + slot, maxHp: 500 }));
    const eight = Array.from({ length: 8 }, (_, slot) => ({ slot, name: "Imp", hp: 10 + slot, maxHp: 100 }));
    const turns = [0, 5, 2, 20, 21, 22, 23, 24, 25, 26, 27, 0, 5, 2, 20];
    m.battle(front(0, 5, 2), eight, turns);
    run(m);
    await until(() => expect(newest("battle")?.enemies.map((e: { hp: number }) => e.hp)).toEqual([10, 11, 12, 13, 14, 15, 16, 17]));
    expect(newest("battle").turns).toHaveLength(12);
    const members = newest("party").members as { slot: number; name: string; front: boolean }[];
    expect(members.map((p) => p.name)).toEqual(order.map((slot) => names[slot]));
    expect(members.filter((p) => p.front).map((p) => p.slot)).toEqual([0, 5, 2]);
    m.battle(front(0, 4, 2), eight, [4, 0, 2, 20]);
    run(m);
    await until(() => expect(newest("battle").party.map((p: { name: string }) => p.name)).toEqual(["Tidus", "Auron", "Wakka"]));
  },
  20_000,
);

test.concurrent(
  "a fight that ended while the link was down is not shown as going on",
  async ({ onTestFinished }) => {
    const { newest, run, lines, hangUp } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.battle([{ slot: 0, hp: 400, maxHp: 520 }], imp(100), [0, 20]);
    run(m);
    await until(() => expect(newest("battle")?.active).toBe(true));
    lines.length = 0;
    hangUp();
    m.battleOver();
    run(m);
    await until(() => expect(newest("scene")?.at).toBe("field"));
    await until(() => expect(newest("battle")).toEqual({ active: false })); // a topic goes out twice a second at most
  },
  15_000,
);

test.concurrent(
  "without a token the log says why DroidDeck will not listen",
  async ({ onTestFinished }) => {
    const { log } = await start(onTestFinished, { token: "" });
    await until(() => expect(log()).toMatch(/gave no token/));
  },
  10_000,
);

test.concurrent(
  "a new area never goes out under the old one's name",
  async ({ onTestFinished }) => {
    const { newest, run, lines } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.otherArea("Besaid");
    for (const [room, name] of [
      [241, "Macalania Woods"],
      [17, "Besaid"],
      [241, "Macalania Woods"],
      [17, "Besaid"],
      [241, "Macalania Woods"],
      [17, "Besaid"],
    ] as const) {
      m.goTo(room, name === "Besaid" ? 0 : 1);
      run(m);
      await until(() => expect(newest("scene")).toMatchObject({ room, area: name }));
    }
    const pairs = lines.filter((l) => l.includes('"at":"field"')).map((l) => JSON.parse(l));
    expect(new Set(pairs.map((s) => `${s.room} ${s.area}`))).toEqual(new Set(["241 Macalania Woods", "17 Besaid"]));
  },
  30_000,
);

test.concurrent(
  "a character without a name yet is sent without one",
  async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", [{ slot: 0, name: "", hp: 520, mp: 12 }]);
    m.battle([{ slot: 0, hp: 400, maxHp: 520 }], imp(100), [0, 20]);
    run(m);
    await until(() => expect(newest("battle")?.active).toBe(true));
    expect(newest("battle").party[0]).not.toHaveProperty("name");
    await until(() => expect(newest("party")).toBeDefined());
    expect(newest("party").members[0]).not.toHaveProperty("name");
  },
  20_000,
);

/** The very lines the page writes. */
function pageLines() {
  const lines: string[] = [];
  const { send, dispose } = createStore(protocol, {
    onStatus() {},
    onMessage() {},
    send: (line: string) => lines.push(line) > 0,
  } as unknown as DroidDeckBridge);
  return { send, dispose, take: () => lines.splice(0).join("\n") };
}

test.concurrent(
  "boosters: only what is tapped is written, and the game is asked what is on",
  async ({ onTestFinished }) => {
    const { newest, run, send, work } = await start(onTestFinished);
    const page = pageLines();
    onTestFinished(page.dispose);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    run(m);
    await until(() => expect(newest("boosters")).toEqual({ speed: 1, fights: "normal", deal: "usual", on: [] }));
    const before = m.file();
    const now = () => changed(before, readFileSync(join(work, "memory")));
    expect(now()).toEqual({});
    for (const name of SWITCHES) page.send("boost", { name, on: true });
    page.send("fights", { mode: "none" });
    page.send("speed", { times: 2 });
    page.send("speed", { times: 4 });
    page.send("deal", { damage: "10000" });
    page.send("deal", { damage: "99999" });
    send(page.take());
    await until(() => expect(newest("boosters")).toEqual({ speed: 4, fights: "none", deal: "99999", on: SWITCHES }));
    const ones = [
      0x2fb7cc, 0x2fb8fb, 0x33d6e0, 0x8763e0, 0x12a8f8, 0x12a8f9, 0x12a8fa, 0x12a8fc, 0x12a90c, 0x12a90d, 0x12a910, 0x12a911, 0x12a912, 0x12a913, 0x12a915,
    ];
    expect(now()).toEqual({ c421d8: 0, ce82b4: 2, ...Object.fromEntries(ones.map((a) => [(0x1000000 + a).toString(16), 1])) });
    for (const name of SWITCHES) page.send("boost", { name, on: false });
    page.send("fights", { mode: "often" });
    page.send("speed", { times: 1 });
    page.send("fights", { mode: "normal" });
    page.send("deal", { damage: "usual" });
    send(page.take());
    await until(() => expect(newest("boosters")).toEqual({ speed: 1, fights: "normal", deal: "usual", on: [] }));
    expect(now()).toEqual({});
  },
  20_000,
);

test.concurrent(
  "boosters: a line that is not the page's changes nothing, nor does a tap at the title",
  async ({ onTestFinished }) => {
    const { newest, run, send, work, log } = await start(onTestFinished);
    const m = new Memory();
    m.title();
    run(m);
    await until(() => expect(newest("scene")).toEqual({ at: "title" }));
    send('{"c":"fights","v":1,"id":1,"args":{"mode":"none"}}');
    await new Promise((r) => setTimeout(r, 300));
    expect(readFileSync(join(work, "memory"))).toEqual(m.file());
    m.field(241, "Macalania Woods", PARTY);
    run(m);
    await until(() => expect(newest("boosters")).toBeTruthy());
    const good = '"v":1,"id":2,"args"';
    send(
      [
        "",
        "{",
        "fights",
        '{"c":"fights","v":2,"id":1,"args":{"mode":"none"}}',
        '{"c":"fights","v":1,"id":,"args":{"mode":"none"}}',
        `{"c":"fights",${good}:{"mode":"none"}`,
        `{"c":"fights",${good}:{"mode":"3"}}`,
        `{"c":"deal",${good}:{"damage":"2"}}`,
        `{"c":"speed",${good}:{"times":3}}`,
        `{"c":"boost",${good}:{"name":"kill","on":true}}`,
        `{"c":"boost",${good}:{"name":"gil","on":1}}`,
        `{"c":"fights","v":1,"id":${"1".repeat(300)},"args":{"mode":"none"}}`,
        "",
      ].join("\n"),
    );
    await new Promise((r) => setTimeout(r, 700));
    expect(readFileSync(join(work, "memory"))).toEqual(m.file());
    expect(log()).not.toContain("boost:");
    send(`{"c":"boost",${good}:{"name":"gil","on":true}}\r`);
    await until(() => expect(newest("boosters").on).toEqual(["gil"]));
  },
  20_000,
);

test.concurrent(
  "the launcher: kept in the helper's own file, also with no game running, and only for the page's own line",
  async ({ onTestFinished }) => {
    const { newest, send, work, run, quit } = await start(onTestFinished);
    const page = pageLines();
    onTestFinished(page.dispose);
    const brought = readFileSync(join(mod, "game/FFXDS/start.txt"), "utf8");
    writeFileSync(join(work, "start.txt"), brought);
    const file = () => readFileSync(join(work, "start.txt"), "utf8");
    await until(() => expect(newest("start")).toEqual({ launcher: true }));
    page.send("start", { launcher: false });
    send(page.take());
    await until(() => expect(newest("start")).toEqual({ launcher: false }));
    expect(file()).toBe("straight\n");
    send('{"c":"start","v":1,"id":2,"args":{"launcher":1}}\n{"c":"start","v":2,"id":3,"args":{"launcher":true}}');
    await new Promise((r) => setTimeout(r, 300));
    expect(file()).toBe("straight\n");
    page.send("start", { launcher: true });
    send(page.take());
    await until(() => expect(newest("start")).toEqual({ launcher: true }));
    expect(file()).toBe(brought);
    // still told after the title, and once the game is closed: that is when somebody wants X-2
    const m = new Memory();
    m.title();
    run(m);
    await until(() => expect(newest("scene")).toEqual({ at: "title" }));
    quit();
    await until(() => expect(newest("scene")).toEqual({ at: "launcher" }));
    page.send("start", { launcher: false });
    send(page.take());
    await until(() => expect(newest("start")).toEqual({ launcher: false }));
  },
  20_000,
);

test.concurrent(
  "60 fps: off as it comes, kept for the next start, and what the game's side made of it is told",
  async ({ onTestFinished }) => {
    const { newest, send, work } = await start(onTestFinished);
    const page = pageLines();
    onTestFinished(page.dispose);
    const path = join(work, "fps60.txt");
    const brought = readFileSync(join(mod, "game/FFXDS/fps60.txt"), "utf8");
    writeFileSync(path, brought);
    await until(() => expect(newest("smooth")).toEqual({ is: "off" }));
    page.send("smooth", { on: true });
    send(page.take());
    await until(() => expect(newest("smooth")).toEqual({ is: "on" }));
    expect(readFileSync(path, "utf8")).toBe("smoother\n");
    send('{"c":"smooth","v":1,"id":2,"args":{"on":0}}');
    // what fps60.c writes, which no stand-in runs here
    for (const [word, is] of [
      ["starting\n", "starting"],
      ["given up\n", "gave-up"],
      ["nonsense\n", "off"],
    ] as const) {
      writeFileSync(path, word);
      await until(() => expect(newest("smooth")).toEqual({ is }));
    }
    writeFileSync(path, "given up\n");
    await until(() => expect(newest("smooth")).toEqual({ is: "gave-up" }));
    page.send("smooth", { on: false });
    send(page.take());
    await until(() => expect(newest("smooth")).toEqual({ is: "off" }));
    expect(readFileSync(path, "utf8")).toBe(brought);
  },
  20_000,
);

test.concurrent(
  "the launcher: without the file it stays, and nothing else is said",
  async ({ onTestFinished }) => {
    const { newest, send, log } = await start(onTestFinished);
    await until(() => expect(newest("start")).toEqual({ launcher: true }));
    send('{"c":"start","v":1,"id":1,"args":{"launcher":false}}');
    await until(() => expect(log()).toContain("could not be kept"));
    expect(newest("start")).toEqual({ launcher: true });
  },
  20_000,
);

test.concurrent(
  "boosters: a number the game does not have is not touched",
  async ({ onTestFinished }) => {
    const { newest, run, send, work, log } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    m.game(0x00ce82b4).writeUInt32LE(7);
    m.game(0x018763e0).writeInt32LE(-1); // no Al Bhed at all, whatever the Primers say
    run(m);
    await until(() => expect(newest("boosters")).toEqual({ fights: "normal", deal: "usual", on: [] }));
    send('{"c":"speed","v":1,"id":1,"args":{"times":2}}');
    await until(() => expect(log()).toContain("could not be done"));
    expect(readFileSync(join(work, "memory"))).toEqual(m.file());
  },
  20_000,
);

test.concurrent(
  "AP for all: in a fight, whoever travels along counts as having acted, and nobody else",
  async ({ onTestFinished }) => {
    const { newest, run, send, work } = await start(onTestFinished);
    const m = new Memory();
    m.field(241, "Macalania Woods", PARTY);
    for (const [slot, state] of [[0, 1], [3, 0x10], [5, 0x11]] as const) m.game(0x01132088 + slot * 0x94).writeUInt8(state); // prettier-ignore
    run(m);
    await until(() => expect(newest("boosters")).toBeTruthy());
    send('{"c":"boost","v":1,"id":1,"args":{"name":"everyone","on":true}}');
    await until(() => expect(newest("boosters").on).toEqual(["everyone"]));
    expect(readFileSync(join(work, "memory"))).toEqual(m.file());
    m.battle([{ slot: 0, name: "Tidus", hp: 500, maxHp: 520 }], [{ slot: 0, name: "Dingo", hp: 100, maxHp: 125 }], [0, 20]);
    m.game(0x02310ea0).writeUInt8(1); // Tidus is on the results already
    run(m);
    const before = m.file();
    await until(() => expect(changed(before, readFileSync(join(work, "memory")))).toEqual({ "2310ea5": 2, "2310ec4": 1, "2310ec9": 1 }));
  },
  20_000,
);
