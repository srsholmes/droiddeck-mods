// The real reading code (game-src/*.c, built for this machine) against a made-up game and a stand-in for DroidDeck.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { buildNative, checkBuilt, checkPort, checkVersion, replaceFile, startHelper, until } from "@mods/cli/testing";
import { GAME, memory, type World } from "../game-src/test/memory.ts";
import { protocol } from "./protocol.ts";

/** What goes into the exe: not the tests. */
const SHIPPED = /^(?!.*\/test\/).*\.[ch]$/;
const mod = join(import.meta.dirname, "..");
const shared = mkdtempSync(join(tmpdir(), "dishds-"));
let program: string;

beforeAll(() => {
  program = buildNative(
    ["game.c", "ue.c"].map((f) => join(mod, "game-src", f)),
    ["-DSETTLE_MS=100u", "-DGONE_MS=1500u", "-DTICK_MS=150u"],
  );
}, 60_000);
afterAll(() => rmSync(shared, { recursive: true, force: true }));

/** A helper of its own for every test, so they run side by side. */
async function start(onTestFinished: (fn: () => void) => void, { slowMs = 0, token = "secret" } = {}) {
  const work = mkdtempSync(join(shared, "game-"));
  const file = join(work, "memory");
  const helper = await startHelper({
    program,
    args: (port) => [file, work, work, String(port)],
    env: { DROIDDECK_COMPANION_TOKEN: token, ...(slowMs && { SLOW_MS: String(slowMs) }) },
    protocol,
  });
  onTestFinished(helper.stop);
  return {
    ...helper,
    /** The game runs with this in memory; calling again changes it, quit() ends it. */
    run: (w: World) => replaceFile(file, memory(w)),
    quit: () => rmSync(file),
    stage: (s: string) => until(() => expect(helper.newest("status")).toEqual({ stage: s }), 12_000),
  };
}
const LONG = { timeout: 30_000 };

test("the shipped helper was built from this source", () => checkBuilt(mod, { folders: ["game-src"], shared: ["game-link/native"], only: SHIPPED }));
test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: "game-src/game.c", pattern: /#define EXPORTER "([^"]+)"/ });
  checkPort(mod, { file: "game-src/game.c", pattern: /\.port = (\d+)/ });
});

const WORLD: World = {
  health: 52,
  mana: 60,
  mission: 1,
  goals: [
    {
      text: "Reach the old mill",
      state: 0,
      tasks: [
        { text: "Find a way over the wall", state: 2 },
        { text: "Open the gate", state: 1, status: "1/2" },
        { text: "Not begun", state: 0 },
        { text: "A secret not begun", state: 0, hidden: true },
        { text: "A secret", state: 1, hidden: true },
        { text: "Feed the cat", state: 3, optional: true },
      ],
    },
    { text: "Hidden goal", state: 0, hidden: true, tasks: [] },
    { text: "Bring back the lamp", state: 1, optional: true, tasks: [] },
  ],
  active: [
    { kind: 2, level: 2, mana: 0, costs: [0, 3] },
    { kind: 6, level: 1, mana: 20, costs: [1, 5] },
    { kind: 5, level: 0, mana: 50, costs: [3, 7] },
    { kind: 12, level: 0, mana: 0, costs: [0, 0] },
  ],
  passive: [
    { kind: 8, level: 1, costs: [0, 1, 3] },
    { kind: 11, level: -1, costs: [0, 2, 4] },
  ],
  ammo: [
    [7, 10],
    [0, 0],
    [0, 15],
  ],
  elixirs: [3, 1],
  things: [
    { id: "coins", n: 415 },
    { id: "runes", n: 4 },
    { id: "Pocket Mirror", n: 2, section: 4, text: "Shiny.\r\nVery “shiny”.", icon: "Mirror" },
    { id: "A long letter", n: 1, section: 8 },
    { id: "Not to see", n: 1, section: 1, hidden: true },
  ],
  upgrades: [{ name: "Better Boots", text: "Quieter.", icon: "Upg_Boots" }],
  keys: [{ name: "Mill Key", text: "It is heavy." }, { name: "Barn Key" }],
  charms: [
    [{ name: "Tin Heart", text: "A bit more" }],
    [
      { name: "Low Tide I", text: "Swim" },
      { name: "Low Tide II", text: "Swim more" },
    ],
  ],
  specialCharms: [[{ name: "Odd One", text: "Only here" }]],
  own: [
    { which: 1, level: 1 },
    { which: 10_000_000, level: 0 },
    { which: 0, level: 0 },
  ],
  slots: [2, -1, 1],
  counts: [
    [28, 2, 0],
    [3, 0, 0],
    [34, 1, 5],
    [33, 212, 1480],
    [26, 9, 0],
  ],
};

test.concurrent("everything of a mission, as the page gets it", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage, log } = await start(onTestFinished);
  run(WORLD);
  await stage("playing");
  await until(() => {
    for (const topic of ["mission", "powers", "gear", "charms", "counts"]) expect(newest(topic)).toBeDefined();
  }, 15_000);
  expect(newest("hello")).toEqual({ exporter: "0.1.0", game: "Steam, February 2022" });
  expect(newest("mission")).toEqual({
    number: 1,
    name: "Mission 1",
    image: "Picture_1_Large",
    map: "L_Mill_P",
    chapter: "Title of Chapter_A",
    goals: [
      {
        text: "Reach the old mill",
        state: "active",
        optional: false,
        tasks: [
          { text: "Find a way over the wall", state: "done", optional: false },
          { text: "Open the gate", state: "active", optional: false, status: "1/2" },
          { text: "Not begun", state: "active", optional: false },
          { text: "Feed the cat", state: "failed", optional: true },
        ],
      },
      { text: "Bring back the lamp", state: "done", optional: true, tasks: [] },
    ],
  });
  await until(() => expect(newest("vitals")).toEqual({ fighting: false, health: 52, maxHealth: 70, mana: 60, maxMana: 100, healthElixirs: 3, manaElixirs: 1 }));
  expect(newest("powers").list).toEqual([
    { id: "Blink", level: 2, active: true },
    { id: "DarkVision", level: 1, active: true, mana: 20, cost: 5 },
    { id: "Possess", level: 0, active: true, mana: 50, cost: 3 },
    { id: "Vitality", level: 1, active: false, cost: 3 },
    { id: "ShadowKill", level: 0, active: false, cost: 2 },
  ]);
  expect(newest("gear")).toEqual({
    coins: 415,
    runes: 4,
    ammo: [
      { id: "bullet", n: 7, of: 10 },
      { id: "bolt", n: 0, of: 15 },
    ],
    things: [{ kind: "gadget", n: 2, name: "Pocket Mirror", text: "Shiny. Very “shiny”.", icon: "Mirror" }],
    upgrades: [{ name: "Better Boots", text: "Quieter.", icon: "Upg_Boots" }],
    keys: [{ name: "Mill Key", text: "It is heavy." }, { name: "Barn Key" }],
  });
  expect(newest("charms").own).toEqual([
    { name: "Low Tide II", text: "Swim more", worn: false },
    { name: "Odd One", text: "Only here", worn: true },
    { name: "Tin Heart", text: "A bit more", worn: true },
  ]);
  expect(newest("counts")).toEqual({ hostiles: { n: 2 }, alarms: { n: 0 }, runes: { n: 1, of: 5 }, coins: { n: 212, of: 1480 } });
  await until(() => {
    const { calls: _c, kb: _k, slowest: _s, ...steps } = newest("steps");
    expect(new Set(Object.values(steps))).toEqual(new Set(["ok"]));
  });
  expect(log()).not.toMatch(/left out|is not at/);
});

test.concurrent("what is over shows only in the chapters it belongs to, as in the game's journal", LONG, async ({ onTestFinished }) => {
  const goals = [
    { text: "Long over", state: 1, chapters: ["Chapter_A"], tasks: [] },
    { text: "Long failed", state: 2, chapters: ["Chapter_A"], tasks: [] },
    { text: "Over here", state: 1, chapters: ["Chapter_A", "Chapter_B"], tasks: [] },
    { text: "Over, for everywhere", state: 1, tasks: [] },
    { text: "Still open", state: 0, chapters: ["Chapter_A"], tasks: [] },
  ];
  for (const mapInWorld of [false, true]) {
    const { newest, run } = await start(onTestFinished);
    const texts = () => newest("mission")?.goals.map((g: { text: string }) => g.text);
    run({ ...WORLD, goals, chapter: "Chapter_B", mapInWorld });
    await until(() => expect(texts()).toEqual(["Over here", "Over, for everywhere", "Still open"]), 15_000);
    run({ ...WORLD, goals, chapter: "Chapter_A", mapInWorld });
    await until(() => expect(texts()).toEqual(goals.map((g) => g.text)), 15_000);
  }
});

test.concurrent("the list of chapters is elsewhere: only what is over in some chapters is missing", LONG, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const goals = [
    { text: "Over here", state: 1, chapters: ["Chapter_A"], tasks: [] },
    { text: "Open", state: 0, chapters: ["Chapter_A"], tasks: [] },
  ];
  run({ ...WORLD, goals, moved: "DishonoredMapInfo.m_pChapters" });
  await until(() => expect(newest("mission")?.goals.map((g: { text: string }) => g.text)).toEqual(["Open"]), 15_000);
  await until(() => expect(newest("steps").mission).toBe("ok"));
});

test.concurrent("many finished goals and tasks of earlier missions do not push out the new one", LONG, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  const old = Array.from({ length: 50 }, (_, i) => ({
    text: `Old ${i}`,
    state: 1,
    ...(i > 9 && { chapters: ["Chapter_A"] }),
    tasks: Array.from({ length: 9 }, () => ({ text: "Done", state: 2 })),
  }));
  run({ ...WORLD, chapter: "Chapter_B", goals: [...old, { text: "New", state: 0, tasks: [{ text: "Now", state: 1 }] }] });
  await until(() => expect(newest("mission")?.goals.at(-1)).toMatchObject({ text: "New", tasks: [{ text: "Now" }] }), 20_000);
  expect(newest("mission").goals).toHaveLength(11);
});

test.concurrent("the main menu is no mission, though Corvo is there; a map that is still loading is not played", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage, lines, log } = await start(onTestFinished);
  run({ ...WORLD, map: "Dishonored_MainMenu" });
  await stage("menu");
  await new Promise((r) => setTimeout(r, 1500));
  run({ ...WORLD, map: "L_Mill_P", mapLoading: true });
  await until(() => expect(log()).toContain("being loaded"));
  expect(lines.join()).not.toContain('"playing"');
  for (const topic of ["mission", "vitals", "gear"]) expect(newest(topic)).toBeUndefined();
  run(WORLD);
  await stage("playing");
  await until(() => expect(newest("mission")?.map).toBe("L_Mill_P"), 12_000);
  // another map with the same player and world is a new session, and the first one has a painting of its own
  const { session } = JSON.parse(lines.at(-1)!);
  run({ ...WORLD, mission: -1, map: "L_Tower_P" });
  await until(() => expect(newest("mission")).toMatchObject({ map: "L_Tower_P", image: "MissionsScreen_EmpressTower_Large" }), 12_000);
  expect(JSON.parse(lines.at(-1)!).session).not.toBe(session);
  expect(log()).toMatch(/mission: number -1, map L_Tower_P, chapter Chapter_A "Title of Chapter_A"/);
  run({ ...WORLD, map: "Dishonored_MainMenu" });
  await stage("menu");
});

test.concurrent("where the map can't be read the mission is told without it", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished);
  run({ ...WORLD, moved: "LevelStreaming.PackageName" });
  await stage("playing");
  await until(() => expect(newest("mission")).toMatchObject({ number: 1, name: "Mission 1" }), 12_000);
  expect(newest("mission").map).toBeUndefined();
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
    for (const topic of ["mission", "vitals", "powers", "gear", "charms", "counts"]) expect(newest(topic)).toBeUndefined();
  }
});

test.concurrent("a field of the player that is elsewhere stops everything, and the log names it", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage, log } = await start(onTestFinished);
  run({ ...WORLD, moved: "DishonoredPlayerPawn.m_Mana" });
  await stage("stopped");
  await until(() => expect(newest("steps")).toMatchObject({ layout: "failed", note: "the game keeps its values elsewhere than expected" }));
  expect(newest("vitals")).toBeUndefined();
  expect(log()).toContain("DishonoredPlayerPawn.m_Mana is not at a60");
});

test.concurrent("a field that is elsewhere in the bag costs only what is in the bag", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished);
  run({ ...WORLD, moved: "DisAbstractItem.m_ItemName" });
  await stage("playing");
  await until(() => expect(newest("steps")).toMatchObject({ gear: "failed", mission: "ok", powers: "ok", charms: "ok" }), 25_000);
  expect(newest("gear")).toBeUndefined();
  await until(() => expect(newest("steps").note).toBe("what is carried could not be read"));
  expect(newest("mission").goals).toHaveLength(2);
});

test.concurrent("menu, a mission, a loading screen, another save at the same place in memory, the menu", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished);
  run({ player: false });
  await stage("menu");
  run(WORLD);
  await stage("playing");
  await until(() => expect(newest("gear")?.keys).toHaveLength(2), 15_000);
  run({ player: false });
  await stage("loading");
  expect(newest("gear").coins).toBe(415);
  // everything it remembered of the last player is asked for again
  run({ ...WORLD, health: 10, things: WORLD.things!.map((t) => (t.id === "Pocket Mirror" ? { ...t, id: "Brass Cog" } : t)), own: [] });
  await stage("playing");
  await until(() => expect(newest("gear")).toMatchObject({ coins: 415, things: [{ name: "Brass Cog" }] }), 12_000);
  await until(() => expect(newest("charms")).toEqual({ own: [] }));
  run({ player: false });
  await stage("menu");
});

/** The session of the last line, and the topics it has had. */
const last = (lines: string[]) => {
  const all = lines.slice(1).map((l) => JSON.parse(l) as { t: string; session: string });
  const { session } = all.at(-1)!;
  return { session, topics: all.filter((m) => m.session === session).map((m) => m.t) };
};

test.concurrent("a loading screen is never called the menu, and after it the page starts from nothing", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage, lines } = await start(onTestFinished);
  run(WORLD);
  await stage("playing");
  for (let i = 0; i < 8; i++) {
    await until(() => expect(last(lines).topics).toContain("mission"), 12_000);
    const before = last(lines).session;
    const from = lines.length;
    run({ player: false });
    await until(() => expect(newest("status").stage).not.toBe("playing"));
    expect(newest("status")).toEqual({ stage: "loading" });
    run({ ...WORLD, health: 20 + i });
    await stage("playing");
    expect(lines.slice(from).join()).not.toContain('"menu"');
    expect(last(lines).session).not.toBe(before);
  }
});

test.concurrent("a pointer to nothing, or to something else, is waited out", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished);
  run(WORLD);
  await stage("playing");
  for (const odd of [{ dangling: true }, { player: "Pawn" }]) {
    run({ ...WORLD, ...odd });
    await stage("loading");
    await stage("menu"); // well after six looks
    run({ ...WORLD, health: 41, fighting: true });
    await stage("playing");
    await until(() => expect(newest("vitals")).toMatchObject({ health: 41, fighting: true }));
  }
  expect(newest("steps")).toMatchObject({ player: "ok" });
});

test.concurrent("what worked and then fails is no longer told, and stays off until the next load", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished);
  run(WORLD);
  await stage("playing");
  await until(() => {
    expect(newest("vitals").healthElixirs).toBe(3);
    expect(newest("counts")).toMatchObject({ hostiles: { n: 2 } });
  }, 12_000);
  run({ ...WORLD, bagGone: true, countsGone: true });
  await until(() => {
    expect(newest("steps").gear).toBe("failed");
    expect(newest("vitals").healthElixirs).toBeUndefined();
    expect(newest("counts")).toEqual({});
  }, 12_000);
  run({ ...WORLD, health: 33 });
  await until(() => expect(newest("vitals").health).toBe(33));
  await new Promise((r) => setTimeout(r, 1500)); // two rounds of all parts
  expect(newest("steps").gear).toBe("failed");
  expect(newest("counts")).toEqual({});
  run({ player: false });
  await stage("loading");
  run(WORLD);
  await until(() => expect(newest("steps").gear).toBe("ok"), 12_000);
});

test.concurrent("a bag that is something else is a failure, not a long wait", LONG, async ({ onTestFinished }) => {
  const { newest, run } = await start(onTestFinished);
  run({ ...WORLD, bagIs: "DisKeyRing" });
  await until(() => expect(newest("steps")).toMatchObject({ gear: "failed", mission: "ok" }), 20_000);
});

test.concurrent("Daud's campaigns are said to be something else, and nothing of them is told", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished);
  run({ ...WORLD, player: "DisDLC06PlayerPawn" });
  await stage("other");
  await new Promise((r) => setTimeout(r, 1500));
  for (const topic of ["mission", "vitals", "gear"]) expect(newest(topic)).toBeUndefined();
});

test.concurrent("before the Outsider: no mana, no powers, nothing carried", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished);
  run({ mission: -1, maxMana: 0, goals: [] });
  await stage("playing");
  await until(() => {
    expect(newest("mission")).toEqual({ number: -1, image: "MissionsScreen_Mill_Large", map: "L_Mill_P", chapter: "Title of Chapter_A", goals: [] });
    expect(newest("powers")).toEqual({ list: [] });
    expect(newest("gear")).toEqual({ coins: 0, runes: 0, ammo: [], things: [], upgrades: [], keys: [] });
    expect(newest("charms")).toEqual({ own: [] });
    expect(newest("vitals")).toEqual({ fighting: false, health: 70, maxHealth: 70, healthElixirs: 0, manaElixirs: 0 });
  }, 15_000);
});

test.concurrent("values that can't be are left out, and the log says which", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage, log } = await start(onTestFinished);
  run({
    ...WORLD,
    health: 900,
    active: [{ kind: 2, level: 9, mana: 0, costs: [0, 3] }, WORLD.active![1]!],
    own: [
      { which: 77, level: 0 },
      { which: 1, level: 5 },
      { which: 0, level: 0 },
    ],
    goals: [{ text: "Good", state: 0, tasks: [{ text: "Bad", state: 40 }] }],
  });
  await stage("playing");
  await until(() => {
    expect(newest("vitals")).toMatchObject({ fighting: false, mana: 60 });
    expect(newest("vitals").health).toBeUndefined();
    expect(newest("powers").list.map((p: { id: string }) => p.id)).toEqual(["DarkVision", "Vitality", "ShadowKill"]);
    expect(newest("charms").own.map((c: { name: string }) => c.name)).toEqual(["Tin Heart"]);
    expect(newest("mission").goals).toEqual([{ text: "Good", state: "active", optional: false, tasks: [] }]);
  }, 15_000);
  for (const said of ["health", "Blink", "a bone charm", "the level of a bone charm", "the state of a task"]) expect(log()).toContain(`left out: ${said}`);
});

test.concurrent("a bag that can't be read is given up after three looks; the rest goes on", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage, log } = await start(onTestFinished);
  run({ ...WORLD, bagGone: true });
  await stage("playing");
  await until(() => expect(newest("steps")).toMatchObject({ gear: "failed", mission: "ok" }), 25_000);
  run({ ...WORLD, bagGone: true, health: 33 });
  await until(() => expect(newest("vitals").health).toBe(33));
  expect(log().match(/step gear: FAILED/g)).toHaveLength(1);
});

test.concurrent("a full bag stays inside the reading budget", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished);
  const things = Array.from({ length: 90 }, (_, i) => ({ id: `Thing ${i}`, n: 1, section: 4, text: "x".repeat(300) }));
  run({ ...WORLD, things });
  await stage("playing");
  await until(() => expect(newest("gear")?.things).toHaveLength(90), 25_000);
  await until(() => expect(newest("steps").calls).toBeGreaterThan(0));
  expect(newest("steps").calls).toBeLessThanOrEqual(240);
});

test.concurrent("after a lost link everything current is sent again", LONG, async ({ onTestFinished }) => {
  const { newest, run, lines, hangUp } = await start(onTestFinished);
  run(WORLD);
  const all = Object.keys(protocol.topics);
  await until(() => expect(all.filter((t) => !newest(t))).toEqual([]), 20_000);
  lines.length = 0;
  hangUp();
  await until(() => expect(newest("charms")).toBeDefined());
  expect(lines[0]).toBe("secret");
  const first = lines.slice(1, 10).map((l) => JSON.parse(l).t);
  expect(first[0]).toBe("hello");
  expect(first).toEqual(all);
});

test.concurrent("a new game start is a new session", LONG, async ({ onTestFinished }) => {
  const { newest, run, lines, quit, stage } = await start(onTestFinished);
  run(WORLD);
  await stage("playing");
  const first = JSON.parse(lines.at(-1)!).session;
  quit();
  await stage("starting");
  expect(JSON.parse(lines.at(-1)!).session).not.toBe(first);
  expect(newest("hello").game).toBeUndefined();
});

test.concurrent("reads that take too long stop the reading", LONG, async ({ onTestFinished }) => {
  const { newest, run, stage } = await start(onTestFinished, { slowMs: 10 });
  run(WORLD);
  await until(() => expect(newest("status")).toEqual({ stage: "stopped" }), 25_000);
  await stage("stopped");
  await until(() => expect(newest("steps").note).toMatch(/too slow/));
});

test.concurrent("without a token the log says why DroidDeck will not listen", LONG, async ({ onTestFinished }) => {
  const { log } = await start(onTestFinished, { token: "" });
  await until(() => expect(log()).toMatch(/gave no token/));
});
