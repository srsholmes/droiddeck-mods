// The real reading code (game-src/*.c, built for this machine) against a made-up game and a stand-in for DroidDeck.
import { join } from "node:path";
import { expect, test } from "vitest";
import { checkBuilt, checkPort, checkVersion, until } from "@mods/cli/testing";
import { GAME } from "../game-src/test/memory.ts";
import { build, start, WORLD } from "../game-src/test/reader.ts";

/** What goes into the exe: not the tests. */
const SHIPPED = /^(?!.*\/test\/).*\.[ch]$/;
const mod = join(import.meta.dirname, "..");
build();
const LONG = { timeout: 40_000 };
const PARTS = ["goals", "place", "weapons", "genes", "kits"];

test("the shipped helper was built from this source", () => checkBuilt(mod, { folders: ["game-src"], shared: ["game-link/native"], only: SHIPPED }));
test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: "game-src/game.c", pattern: /#define EXPORTER "([^"]+)"/ });
  checkPort(mod, { file: "game-src/game.c", pattern: /\.port = (\d+)/ });
});

test.concurrent("everything of a level, as the page gets it", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished);
  run(WORLD);
  await stage("playing");
  await until(() => {
    for (const topic of PARTS) expect(newest(topic)).toBeDefined();
  }, 20_000);
  expect(newest("hello")).toEqual({ exporter: "0.1.0", game: "Steam, December 2026" });
  expect(newest("vitals")).toEqual({ health: 71, maxHealth: 100, eve: 45, maxEve: 100, dollars: 86, adam: 40 });
  expect(newest("kits")).toEqual({ firstAid: 2, eve: 1 });
  expect(newest("goals")).toEqual({
    list: [
      { depth: 0, name: "Reach the lighthouse", text: "It still “shines”.\\nFollow it.", current: false, done: false },
      { depth: 1, name: "Find a boat", hint: "Try the pier.", current: true, done: false },
      { depth: 1, name: "Collect the oars", n: 1, of: 2, current: false, done: false },
      { depth: 1, name: "Greet the keeper", current: false, done: true },
    ],
  });
  expect(newest("place")).toEqual({
    level: "Old-Harbour2",
    title: "The Old Harbour",
    room: "BoatHall2",
    of: 3,
    seen: [
      { id: "Pier", floor: 0 },
      { id: "BoatHall2", floor: 1 },
    ],
  });
  expect(newest("weapons")).toEqual({
    held: "PlayerNetGun",
    list: [
      {
        id: "PlayerNetGun",
        name: "Net Gun",
        slot: 1,
        loaded: 6,
        ammo: [
          { id: "Net_Ammo", name: "Nets", text: "Plain ones.", n: 24, on: false },
          { id: "Net_FireAmmo", name: "Burning Nets", n: 7, on: true },
        ],
        upgrades: [{ name: "Wider nets", text: "Wider" }],
      },
      { id: "PlayerLantern", name: "Lantern", slot: 6, ammo: [], upgrades: [] },
    ],
  });
  expect(newest("genes")).toEqual({
    plasmidSlots: 2,
    tonicSlots: 1,
    list: [
      { id: "SparkBasicPlasmid", name: "Spark", text: "A spark.", effect: "A small spark.", kind: "plasmid", worn: true },
      { id: "SeaLegs_Tonic", name: "Sea Legs", text: "Walk on wet stone.", kind: "tonic", worn: false },
      { id: "Odd_Tonic", worn: false },
    ],
  });
  expect(newest("steps")).toMatchObject({ attached: "ok", build: "ok", layout: "ok", player: "ok", goals: "ok", place: "ok", weapons: "ok", genes: "ok" });
});

test.concurrent("shots, a new room and an empty purse arrive", LONG, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  run(WORLD);
  await until(() => expect(newest("weapons")).toBeDefined(), 20_000);
  run({
    ...WORLD,
    dollars: 0,
    health: 0.3,
    room: "Pier",
    rooms: [
      { id: "Pier", visited: 12.5 },
      { id: "BoatHall2", floor: 1, visited: 61 },
    ],
    bag: [],
  });
  await until(() => {
    expect(newest("vitals")).toMatchObject({ dollars: 0, health: 1 });
    expect(newest("place")).toMatchObject({ room: "Pier", of: 2 });
    expect(newest("weapons").list[0].ammo[0].n).toBe(0);
    expect(newest("kits")).toEqual({ firstAid: 0, eve: 0 });
  }, 12_000);
});

test.concurrent("token first, then hello; beats when nothing happens; the token is never logged", LONG, async ({ onTestFinished }) => {
  const { stage, lines, log } = await start(onTestFinished);
  await stage("starting");
  expect(lines[0]).toBe("secret");
  expect(lines[1]).toContain('"t":"hello"');
  await until(() => expect(lines.at(-1)).toContain('"t":"beat"'));
  expect(log()).not.toContain("secret");
});

test.concurrent("does not read a build it does not know, also when only its size or stamp differs", LONG, async ({ onTestFinished }) => {
  for (const other of [{ size: GAME.size + 0x1000 }, { stamp: 1 }]) {
    const { newest, run, stage } = await start(onTestFinished);
    run({ ...WORLD, ...other });
    await stage("unsupported");
    expect(newest("steps")).toMatchObject({ attached: "ok", build: "failed", layout: "waiting" });
    expect(newest("hello").game).toBeUndefined();
    for (const topic of ["vitals", ...PARTS]) expect(newest(topic)).toBeUndefined();
  }
});

for (const moved of ["ShockPlayer.ADAM", "Pawn.Health", "LevelInfo.TimeSeconds", "Controller.Pawn"])
  test.concurrent(`${moved} elsewhere stops everything, and the log names it`, LONG, async ({ onTestFinished }) => {
    const { newest, run, stage, log } = await start(onTestFinished);
    run({ ...WORLD, moved });
    await stage("stopped");
    await until(() => expect(newest("steps")).toMatchObject({ layout: "failed", note: "the game keeps its values elsewhere than expected" }));
    expect(newest("vitals")).toBeUndefined();
    expect(log()).toContain(`${moved} is not at`);
  });

for (const [moved, step, gone] of [
  ["ItemStack.StackSize", "weapons", ["weapons", "kits"]],
  ["Quest.Hidden", "goals", ["goals"]],
  ["PlasmidTrack.UnlockedSlots", "genes", ["genes"]],
] as const)
  test.concurrent(`${moved} elsewhere costs only the ${step}`, LONG, async ({ onTestFinished }) => {
    const { newest, run } = await start(onTestFinished);
    run({ ...WORLD, moved });
    const others = Object.fromEntries(["goals", "place", "weapons", "genes"].filter((s) => s !== step).map((s) => [s, "ok"]));
    await until(() => expect(newest("steps")).toMatchObject({ [step]: "failed", ...others }), 30_000);
    for (const topic of PARTS) expect(newest(topic) === undefined).toBe((gone as readonly string[]).includes(topic));
  });

test.concurrent("what fails is told only when it goes on, and is tried again", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage, log } = await start(onTestFinished);
  run({ ...WORLD, torn: true });
  await stage("playing");
  await new Promise((r) => setTimeout(r, 1000));
  run(WORLD);
  await until(() => expect(newest("steps").genes).toBe("ok"), 15_000);
  expect(log()).not.toContain("FAILED");
  run({ ...WORLD, torn: true });
  await until(() => expect(newest("steps").genes).toBe("failed"), 15_000);
  run(WORLD);
  await until(() => expect(newest("steps").genes).toBe("ok"), 15_000);
});

test.concurrent("a bought upgrade gets its new text within a level", LONG, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const world = (points: number) => ({
    ...WORLD,
    weapons: [{ id: "PlayerNetGun", name: "Net Gun", slot: 1, ammo: ["Net_Ammo"], upgrades: [{ name: "Nets", texts: ["Wide", "Wider"], points }] }],
  });
  run(world(1));
  await until(() => expect(newest("weapons")?.list[0].upgrades[0].text).toBe("Wide"), 20_000);
  run(world(2));
  await until(() => expect(newest("weapons").list[0].upgrades[0].text).toBe("Wider"), 10_000);
});

test.concurrent("a tonic whose class the game loads later gets its texts then", LONG, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const world = (unknown: boolean) => ({ ...WORLD, genes: [{ id: "Late_Tonic", name: "Late", text: "Comes late.", track: 2, unknown }] });
  run(world(true));
  await until(() => expect(newest("genes")?.list).toEqual([{ id: "Late_Tonic", worn: false }]), 20_000);
  run(world(false));
  await until(() => expect(newest("genes").list).toEqual([{ id: "Late_Tonic", name: "Late", text: "Comes late.", kind: "tonic", worn: false }]), 20_000);
});

test.concurrent("goals without a name that lead back to themselves, and a long text in another script", LONG, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const long = "海".repeat(400);
  run({
    ...WORLD,
    quests: [
      { name: "", parts: [{ name: "", loops: true }] },
      { name: "Next", text: long },
    ],
  });
  await until(() => expect(newest("goals")?.list).toEqual([{ depth: 0, name: "Next", text: long, current: false, done: false }]), 20_000);
  await until(() => expect(newest("genes")).toBeDefined(), 20_000);
});

test.concurrent("a goal whose hint is not set has the first one, as on the game's own page", LONG, async ({ onTestFinished }) => {
  const { run, newest } = await start(onTestFinished);
  run({ ...WORLD, quests: [{ name: "Leave", hints: ["Up the stairs.", "Through the hall."] }, { name: "Stay" }] });
  await until(() => {
    expect(newest("goals")?.list).toEqual([
      { depth: 0, name: "Leave", hint: "Up the stairs.", current: false, done: false },
      { depth: 0, name: "Stay", current: false, done: false },
    ]);
  }, 20_000);
});

test.concurrent("a goal that comes after more than a hundred hidden ones, as late in the game", LONG, async ({ onTestFinished }) => {
  const { run, newest, lines } = await start(onTestFinished);
  const text = "A long way to go. ".repeat(50).trim();
  const hidden = Array.from({ length: 130 }, (_, i) => ({ name: `To come ${i}`, hidden: true }));
  run({ ...WORLD, quests: [...hidden, { name: "The last one", text, current: true }] });
  await until(() => expect(newest("goals")?.list).toEqual([{ depth: 0, name: "The last one", text, current: true, done: false }]), 20_000);
  run({ ...WORLD, quests: [...hidden.slice(1), { name: "To come 0" }, { name: "The last one", done: true }] });
  await until(() => expect(newest("goals")?.list.map((g: { name: string }) => g.name)).toEqual(["To come 0"]), 20_000);
  expect(lines.join()).not.toContain("To come 1");
});

test.concurrent("odd values: a goal in itself, a plasmid that is none, numbers that make no sense", LONG, async ({ onTestFinished }) => {
  const { run, newest } = await start(onTestFinished);
  run({
    ...WORLD,
    health: Number.NaN,
    dollars: -5,
    quests: [{ name: "Round", parts: [{ name: "and round", loops: true }] }],
    genes: [{ id: "OddBasicPlasmid", name: "Never this", is: "Actor", worn: true }],
  });
  await until(() => {
    for (const topic of PARTS) expect(newest(topic)).toBeDefined();
  }, 20_000);
  expect(newest("vitals")).toEqual({ maxHealth: 100, eve: 45, maxEve: 100, adam: 40 });
  expect(newest("goals").list.length).toBeLessThanOrEqual(60);
  expect(newest("genes").list).toEqual([{ id: "OddBasicPlasmid", kind: "plasmid", worn: true }]);
});

test.concurrent("a weapon that takes nothing for the length of an attack keeps its ammunition on the page", LONG, async ({ onTestFinished }) => {
  const { run, newest } = await start(onTestFinished);
  const drill = { id: "PlayerNetGun", name: "Net Gun", slot: 1, loaded: 6, ammo: ["Net_Ammo"], held: true };
  run({ ...WORLD, weapons: [{ ...drill, busy: true }] });
  await until(() => expect(newest("weapons")?.list[0].ammo).toMatchObject([{ id: "Net_Ammo", n: 24, on: false }]), 20_000);
});

test.concurrent("a full bag, all weapons and many tonics keep within what may be read", LONG, async ({ onTestFinished }) => {
  const { run, newest, stage } = await start(onTestFinished);
  const kinds = Array.from({ length: 24 }, (_, i) => `Kind${String.fromCharCode(65 + i)}_Ammo`);
  run({
    ...WORLD,
    weapons: Array.from({ length: 8 }, (_, i) => ({
      id: `Player${String.fromCharCode(65 + i)}Gun`,
      name: `Gun ${i}`,
      slot: i,
      loaded: 1,
      ammo: kinds.slice(i * 3, i * 3 + 3),
    })),
    bag: kinds.map((k, i) => [k, i + 1]),
    genes: Array.from({ length: 60 }, (_, i) => ({
      id: `T${String.fromCharCode(65 + (i % 26))}${i > 25 ? "x" : ""}${i > 51 ? "y" : ""}_Tonic`,
      name: `Tonic ${i}`,
      track: 2,
      worn: i < 12,
    })),
    tonicSlots: 12,
  });
  await until(() => {
    expect(newest("genes")?.list).toHaveLength(60);
    expect(newest("weapons")?.list).toHaveLength(8);
    expect(newest("place")).toBeDefined();
  }, 35_000);
  expect(newest("weapons").list.flatMap((w: { ammo: { n: number }[] }) => w.ammo.map((a) => a.n))).toEqual(kinds.map((_, i) => i + 1));
  await stage("playing");
});
