// The helper of a made-up game (native/test/table.c), built for this machine and run against made-up memory.
import { join } from "node:path";
import { test, type TestContext } from "vitest";
import { build, program, readTable, startGame, until, World } from "../native/test/world.ts";
import { cookedRoads, type Link } from "../native/test/roads.ts";
import { readArt, readRoads } from "./files.ts";

const table = readTable(join(import.meta.dirname, "../native/test/table.c"));
build(table); // here, so that no test's time limit includes the compiler
const world = (stamp?: number) => new World(table, stamp).player({ at: [100, -200, 10], health: 87.6, armour: 40, money: -50, wanted: 2, heading: 90 });

test.concurrent("sends the token, then hello, then what it knows; a new connection gets all of it again", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished);
  g.run(world().record(0x30, 125, 1).clock(7, 5, 0).mission(true));
  await until(() => expect(g.newest("stage")).toMatchObject({ at: "playing" }));
  expect(g.lines[0]).toContain("secret");
  expect(JSON.parse(g.lines[1]!).t).toBe("hello");
  expect(g.newest("hello")).toEqual({ game: "gta-vc", helper: "0.0.0", build: "1.0.113.21181", missing: [] });
  expect(g.newest("player")).toEqual({ x: 100, y: -200, z: 10, heading: 90 });
  expect(g.newest("status")).toEqual({ health: 87, armour: 40, maxHealth: 125, money: -50, wanted: 2, clock: { h: 7, m: 5 }, mission: true });
  const before = g.lines.length;
  g.hangUp();
  await until(() => {
    const again = g.lines.slice(before);
    expect(again[0]).toContain("secret");
    expect(again.slice(1, 8).map((l) => JSON.parse(l).t)).toEqual(["hello", "stage", "files", "player", "status", "blips", "collect"]);
  });
});

test.concurrent("in a vehicle the place is the vehicle's", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished);
  g.run(world().player({ at: [1, 1, 1], car: { at: [500, 600, 20], heading: 270, health: 812 } }));
  await until(() => expect(g.newest("player")).toEqual({ x: 500, y: 600, z: 20, heading: 270, vehicle: { health: 812 } }));
});

test.concurrent("blips: hidden ones are left out, those on people and cars are followed, the player's mark is named", async ({ expect, onTestFinished }) => {
  const w = world();
  const car = w.pooled("F_VEHICLE_POOL", 3, [900, 800, 5]);
  w.blip(0, { at: [10, 20, 0], icon: 25 })
    .blip(1, { at: [1, 1, 0], display: 1 })
    .blip(2, { type: 1, handle: car })
    .blip(3, { type: 1, handle: car + 1 })
    .blip(4, { at: [-300, 40, 0], icon: 5, waypoint: true });
  const g = await startGame(table, onTestFinished);
  g.run(w);
  await until(() =>
    expect(g.newest("blips").list).toEqual([
      { id: 0, x: 10, y: 20, z: 0, icon: 25, kind: 4, colour: 0 },
      { id: 2, x: 900, y: 800, z: 5, icon: 0, kind: 1, colour: 0 },
      { id: 4, x: -300, y: 40, z: 0, icon: 5, kind: 4, colour: 0, waypoint: true },
    ]),
  );
});

test.concurrent(
  "collectibles: pickups, tags and counters; what was taken goes",
  async ({ expect, onTestFinished }) => {
    const w = world().pickup(0, 953, 3, [10, 20, 5]).pickup(1, 953, 3, [30, -40, 5]).pickup(2, 111, 3, [0, 0, 0]).pickup(3, 953, 3, [7, 7, 7], 1);
    w.tag(0, [50, 60, 7], 0).tag(1, [70, 80, 9], 255).script(0x200, 12).script(0x100, 99).script(0x300, 5).record(0x40, 3);
    const g = await startGame(table, onTestFinished);
    g.run(w);
    await until(() =>
      expect(g.newest("collect").groups).toEqual([
        {
          kind: "packages",
          total: 100,
          left: 2,
          found: 12,
          items: [
            [10, 20, 5],
            [30, -40, 5],
          ],
        },
        { kind: "tags", total: 40, left: 1, items: [[50, 60, 7]] },
        { kind: "jumps", total: 32, found: 5, items: [] },
        { kind: "rampages", total: 35, found: 3, items: [] },
      ]),
    );
    g.run(w.pickup(0, 0, 0, [0, 0, 0]));
    await until(() => expect(g.newest("collect").groups[0].left).toBe(1));
  },
  15000,
);

test.concurrent("many tags are looked up in a few seconds", async ({ expect, onTestFinished }) => {
  const w = world();
  for (let i = 0; i < 40; i++) w.tag(i, [i, 60, 7], 0);
  const g = await startGame(table, onTestFinished);
  g.run(w);
  const tags = () => g.newest("collect")?.groups.find((c: { kind: string }) => c.kind === "tags");
  await until(() => expect(g.newest("collect")).toBeDefined());
  const from = Date.now();
  await until(() => expect(tags()).toMatchObject({ left: 40 }), 15000);
  expect(Date.now() - from).toBeLessThan(6000); // 5 rounds; 12 seconds at the usual pace
});

test.concurrent("the most health can be a float in the person", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished);
  g.run(world().player({ at: [1, 2, 3], health: 100, maxHealth: 176 }));
  await until(() => expect(g.newest("status")).toMatchObject({ health: 100, maxHealth: 176 }));
});

test.concurrent("a tag that can't be read is not counted as sprayed", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished);
  g.run(world().script(0x300, 5).tag(0, [50, 60, 7], 0).tag(1, [70, 80, 9], 0).loseTag(1));
  await until(() => expect(g.newest("collect")).toBeDefined());
  expect(g.newest("collect").groups.map((c: { kind: string }) => c.kind)).not.toContain("tags");
});

test.concurrent("a place found twice, or not at all, is missing and nothing is guessed", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished, { exe: program(table, { F_RADAR: 2, F_PICKUPS: 0 }) });
  g.run(world().blip(0, { at: [1, 2, 3] }));
  await until(() => expect(g.newest("status")).toBeDefined());
  expect(g.newest("hello").missing).toHaveLength(2);
  expect(g.newest("blips")).toBeUndefined();
});

test.concurrent("another program than the one in the folder is not read", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished);
  g.run(world(0x1111));
  await until(() => expect(g.newest("stage")).toMatchObject({ at: "unsupported" }));
  expect(g.newest("player")).toBeUndefined();
});

test.concurrent("between saves nothing old is shown, and a closed game starts a new session", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished);
  const w = world();
  g.run(w);
  await until(() => expect(g.newest("player")).toBeDefined());
  g.run(w.nobody());
  await until(() => expect(g.newest("stage").at).toBe("menu"));
  const old = JSON.parse(g.lines.at(-1)!).session;
  g.quit();
  await until(() => expect(g.newest("stage").at).toBe("launcher"));
  expect(JSON.parse(g.lines.at(-1)!).session).not.toBe(old);
});

test.concurrent(
  "stops for good when reading takes too long",
  async ({ expect, onTestFinished }) => {
    const g = await startGame(table, onTestFinished, { slowMs: 60 });
    g.run(world());
    await until(() => expect(g.newest("stage")).toMatchObject({ at: "stopped", why: expect.stringContaining("too slow") }), 20000);
  },
  25000,
);

test.concurrent("takes files out of the pak, and says why when it can't", async ({ expect, onTestFinished }) => {
  const font = Buffer.from("OTTO not really a font");
  const g = await startGame(table, onTestFinished, { files: { "Gameface/Content/Common/Fonts/Test.ufont": font } });
  await until(() => expect(g.newest("files")).toMatchObject({ art: "ready", map: "failed", mapWhy: expect.stringContaining("map") }));
  const art = readArt(new Uint8Array(g.own("art.bin")!).buffer);
  expect([...art.keys()]).toEqual(["Test.ufont"]);
  expect(Buffer.from(art.get("Test.ufont")!.data)).toEqual(font);
  const none = await startGame(table, onTestFinished);
  await until(() => expect(none.newest("files")).toMatchObject({ map: "failed", art: "failed", artWhy: "the game's pak is not there" }));
});

const place = (x: number, y: number, more = {}) => ({ x, y, z: 10, water: false, off: false, ...more });
const NODES = "Gameface/Content/Radar/Pathfinding/NODES";
/** The roads the helper makes of these files. */
async function roadsOf(files: ReturnType<typeof cookedRoads>[], { expect, onTestFinished }: TestContext, entry = "roads") {
  const pak: Record<string, Buffer> = { "Gameface/Content/Common/Fonts/Test.ufont": Buffer.from("OTTO") };
  files.forEach((f, i) => ((pak[`${NODES}${i}.uasset`] = f.uasset), (pak[`${NODES}${i}.uexp`] = f.uexp)));
  const g = await startGame(table, onTestFinished, { files: pak });
  await until(() => expect(g.newest("files")).toMatchObject({ art: "ready" }));
  const made = readArt(new Uint8Array(g.own("art.bin")!).buffer).get(entry);
  return made && readRoads(made.data);
}

test.concurrent("takes the road network out of the pak: places, ways once, lanes, and the radar's own places", async (t) => {
  // 3 places for cars, 7 for people that are left out, 1 only the radar has. Ways name the place their first lanes lead to
  const cars = [place(1, 2), place(-30.5, 40), place(60, 7, { water: true, off: true })];
  const file = cookedRoads(0, { cars, people: 7, radar: [place(5, 6)] }, [
    { from: [0, 0], to: [0, 1], lanes: [2, 1], file: 0 },
    { from: [0, 2], to: [0, 1], lanes: [1, 0], file: 0 },
    { from: [0, 2], to: [0, 10], lanes: [0, 3], file: 0 },
  ]);
  t.expect(await roadsOf([file], t)).toEqual({
    places: [...cars, place(5, 6)],
    ways: [
      { from: 0, to: 1, there: 2, back: 1 },
      { from: 1, to: 2, there: 0, back: 1 },
      { from: 2, to: 3, there: 0, back: 3 },
    ],
  });
  t.expect(await roadsOf([{ ...file, uexp: file.uexp.subarray(0, 900) }], t)).toBeUndefined();
});

test.concurrent("takes the footpaths too, as a network of their own, also from one file into another", async (t) => {
  const links: Link[] = [
    { from: [0, 0], to: [0, 1], lanes: [1, 1], file: 0 },
    { from: [0, 2], to: [0, 3], lanes: [0, 0], file: 0 },
    { from: [0, 3], to: [1, 1], lanes: [0, 0], file: 0 },
  ];
  const files = [
    cookedRoads(0, { cars: [place(1, 2), place(3, 4)], people: [place(5, 6), place(7, 8)] }, links),
    cookedRoads(1, { cars: [place(100, 0)], people: [place(9, 10)] }, [...links, { from: [1, 0], to: [1, 0], lanes: [1, 1], file: 1 }]),
  ];
  t.expect(await roadsOf(files, t, "paths")).toEqual({
    places: [place(5, 6), place(7, 8), place(9, 10)],
    ways: [
      { from: 0, to: 1, there: 0, back: 0 },
      { from: 1, to: 2, there: 0, back: 0 },
    ],
  });
  t.expect((await roadsOf(files, t))!.places).toEqual([place(1, 2), place(3, 4), place(100, 0)]);
});

test.concurrent("damaged roads: a list longer than the file gives none, a radar list of other entries is left out", async (t) => {
  const cars = [place(1, 2), place(3, 4)];
  const radar = [5, 6, 7, 8, 9].map((x) => place(x, 0));
  const file = cookedRoads(0, { cars, radar }, [
    { from: [0, 0], to: [0, 1], lanes: [1, 1], file: 0 },
    { from: [0, 1], to: [0, 2], lanes: [1, 1], file: 0 },
  ]);
  const SIZE = 16; // where a list's tag has its length; its number of entries comes first in the value
  const VALUE = 33;
  const damaged = (at: number, n: number) => {
    const uexp = Buffer.from(file.uexp);
    uexp.writeUInt32LE(n, at);
    return roadsOf([{ ...file, uexp }], t);
  };
  t.expect(await damaged(SIZE, 0x7fffffff)).toBeUndefined();
  const second = VALUE + file.uexp.readUInt32LE(SIZE);
  t.expect(file.uexp.readUInt32LE(second + VALUE)).toBe(radar.length);
  t.expect(await damaged(second + VALUE, 1)).toEqual({ places: cars, ways: [{ from: 0, to: 1, there: 1, back: 1 }] });
});

test.concurrent("joins the roads of a map in several files, also where a third file has the lanes", async (t) => {
  const links: Link[] = [
    { from: [0, 0], to: [0, 1], lanes: [1, 1], file: 0 },
    { from: [0, 1], to: [1, 0], lanes: [2, 0], file: 1 },
    { from: [2, 0], to: [1, 0], lanes: [0, 1], file: 0 },
  ];
  const files = [[place(0, 0), place(10, 0)], [place(20, 0)], [place(30, 0), place(40, 0)]].map((cars, i) =>
    cookedRoads(i, { cars }, [...links, { from: [2, 0], to: [2, 1], lanes: [1, 2], file: 2 }]),
  );
  t.expect(await roadsOf(files, t)).toEqual({
    places: [0, 10, 20, 30, 40].map((x) => place(x, 0)),
    ways: [
      { from: 0, to: 1, there: 1, back: 1 },
      { from: 1, to: 2, there: 2, back: 0 },
      { from: 2, to: 3, there: 1, back: 0 },
      { from: 3, to: 4, there: 1, back: 2 },
    ],
  });
  t.expect(await roadsOf(files.slice(0, 2), t)).toBeUndefined(); // a road leads to a file that is not there
});

test.concurrent("a helper that starts again leaves the unpacking out and still reads the game", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished, { again: true, files: { "Gameface/Content/Common/Fonts/Test.ufont": Buffer.from("OTTO") } });
  g.run(world());
  await until(() => expect(g.newest("player")).toBeDefined());
  expect(g.newest("files")).toMatchObject({ map: "failed", art: "failed", artWhy: expect.stringContaining("start the game again") });
});

test.concurrent("the log says why no player is found", async ({ expect, onTestFinished }) => {
  const g = await startGame(table, onTestFinished);
  g.run(world().nobody());
  await until(() => expect(g.log()).toContain("player: none yet"));
  g.run(world().player({ at: [NaN, 0, 0] }));
  await until(() => expect(g.log()).toContain("player: has no sane place"));
});

test.concurrent(
  "markers that can't be read any more are taken back",
  async ({ expect, onTestFinished }) => {
    const g = await startGame(table, onTestFinished);
    g.run(world().blip(0, { at: [10, 20, 0] }));
    await until(() => expect(g.newest("blips").list).toHaveLength(1));
    g.run(world().lose("F_RADAR"));
    await until(() => expect(g.newest("blips").list).toEqual([]));
    expect(g.newest("stage").at).toBe("playing");
    await until(() => expect(g.newest("hello").missing).toEqual(["radar"])); // an empty list alone would say there are none
    g.quit();
    await until(() => expect(g.newest("stage").at).toBe("launcher"));
    expect(g.newest("hello").missing).toEqual([]); // the next game gets a new try
  },
  15000,
);

test.concurrent("damaged files in the pak end in a reason, not in a crash", async ({ expect, onTestFinished }) => {
  const short = Buffer.alloc(200, 0xff);
  short.writeUInt32LE(0x9e2a83c1, 0);
  short.writeUInt32LE(63, 20);
  const files: Record<string, Buffer> = {};
  for (const n of ["Radar/BP_Radar", "Radar/MI_A", "Radar/SM_A", "UI/T_Gone_BC"])
    ((files[`Gameface/Content/${n}.uasset`] = short), (files[`Gameface/Content/${n}.uexp`] = Buffer.alloc(400, 1)));
  const g = await startGame(table, onTestFinished, { files });
  g.run(world());
  await until(() => expect(g.newest("player")).toBeDefined());
  expect(g.newest("files")).toMatchObject({ map: "failed", art: "failed" });
});
