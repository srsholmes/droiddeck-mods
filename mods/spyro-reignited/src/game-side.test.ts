// The real reading code (game-src, built for this machine) against a made-up game and a stand-in for DroidDeck.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { buildNative, checkBuilt, checkPort, checkVersion, replaceFile, startHelper, until } from "@mods/cli/testing";
import { type Entry, ITEM, KIND, type Scene, spyro, STATE } from "../game-src/test/memory.ts";
import { protocol } from "./protocol.ts";

const mod = join(import.meta.dirname, "..");
const shared = mkdtempSync(join(tmpdir(), "spyrods-"));
let program: string;
beforeAll(
  () =>
    void (program = buildNative(
      [join(mod, "game-src/game.c"), join(mod, "game-src/ue.c")],
      ["-DSETTLE_MS=50u", "-DAGAIN_MS=100u", "-DTICK_MS=100u", "-DSAVE_MS=200u"],
    )),
  60_000,
);
afterAll(() => rmSync(shared, { recursive: true, force: true }));

test("the shipped helper was built from this source", () =>
  checkBuilt(mod, {
    folders: ["game-src"],
    shared: ["game-link/native"],
    only: /^(?!.*\/test\/).*\.[ch]$/,
  }));
test("version and port are the same on both sides", () => {
  checkVersion(mod, {
    file: "game-src/game.c",
    pattern: /#define EXPORTER "([^"]+)"/,
  });
  checkPort(mod, { file: "game-src/game.c", pattern: /\.port = (\d+)/ });
});

/** A helper of its own for every test, so they run side by side. */
async function start(onTestFinished: (fn: () => void) => void, slowMs = 0) {
  const work = mkdtempSync(join(shared, "game-"));
  const memory = join(work, "memory");
  const helper = await startHelper({
    program,
    args: (port) => [memory, work, work, String(port)],
    env: { DROIDDECK_COMPANION_TOKEN: "secret", ...(slowMs && { SLOW_MS: String(slowMs) }) },
    protocol,
  });
  onTestFinished(helper.stop);
  return {
    ...helper,
    run: (scene: Scene) => replaceFile(memory, spyro(scene)),
    quit: () => rmSync(memory),
    /** Runs the game like this until the check holds. */
    see: (scene: Scene, check: () => void) => (replaceFile(memory, spyro(scene)), until(check, 15_000)),
  };
}
const slow = { timeout: 30_000 };
/** All levels of the save were read. */
const whole = (levels: { partial?: boolean } | undefined) => levels !== undefined && !levels.partial;

const STONE_HILL = "/LS102_StoneHill/Maps/";
const ARTISANS = "/LS101_ArtisansHome/Maps/";
const free = (name: string) => ({
  kind: ITEM.dragon,
  params: [[name, 1]] as [string, number][],
});
const stoneHill: Entry = {
  gems: {
    [KIND.red]: 20,
    [KIND.green]: 14,
    [KIND.blue]: 9,
    [KIND.yellow]: 3,
    [KIND.purple]: 2,
  }, // 20 + 28 + 45 + 30 + 50
  items: [free("Ember"), free("Rowan"), { kind: ITEM.egg }, { ...free("Bracken"), collected: false }, { kind: 1 }],
};
const all: Entry = {
  items: [
    { kind: ITEM.life, params: [["", 26]] },
    {
      kind: ITEM.skill,
      collected: false,
      params: [
        ["a", 0],
        ["b", 0],
        ["c", 0],
      ],
    },
  ],
};
/** In Stone Hill, in the first save of game 1. */
const first: Scene = {
  level: STONE_HILL,
  floats: { "slot.index": 0, "game.index": 0 },
  saves: {
    0: {
      Global: all,
      [ARTISANS]: { gems: { [KIND.red]: 100 } },
      [STONE_HILL]: stoneHill,
    },
  },
};
const inFirst = (levels: Record<string, Entry>): Scene => ({
  ...first,
  saves: { 0: { ...first.saves![0], ...levels } },
});

test.concurrent("token first, then hello; beats while nothing happens", slow, async ({ onTestFinished }) => {
  const { newest, lines, log } = await start(onTestFinished);
  await until(() => expect(newest("status")).toEqual({ stage: "starting" }));
  expect(lines[0]).toBe("secret");
  expect(lines[1]).toContain('"t":"hello"');
  await until(() => expect(lines.at(-1)).toContain('"t":"beat"'));
  expect(log()).not.toContain("secret");
});

test.concurrent("a level: what was found in it and in the others, lives, skill points", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  await see(first, () => expect(whole(newest("levels"))).toBe(true));
  expect(newest("status")).toEqual({ stage: "playing" });
  expect(newest("place")).toEqual({ active: true, id: 102 });
  expect(newest("levels")).toEqual({
    game: 1,
    list: [
      { id: 101, gems: 100 },
      { id: 102, gems: 173, dragons: 2, eggs: 1 },
    ],
  });
  expect(newest("here")).toEqual({ id: 102, names: ["Ember", "Rowan"] });
  expect(newest("save")).toEqual({
    game: 1,
    state: "known",
    slot: 1,
    lives: 26,
    skillPoints: 3,
  });
  await until(() =>
    expect(newest("steps")).toMatchObject({
      attached: "ok",
      build: "ok",
      names: "ok",
      game: "ok",
      save: "ok",
    }),
  );
  expect(newest("hello").game).toBe("Steam, 1234abcd");
});

test.concurrent("a find shows at once, one in another level a little later", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  await see(first, () => expect(newest("save")?.state).toBe("known"));
  await see(
    inFirst({
      [STONE_HILL]: {
        ...stoneHill,
        items: [...stoneHill.items!, free("Cinder")],
      },
      [ARTISANS]: { gems: { [KIND.red]: 90 } },
    }),
    () => {
      expect(newest("here").names).toEqual(["Ember", "Rowan", "Cinder"]);
      expect(newest("levels").list).toEqual([
        { id: 101, gems: 90 },
        { id: 102, gems: 173, dragons: 3, eggs: 1 },
      ]);
    },
  );
});

const many = (n: number) => Array.from({ length: n }, () => ({ kind: 1 }));
test.concurrent("one very large level on a slow handheld: read a little at a time, never stopped", { timeout: 60_000 }, async ({ onTestFinished }) => {
  const { newest, see, log } = await start(onTestFinished, 1);
  await see(inFirst({ [STONE_HILL]: { ...stoneHill, items: [...stoneHill.items!, ...many(600)] } }), () => expect(newest("status")?.stage).toBe("playing"));
  await until(() => expect(newest("save")?.state).toBe("known"), 20_000);
  await new Promise((done) => setTimeout(done, 12_000));
  expect(newest("status"), log()).toEqual({ stage: "playing" });
});
test.concurrent("a large save on a slow handheld does not stop it either, and the menu is seen meanwhile", { timeout: 60_000 }, async ({ onTestFinished }) => {
  const { newest, see, log } = await start(onTestFinished, 1);
  const ids = [103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120];
  const big = inFirst(Object.fromEntries([...ids.map((id) => [`/LS${id}_Some/Maps/`, { items: many(250) }]), [STONE_HILL, stoneHill]]));
  await see(big, () => expect(newest("place")).toEqual({ active: true, id: 102 }));
  await new Promise((done) => setTimeout(done, 13_000));
  expect(newest("status"), log()).toEqual({ stage: "playing" });
  expect(newest("save")).toMatchObject({ state: "known" }); // the level that is played is there at once
  expect(newest("levels")).toMatchObject({ partial: true });
  expect(newest("levels").list[0]).toMatchObject({ id: 102, gems: 173 });
  const began = Date.now();
  await see({ ...big, state: STATE.menu }, () => expect(newest("status").stage).toBe("menu"));
  expect(Date.now() - began).toBeLessThan(3000);
});
test.concurrent("another save in the same slot: nothing of the old one stays", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  await see(first, () => expect(newest("levels")?.list).toHaveLength(2));
  await see({ ...first, saves: { 0: { Global: all, [STONE_HILL]: stoneHill } } }, () =>
    expect(newest("levels").list).toEqual([{ id: 102, gems: 173, dragons: 2, eggs: 1 }]),
  );
});

test.concurrent("games 2 and 3: orbs, talisman, eggs with names, prizes and the best time", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const idol: Entry = {
    gems: {
      [KIND.s2Red]: 3,
      [KIND.s2Green]: 1,
      [KIND.s2Purple]: 1,
      [KIND.s2Yellow]: 1,
      [KIND.s2Magenta]: 1,
    },
    items: [{ kind: ITEM.orb }, { kind: ITEM.talisman }],
  };
  const ocean: Entry = {
    items: [{ kind: ITEM.orb }, { kind: ITEM.prize2 }, { kind: ITEM.prize2 }, { kind: ITEM.flight, params: [["best time", 92.55]] }],
  };
  const saves = {
    4: {
      "/LS203_IdolSprings/Maps/": idol,
      "/LS209_OceanSpeedway/Maps/": ocean,
    },
  };
  const floats = { "slot.index": 1, "game.index": 1, other: 5 };
  await see({ level: "/LS209_OceanSpeedway/Maps/", floats, saves }, () => {
    expect(newest("here")).toEqual({ id: 209, names: [], best: 92.55 });
    expect(whole(newest("levels"))).toBe(true);
  });
  expect(newest("levels").list).toEqual([
    { id: 203, gems: 45, orbs: 1, talismans: 1 },
    { id: 209, gems: 0, orbs: 1, prizes: 2 },
  ]);
  expect(newest("save")).toEqual({ game: 2, state: "known", slot: 2 });

  const villa: Entry = {
    items: [
      { kind: ITEM.egg3, params: [["Pip", 1]] },
      { kind: ITEM.bonusEgg, params: [["Fern", 1]] },
    ],
  };
  await see(
    {
      level: "/LS302_SunnyVilla/Maps/",
      floats: { "slot.index": 0, "game.index": 2 },
      saves: { ...saves, 6: { "/LS302_SunnyVilla/Maps/": villa } },
    },
    () =>
      expect(newest("here")).toEqual({
        id: 302,
        names: ["Pip", "Fern"],
      }),
  );
  expect(newest("levels")).toEqual({
    game: 3,
    list: [{ id: 302, gems: 0, eggs: 2 }],
  });
});

test.concurrent("a level entered for the first time is empty, not unknown", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  await see({ ...first, level: "/LS103_DarkHollow/Maps/" }, () => expect(newest("levels")?.list).toContainEqual({ id: 103, gems: 0 }));
  expect(newest("here")).toEqual({ id: 103, names: [] });
});

test.concurrent("two saves of a game: the one the game names, else none, and never the numbers of the other", slow, async ({ onTestFinished }) => {
  const { newest, see, lines } = await start(onTestFinished);
  const other = { [STONE_HILL]: { gems: { [KIND.red]: 7 } } };
  const two: Scene = { ...first, saves: { ...first.saves, 2: other } };
  await see({ ...two, floats: { "slot.index": 2, "game.index": 0 } }, () => expect(newest("save")).toMatchObject({ state: "known", slot: 3 }));
  expect(newest("levels").list).toEqual([{ id: 102, gems: 7 }]);
  const before = lines.length;
  await see({ ...two, floats: {} }, () => expect(newest("save")).toEqual({ game: 1, state: "unknown" }));
  expect(lines.slice(before).some((l) => l.includes('"t":"levels"'))).toBe(false);
  // the game names a save of another game than the one that is played: that does not count
  await see({ ...two, floats: { "slot.index": 2, "game.index": 1 } }, () => expect(newest("save")).toEqual({ game: 1, state: "unknown" }));
  // the other save is played again: nothing of the first one is left in the list
  await see({ ...two, floats: { "slot.index": 0, "game.index": 0 } }, () => expect(newest("levels").list).toHaveLength(2));
});

test.concurrent("one save, the menu, another save: nothing of the first is ever said to be the second's", slow, async ({ onTestFinished }) => {
  const { newest, see, lines } = await start(onTestFinished);
  // large enough that reading them takes longer than one look
  const large = (n: number) =>
    Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [`/LS1${10 + i}_Level/Maps/`, { gems: { [KIND.red]: n }, items: Array.from({ length: 60 }, () => ({ kind: 1 })) }]),
    );
  const saves = { 0: { ...large(1), [STONE_HILL]: stoneHill }, 1: { ...large(2), [STONE_HILL]: { gems: { [KIND.red]: 7 } } } };
  const scene = (slot: number, state: number = STATE.playing): Scene => ({ level: STONE_HILL, state, saves, floats: { "slot.index": slot, "game.index": 0 } });
  await see(scene(0), () => expect(newest("save")).toMatchObject({ state: "known", slot: 1 }));
  await see(scene(0, STATE.menu), () => expect(newest("status")).toEqual({ stage: "menu" }));
  await until(() => expect(newest("save")).toMatchObject({ state: "reading" }));
  const from = lines.length;
  await see(scene(1), () => expect(newest("save")).toMatchObject({ state: "known", slot: 2 }));
  // what a page sees, line by line: the save is not known before the levels are the new ones
  const after = lines.slice(from).map((l) => JSON.parse(l));
  const known = after.findIndex((m) => m.t === "save" && m.state === "known");
  const fresh = after.findIndex((m) => m.t === "levels" && m.list.some((l: { id: number; gems: number }) => l.id === 102 && l.gems === 7));
  expect(fresh).toBeGreaterThanOrEqual(0);
  expect(known).toBeGreaterThan(fresh);
});

test.concurrent("the game keeps another number where slot.index was: it is not taken for the slot", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const saves = { ...first.saves, 1: { [STONE_HILL]: { gems: { [KIND.red]: 7 } } } };
  await see({ ...first, saves, floats: { "slot.index": 0, "game.index": 0 } }, () => expect(newest("save")).toMatchObject({ slot: 1 }));
  await see({ ...first, saves, floats: { "slot.other": 0, "game.index": 0, "slot.index": 1 } }, () => expect(newest("save")).toMatchObject({ slot: 2 }));
});

test.concurrent("one save and nothing that names it: it can only be that one", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  await see({ ...first, floats: {} }, () => expect(newest("save")).toMatchObject({ state: "known", slot: 1, lives: 26 }));
});

test.concurrent("loading keeps the last level; the menu clears it; a new game starts a new session", slow, async ({ onTestFinished }) => {
  const { newest, see, quit, lines } = await start(onTestFinished);
  await see(first, () => expect(newest("save")?.state).toBe("known"));
  await see({ ...first, state: STATE.loading }, () => expect(newest("status")).toEqual({ stage: "loading" }));
  expect(newest("place")).toEqual({ active: true, id: 102 });
  await see({ ...first, state: STATE.paused }, () => expect(newest("status")).toEqual({ stage: "playing" }));
  await see({ ...first, state: STATE.menu }, () => expect(newest("status")).toEqual({ stage: "menu" }));
  expect(newest("place")).toEqual({ active: false });
  const session = (line: string) => JSON.parse(line).session;
  const before = session(lines.filter((l) => l.includes('"t":"place"')).at(-1)!);
  quit();
  await until(() => expect(newest("status")).toEqual({ stage: "starting" }));
  await see(first, () => expect(newest("place")).toEqual({ active: true, id: 102 }));
  expect(session(lines.at(-1)!)).not.toBe(before);
});

test.concurrent("a large level: more than 128 things, whose marks lie elsewhere", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  const many = Array.from({ length: 200 }, (_, i) => (i === 150 ? free("Ember") : { kind: 1 }));
  await see(inFirst({ [STONE_HILL]: { items: many } }), () => expect(newest("here")?.names).toEqual(["Ember"]));
});

test.concurrent("what can't be read, or can't be true, changes nothing", slow, async ({ onTestFinished }) => {
  const { newest, see, run, lines, log } = await start(onTestFinished);
  await see(first, () => expect(newest("save")?.state).toBe("known"));
  const before = newest("levels");
  const count = lines.filter((l) => l.includes('"t":"levels"')).length;
  run({
    ...inFirst({ [STONE_HILL]: { ...stoneHill, gems: { [KIND.red]: 1 } } }),
    torn: STONE_HILL,
  });
  await new Promise((r) => setTimeout(r, 1200));
  await see(inFirst({ [STONE_HILL]: { ...stoneHill, gems: { [KIND.purple]: 900 } } }), () => expect(log()).toContain("level 102: odd counts"));
  await see({ ...first, state: STATE.unknown }, () => expect(log()).toContain("state 9 is not known"));
  await see({ ...first, worldless: true }, () => expect(newest("levels")).toEqual(before));
  expect(lines.filter((l) => l.includes('"t":"levels"')).length).toBe(count);
});

test.concurrent.each([
  ["another build is not read", { size: 0x3a40000 }, "unsupported", { build: "failed", names: "waiting" }],
  ["no table of names", { nameless: true }, "stopped", { names: "failed", game: "waiting" }],
] as const)("%s", slow, async (_, change, stage, steps) => {
  const stops: (() => void)[] = [];
  const { newest, see } = await start((fn) => stops.push(fn));
  try {
    await see({ ...first, ...change }, () => expect(newest("status")).toEqual({ stage }));
    expect(newest("steps")).toMatchObject(steps);
    expect(newest("steps").note).toBeTruthy();
  } finally {
    stops.forEach((fn) => fn());
  }
});

test.concurrent("a save with another layout is refused, and the level still shown", slow, async ({ onTestFinished }) => {
  const { newest, see } = await start(onTestFinished);
  await see({ ...first, sections: 6, saves: {} }, () => expect(newest("steps")).toMatchObject({ game: "ok", save: "failed" }));
  expect(newest("place")).toEqual({ active: true, id: 102 });
  expect(newest("levels")).toBeUndefined();
});

test.concurrent("a field the game no longer has: said in the log, nothing made up", slow, async ({ onTestFinished }) => {
  const { newest, see, log } = await start(onTestFinished);
  await see({ ...first, without: "saveDataMapArray" }, () => expect(log()).toContain("saveDataMapArray: missing"));
  await until(() => expect(newest("steps")).toMatchObject({ game: "ok", save: "failed" }), 15_000);
  expect(newest("levels")).toBeUndefined();
});

test.concurrent("a connection that breaks: everything once more, hello first", slow, async ({ onTestFinished }) => {
  const { newest, see, hangUp, lines, connections } = await start(onTestFinished);
  await see(first, () => expect(newest("save")?.state).toBe("known"));
  lines.length = 0;
  hangUp();
  await until(() => expect(newest("save")?.state).toBe("known"));
  expect(connections()).toBe(2);
  expect(lines[0]).toBe("secret");
  expect(lines[1]).toContain('"t":"hello"');
  await until(() => ["steps", "status", "place", "levels", "here"].forEach((topic) => expect(newest(topic)).toBeDefined()));
});
