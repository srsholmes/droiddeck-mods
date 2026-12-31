// The real reading code (game-src/*.c, built for this machine) against a made-up game and a stand-in for DroidDeck.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildNative, checkBuilt, checkPort, checkVersion, replaceFile, startHelper, until } from "@mods/cli/testing";
import { afterAll, beforeAll, expect, test } from "vitest";
import { GAME, memory, type World } from "../game-src/test/memory.ts";
import { protocol } from "./protocol.ts";

/** What goes into the exe: not the tests. */
const SHIPPED = /^(?!.*\/test\/).*\.[ch]$/;
const mod = join(import.meta.dirname, "..");
const shared = mkdtempSync(join(tmpdir(), "biosds-"));
let program: string;

beforeAll(() => {
  program = buildNative(
    ["game.c", "ue.c"].map((f) => join(mod, "game-src", f)),
    ["-DSETTLE_MS=100u", "-DGONE_MS=1500u", "-DBLINK_MS=900u", "-DTICK_MS=150u", "-DRETRY_MS=1000u", "-DPATIENCE_MS=1500u"],
  );
}, 60_000);
afterAll(() => rmSync(shared, { recursive: true, force: true }));

/** A helper of its own for every test, so they run side by side. */
async function start(onTestFinished: (fn: () => void) => void, { slowMs = 0 } = {}) {
  const work = mkdtempSync(join(shared, "game-"));
  const file = join(work, "memory");
  const helper = await startHelper({
    program,
    args: (port) => [file, work, work, String(port)],
    env: { DROIDDECK_COMPANION_TOKEN: "secret", ...(slowMs && { SLOW_MS: String(slowMs) }) },
    protocol,
  });
  onTestFinished(helper.stop);
  return {
    ...helper,
    /** The game runs with this in memory; calling again changes it, quit() ends it. */
    run: (w: World) => replaceFile(file, memory(w)),
    quit: () => rmSync(file),
    stage: (s: string) => until(() => expect(helper.newest("status")).toEqual({ stage: s }), 15_000),
  };
}
const LONG = { timeout: 40_000 };
const TOPICS = ["vitals", "place", "weapons", "genes", "diaries"] as const;

test("the shipped helper was built from this source", () => checkBuilt(mod, { folders: ["game-src"], shared: ["game-link/native"], only: SHIPPED }));
test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: "game-src/game.c", pattern: /#define EXPORTER "([^"]+)"/ });
  checkPort(mod, { file: "game-src/game.c", pattern: /\.port = (\d+)/ });
});

const WORLD: World = {
  health: 61.2,
  maxHealth: 120,
  eve: 40,
  dollars: 214,
  adam: 80,
  bag: { MedHypo: 3, BioAmmoHypo: 5, Tin_Pellet: 24, Tin_Dart: 0, Chips: 2 },
  map: "9-Mill",
  title: "The Old Mill",
  areas: { Yard: "Mill Yard", Loft: "Hay Loft" },
  rooms: [
    { id: "Gate", area: "Yard", time: 3.5 },
    { id: "Stairs", area: "Loft", time: 0 },
    { id: "Barn", area: "Loft", time: 0 },
    { id: "Well", area: "Yard", time: 9 },
  ],
  room: "Barn",
  goals: [
    {
      name: "Reach the wheel",
      text: "Follow the water.\\nIt is loud.",
      room: "Well",
      levels: ["9-MILL"],
      hints: [
        ["one", "Look down"],
        ["two", "Look “up”"],
      ],
      hint: "two",
      parts: [
        { name: "Find a rope", active: true, of: 5, done: 2 },
        { name: "Already found", over: true },
        { name: "A secret", hidden: true, parts: [{ name: "A deeper secret" }] },
      ],
    },
    { name: "Over", over: true },
    { name: "Of another place", levels: ["8-Lake"] },
    { name: "Of any place", levels: [] },
  ],
  ammo: { Tin_Pellet: "Tin Pellets", Tin_Dart: "Darts" },
  weapons: [
    { id: "Stick", name: "Stick" },
    { id: "Popgun", name: "Popgun", rounds: 6, ammo: ["Tin_Pellet", "Tin_Dart"], in: "Tin_Pellet", held: true },
  ],
  slots: [3, 2, 1, 0],
  genes: [
    { id: "WarmHands", name: "Warm Hands", text: "Warms tea.", track: 1 },
    { id: "WarmHandsTwo", name: "Warm Hands 2", text: "Warms soup.", track: 1, before: "WarmHands" },
    { id: "SoftShoes", name: "Soft Shoes", effect: "Walks softly.", track: 2 },
    { id: "LongArms", name: "Long Arms", track: 2 },
    { id: "NotOwned", name: "Not owned", track: 3 },
  ],
  owned: ["WarmHands", "WarmHandsTwo", "SoftShoes", "LongArms"],
  worn: [["", "WarmHandsTwo"], ["SoftShoes"]],
  diaries: [
    {
      id: "Mill_Ma_Bread",
      name: "Bread",
      text: ["The first part.", "The second “part”."],
      who: "Mary Miller",
      face: "Ma",
      place: "The Old Mill",
      date: "May 1st",
    },
    { id: "Mill_Jo_Call", name: "A call", text: ["Hello?"], kind: "Radio", who: "Joe" },
  ],
};

test.concurrent("everything of a level, as the page gets it", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage, log } = await start(onTestFinished);
  run(WORLD);
  await stage("playing");
  await until(() => {
    for (const topic of TOPICS) expect(newest(topic)).toBeDefined();
  }, 25_000);
  expect(newest("hello")).toEqual({ exporter: "0.1.0", game: "Steam, December 2026" });
  await until(() => expect(newest("vitals")).toEqual({ health: 62, maxHealth: 120, eve: 40, maxEve: 100, dollars: 214, adam: 80, kits: 3, hypos: 5 }));
  expect(newest("place")).toEqual({
    title: "The Old Mill",
    map: "9-Mill",
    room: "Barn",
    area: "Hay Loft",
    seen: ["Gate", "Barn", "Well"],
    unseen: 1,
    goals: [
      { name: "Reach the wheel", text: "Follow the water.\u2029It is loud.", part: false, active: false, room: "Well", hint: "Look “up”" },
      { name: "Find a rope", part: true, active: true, done: 2, of: 5 },
      { name: "Of any place", part: false, active: false },
    ],
  });
  expect(newest("weapons").list).toEqual([
    { id: "Stick", name: "Stick", held: false, ammo: [] },
    {
      id: "Popgun",
      name: "Popgun",
      held: true,
      loaded: 6,
      ammo: [
        { id: "Tin_Pellet", name: "Tin Pellets", n: 24, in: true },
        { id: "Tin_Dart", name: "Darts", n: 0, in: false },
      ],
    },
  ]);
  expect(newest("genes").tracks).toEqual([
    { kind: "plasmid", slots: 3, worn: [{ id: "WarmHandsTwo", name: "Warm Hands 2", text: "Warms soup." }], spare: [] },
    { kind: "physical", slots: 2, worn: [{ id: "SoftShoes", name: "Soft Shoes", text: "Walks softly." }], spare: [{ id: "LongArms", name: "Long Arms" }] },
    { kind: "engineering", slots: 1, worn: [], spare: [] },
    { kind: "combat", slots: 0, worn: [], spare: [] },
  ]);
  expect(newest("diaries").list).toEqual([
    {
      id: "Mill_Ma_Bread",
      name: "Bread",
      kind: "diary",
      who: "Mary Miller",
      face: "Ma",
      place: "The Old Mill",
      date: "May 1st",
      text: "The first part.\u2029The second “part”.",
    },
    { id: "Mill_Jo_Call", name: "A call", kind: "radio", who: "Joe", text: "Hello?" },
  ]);
  await until(() => {
    const { calls: _c, kb: _k, slowest: _s, ...steps } = newest("steps");
    expect(new Set(Object.values(steps))).toEqual(new Set(["ok"]));
  });
  expect(log()).not.toMatch(/left out|layout: no|something else/);
});

test.concurrent("what is hidden, over or not met never leaves the game", LONG, async ({ onTestFinished }) => {
  const { newest, run, lines, log } = await start(onTestFinished);
  run(WORLD);
  await until(() => {
    for (const topic of TOPICS) expect(newest(topic)).toBeDefined();
  }, 25_000);
  for (const said of [lines.join("\n"), log()])
    expect(said).not.toMatch(/secret"|A secret|A deeper|Already found|"Over"|Not owned|Stairs|another place|Look down/);
});

test.concurrent("a tonic whose class the game loads later is named at once, and has its words then", LONG, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  run({ ...WORLD, unloaded: ["SoftShoes"] });
  await until(() => expect(newest("genes")?.tracks[1].worn).toEqual([{ id: "SoftShoes", name: "SoftShoes" }]), 25_000);
  run(WORLD);
  await until(() => expect(newest("genes").tracks[1].worn).toEqual([{ id: "SoftShoes", name: "Soft Shoes", text: "Walks softly." }]), 25_000);
});

test.concurrent("the first hint of a goal counts until the story names one", LONG, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const hints: [string, string][] = [
    ["one", "Look down"],
    ["two", "Look up"],
  ];
  run({ ...WORLD, goals: [{ name: "Reach the wheel", hints }] });
  await until(() => expect(newest("place")?.goals).toEqual([{ name: "Reach the wheel", part: false, active: false, hint: "Look down" }]), 20_000);
});

test.concurrent("after a load the classes of the game may be at each other's place", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished);
  const names = (w: string) =>
    newest("weapons")
      ?.list.map((g: { id: string }) => g.id)
      .join() === w;
  run({ ...WORLD, first: ["Popgun", "PlayerController", "Ability"] });
  await until(() => expect(names("Stick,Popgun")).toBe(true), 20_000);
  run({ player: false });
  await stage("loading");
  run({ ...WORLD, first: ["PlayerController", "Popgun", "Ability"] });
  await stage("playing");
  await until(() => expect(names("Stick,Popgun")).toBe(true), 20_000);
});

test.concurrent("a load that nobody saw is told by the level's clock", LONG, async ({ onTestFinished }) => {
  const { newest, run, lines } = await start(onTestFinished);
  run({ ...WORLD, first: ["Popgun", "Ability"], time: 600 });
  await until(() => expect(newest("weapons")?.list).toHaveLength(2), 20_000);
  const { session } = JSON.parse(lines.at(-1)!);
  run({ ...WORLD, first: ["Ability", "Popgun"], time: 60 });
  await until(() => expect(JSON.parse(lines.at(-1)!).session).not.toBe(session), 10_000);
  await until(() => expect(newest("weapons")?.list.map((g: { id: string }) => g.id)).toEqual(["Stick", "Popgun"]), 20_000);
});

test.concurrent("goals only of other places are shown after all", LONG, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  run({ ...WORLD, goals: [{ name: "Of another place", levels: ["8-Lake"] }] });
  await until(() => expect(newest("place")?.goals).toEqual([{ name: "Of another place", part: false, active: false }]), 20_000);
});

test.concurrent("many diaries come whole and in order, the oldest left out when there are too many letters", LONG, async ({ onTestFinished }) => {
  const { newest, run, log } = await start(onTestFinished);
  const many = Array.from({ length: 140 }, (_, i) => ({ id: `D_${i}`, name: `Diary ${i}`, text: [`${i} `.padEnd(2900, "ä")] }));
  run({ ...WORLD, diaries: many });
  await until(() => expect(newest("diaries")?.list.at(-1).name).toBe("Diary 139"), 35_000);
  const list = newest("diaries").list as { name: string }[];
  expect(list.length).toBeGreaterThan(80);
  expect(list.length).toBeLessThan(140);
  expect(list.map((d) => d.name)).toEqual(many.slice(-list.length).map((d) => d.name));
  expect(log()).toContain("diaries: 140 received");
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
    expect(newest("steps")).toMatchObject({ attached: "ok", build: "failed", player: "waiting" });
    expect(newest("hello").game).toBeUndefined();
    for (const topic of TOPICS) expect(newest(topic)).toBeUndefined();
  }
});

test.concurrent(
  "a field of the player that is missing, or is another kind of value, stops everything, and the log names it",
  LONG,
  async ({ onTestFinished }) => {
    for (const wrong of [{ gone: "ShockPlayer.ADAM" }, { other: "ShockPlayer.JournalEntries" }, { gone: "Controller.Pawn" }]) {
      const { newest, run, stage, log } = await start(onTestFinished);
      run({ ...WORLD, ...wrong });
      await stage("stopped");
      await until(() => expect(newest("steps")).toMatchObject({ player: "failed", note: "the game keeps its values otherwise than expected" }));
      for (const topic of TOPICS) expect(newest(topic)).toBeUndefined();
      expect(log()).toContain(`layout: no ${wrong.gone ?? wrong.other}`);
    }
  },
);

test.concurrent("a missing field costs only its part", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished);
  run({ ...WORLD, gone: "Quest.Hidden" });
  await stage("playing");
  await until(() => expect(newest("steps")).toMatchObject({ place: "failed", weapons: "ok", genes: "ok", diaries: "ok" }), 30_000);
  expect(newest("place")).toBeUndefined();
  await until(() => expect(newest("steps").note).toBe("the level and the goals could not be read"));
});

test.concurrent("a bag that can't be read: no counts are made up, and the weapons are off", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished);
  run({ ...WORLD, torn: "bag" });
  await stage("playing");
  await until(() => expect(newest("steps")).toMatchObject({ weapons: "failed", place: "ok" }), 30_000);
  expect(newest("vitals")).toEqual({ health: 62, maxHealth: 120, eve: 40, maxEve: 100, dollars: 214, adam: 80 });
  expect(newest("weapons")).toBeUndefined();
});

test.concurrent("a bag that can't be read to its end keeps what it had, and mixes nothing", LONG, async ({ onTestFinished }) => {
  const { newest, run, lines } = await start(onTestFinished);
  run({ ...WORLD, bag: { Chips: 1, MedHypo: 3, BioAmmoHypo: 5, Soap: 1 } });
  await until(() => expect(newest("vitals")).toMatchObject({ kits: 3, hypos: 5 }), 15_000);
  run({ ...WORLD, bag: { MedHypo: 3, BioAmmoHypo: 5, Soap: 1 }, torn: "last thing" }); // the others moved up
  await until(() => expect(newest("vitals").kits).toBeUndefined(), 10_000);
  const told = lines.filter((l) => l.includes('"t":"vitals"')).map((l) => JSON.parse(l).hypos);
  expect(new Set(told)).toEqual(new Set([5, undefined]));
});

test.concurrent("a goal that comes after a hundred hidden ones, as late in the game", LONG, async ({ onTestFinished }) => {
  const { newest, run, lines } = await start(onTestFinished);
  const hidden = Array.from({ length: 100 }, (_, i) => ({ name: `To come ${i}`, hidden: true }));
  run({ ...WORLD, goals: [...hidden, { name: "The last one" }] });
  await until(() => expect(newest("place")?.goals).toEqual([{ name: "The last one", part: false, active: false }]), 20_000);
  expect(lines.join("")).not.toContain("To come");
});

test.concurrent("a part of a goal goes where its goal goes", LONG, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  run({
    ...WORLD,
    goals: [{ name: "Here" }, { name: "Elsewhere", levels: ["8-Lake"], parts: [{ name: "Names no level", levels: [] }, { name: "Here after all" }] }],
  });
  await until(
    () =>
      expect(newest("place")?.goals).toEqual([
        { name: "Here", part: false, active: false },
        { name: "Here after all", part: false, active: false },
      ]),
    20_000,
  );
});

test.concurrent("nobody is played for a moment: the page stays", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage, lines } = await start(onTestFinished);
  run(WORLD);
  await stage("playing");
  await until(() => expect(newest("place")).toBeDefined(), 15_000);
  const { session } = JSON.parse(lines.at(-1)!);
  run({ ...WORLD, player: false });
  await new Promise((r) => setTimeout(r, 400));
  run({ ...WORLD, health: 50 });
  await until(() => expect(newest("vitals").health).toBe(50));
  expect(JSON.parse(lines.at(-1)!).session).toBe(session);
  expect(lines.join("")).not.toContain('"stage":"loading"');
});

test.concurrent("late in the game everything still comes soon, and health and the room at once", { timeout: 60_000 }, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const some = <T>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i));
  const late: World = {
    ...WORLD,
    rooms: some(45, (i) => ({ id: `Room_${i}x`, area: "Yard", time: i % 2 })),
    room: "Room_3x",
    goals: some(94, (i) => ({ name: `Goal ${i}`, hidden: i > 7, text: "Words", parts: some(3, (k) => ({ name: `Part ${k}` })) })),
    bag: Object.fromEntries(some(35, (i) => [`Thing_${i}x`, i])),
    ammo: Object.fromEntries(some(24, (i) => [`Ammo_${i}x`, `Ammo ${i}`])),
    weapons: some(8, (i) => ({ id: `Gun_${i}x`, name: `Gun ${i}`, rounds: 3, ammo: some(3, (k) => `Ammo_${i * 3 + k}x`), held: i === 1 })),
    genes: some(50, (i) => ({ id: `Gene_${i}x`, name: `Gene ${i}`, text: "Words", track: 1 + (i % 4) })),
    owned: some(50, (i) => `Gene_${i}x`),
    worn: [["Gene_0x"], ["Gene_1x"], [], []],
    diaries: some(200, (i) => ({ id: `Tape_${i}x`, name: `Tape ${i}`, text: ["One.", "Two.", "Three."], who: "Ann", place: "Here", date: "Today" })),
  };
  run(late);
  await until(() => {
    for (const topic of TOPICS.slice(0, 4)) expect(newest(topic)).toBeDefined();
  }, 25_000);
  await until(() => expect(newest("diaries")).toBeDefined(), 25_000);
  await new Promise((r) => setTimeout(r, 2000));
  for (const health of [90, 80, 70]) {
    const from = performance.now();
    run({ ...late, health });
    await until(() => expect(newest("vitals").health).toBe(health));
    expect(performance.now() - from).toBeLessThan(1300);
  }
  for (const room of ["Room_5x", "Room_7x", "Room_9x"]) {
    const from = performance.now();
    run({ ...late, room });
    await until(() => expect(newest("place").room).toBe(room));
    expect(performance.now() - from).toBeLessThan(2000);
  }
});

test.concurrent("values that can't be are left out", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage, log } = await start(onTestFinished);
  run({ ...WORLD, health: Number.NaN, eve: -4, dollars: -7 });
  await stage("playing");
  await until(() => expect(newest("vitals")).toEqual({ maxHealth: 120, maxEve: 100, adam: 80, kits: 3, hypos: 5 }), 15_000);
  expect(log()).toContain("left out: health");
});

test.concurrent("menu, a level, a loading screen, another save at the same place in memory, the menu", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage, lines } = await start(onTestFinished);
  run(WORLD);
  await stage("playing");
  await until(() => expect(newest("weapons")?.list).toHaveLength(2), 20_000);
  const { session } = JSON.parse(lines.at(-1)!);
  run({ player: false });
  await stage("loading");
  expect(newest("vitals").dollars).toBe(214); // the last screen stays
  run({ ...WORLD, dollars: 9, weapons: [], ammo: {}, diaries: [], owned: [], worn: [], goals: [] });
  await stage("playing");
  await until(() => {
    expect(newest("vitals")).toMatchObject({ dollars: 9 });
    expect(newest("weapons")).toEqual({ list: [] });
    expect(newest("diaries")).toEqual({ list: [] });
    expect(newest("place").goals).toEqual([]);
  }, 20_000);
  expect(JSON.parse(lines.at(-1)!).session).not.toBe(session);
  run({ player: false });
  await stage("menu");
});

test.concurrent("a way to the player that ends early is the menu, not a failure", LONG, async ({ onTestFinished }) => {
  for (const missing of ["engine", "client", "views", "controller"] as const) {
    const { run, stage } = await start(onTestFinished);
    run({ player: false, missing });
    await stage("menu");
    run(WORLD);
    await stage("playing");
  }
});

test.concurrent("the menu's own world is no level, and someone else than the player is waited out", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished);
  run({ ...WORLD, player: "SomeoneElse" });
  await stage("menu");
  await new Promise((r) => setTimeout(r, 1200));
  expect(newest("status")).toEqual({ stage: "menu" });
  expect(newest("vitals")).toBeUndefined();
  run({ ...WORLD, map: "Entry" });
  await new Promise((r) => setTimeout(r, 1200));
  expect(newest("status")).toEqual({ stage: "menu" });
  expect(newest("vitals")).toBeUndefined();
  run(WORLD);
  await stage("playing");
});

test.concurrent("what worked and then fails is no longer told, until it works again or the next load", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished);
  run(WORLD);
  await until(() => expect(newest("steps")).toMatchObject({ place: "ok", diaries: "ok" }), 25_000);
  run({ ...WORLD, torn: "goals" });
  await until(() => expect(newest("steps").place).toBe("failed"), 15_000);
  run(WORLD);
  await until(() => expect(newest("steps").place).toBe("ok"), 15_000);
  run({ ...WORLD, torn: "goals" });
  await until(() => expect(newest("steps").place).toBe("failed"), 15_000);
  run({ player: false });
  await stage("loading");
  run(WORLD);
  await until(() => expect(newest("steps").place).toBe("ok"), 25_000);
});

test.concurrent("a new level that is not complete at once has not failed", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage, log } = await start(onTestFinished);
  run({ ...WORLD, torn: "goals" });
  await stage("playing");
  await new Promise((r) => setTimeout(r, 1200));
  run(WORLD);
  await until(() => expect(newest("steps").place).toBe("ok"), 15_000);
  expect(log()).not.toContain("FAILED");
});

test.concurrent("the game ends and starts again", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage, quit } = await start(onTestFinished);
  run(WORLD);
  await stage("playing");
  quit();
  await stage("starting");
  expect(newest("hello")).toEqual({ exporter: "0.1.0" });
  run({ ...WORLD, health: 12 });
  await stage("playing");
  await until(() => expect(newest("vitals")).toMatchObject({ health: 12 }), 15_000);
});

test.concurrent("reading that would slow the game down stops", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished, { slowMs: 30 });
  run(WORLD);
  await stage("stopped");
  expect(newest("steps").note).toBeTruthy();
});
