// The real reading code (game-src/*.c, built for this machine) against a made-up game and a stand-in for DroidDeck.
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildNative, checkBuilt, checkPort, checkVersion, replaceFile, startHelper, until } from "@mods/cli/testing";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { memory, type Profile, type World } from "../game-src/test/memory.ts";
import { protocol } from "./protocol.ts";

/** What goes into the exe: not the tests. */
const SHIPPED = /^(?!.*\/test\/).*\.[ch]$/;
const mod = join(import.meta.dirname, "..");
const shared = mkdtempSync(join(tmpdir(), "sessionds-"));
let program: string;

const FAST = [
  "-DSETTLE_MS=100u",
  "-DAGAIN_MS=300u",
  "-DGONE_MS=600u",
  "-DSTART_MS=300u",
  "-DMORE_MS=400u",
  "-DACTORS_MOST=600",
  "-DHEAD_MS=200u",
  "-DTURN_MS=50u",
  "-DRETRY_MS=300u",
];
const built = (flags: string[]) =>
  buildNative(
    readdirSync(join(mod, "game-src"))
      .filter((f) => f.endsWith(".c"))
      .map((f) => join(mod, "game-src", f)),
    flags,
  );
beforeAll(() => void (program = built(FAST)), 60_000);
afterAll(() => rmSync(shared, { recursive: true, force: true }));

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
const RIDE: World = { mode: 6, custom: 1 };
const FOOT: World = { mode: 1, custom: 0 };

/** A helper of its own for every test, so they run side by side. */
async function start(onTestFinished: (fn: () => void) => void, { slowMs = 0, probe = "", other = program, env = {} as Record<string, string> } = {}) {
  const work = mkdtempSync(join(shared, "game-"));
  if (probe) writeFileSync(join(work, "probe.txt"), probe);
  const file = join(work, "memory");
  const helper = await startHelper({
    program: other,
    args: (port) => [file, work, work, String(port)],
    env: { DROIDDECK_COMPANION_TOKEN: "secret", ...(slowMs && { SLOW_MS: String(slowMs) }), ...env },
    protocol,
  });
  let world: World | undefined;
  let way = 0;
  const write = () => world && replaceFile(file, memory({ ...world, at: (world.at ?? [0, 0, 0]).map((n, i) => n + (i ? 0 : way)) as World["at"] }));
  /** He is never twice at the same place, unless the game is paused. */
  const roll = setInterval(() => world && !world.paused && ((way += world.stride ?? 1), write()), 70);
  onTestFinished(() => (clearInterval(roll), helper.stop()));
  /** The game runs with this in memory; calling again changes it, quit() ends it. */
  const run = (w: World) => ((world = w), write());
  return {
    ...helper,
    run,
    quit: () => ((world = undefined), rmSync(file)),
    /** The same with other values, for a while. */
    async go(w: World, ms = 300) {
      run({ ...world, ...w });
      await sleep(ms);
    },
    playing: () => until(() => expect(helper.newest("steps"), helper.log()).toMatchObject({ skater: "ok" }), 20_000),
    stage: (stage: string) => until(() => expect(helper.newest("status"), helper.log()).toMatchObject({ stage }), 20_000),
    /** The newest of this topic, once it is this far. */
    told: (topic: "things" | "shapes" | "tasks" | "tricks" | "done", state = "done") =>
      until(() => {
        expect(helper.newest(topic), helper.log()).toMatchObject({ state });
        return helper.newest(topic);
      }, 20_000),
  };
}
/** Much more than they take: only a machine that is busy with something else comes near it. */
const LONG = { timeout: 180_000 };

test("the shipped helper was built from this source", () => checkBuilt(mod, { folders: ["game-src"], shared: ["game-link/native"], only: SHIPPED }));
test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: "game-src/game.c", pattern: /#define EXPORTER "([^"]+)"/ });
  checkPort(mod, { file: "game-src/game.c", pattern: /\.port = (\d+)/ });
});

test.concurrent("what the page gets at first; another build with its fields elsewhere works and is told apart", LONG, async ({ onTestFinished }) => {
  const a = await start(onTestFinished);
  const b = await start(onTestFinished);
  const maps: World["maps"] = [["Mill", "The Mill"], ["Yard_Persistent", "The Old Yard"]]; // prettier-ignore
  a.run({ ...RIDE, maps });
  b.run({ ...RIDE, ...PLAYED, stamp: 0x12345678, shift: 24, placed: LEVEL });
  await Promise.all([a.playing(), b.playing()]);
  await until(() => expect(a.newest("place")).toEqual({ level: "Yard", name: "The Old Yard" }));
  expect(a.newest("levels").list).toEqual([{ level: "Mill", name: "The Mill" }, { level: "Yard", name: "The Old Yard" }]); // prettier-ignore
  expect(a.newest("hello")).toEqual({ exporter: "0.3.1", game: "Steam, September 2026", known: true });
  expect(a.newest("steps")).toMatchObject({ attached: "ok", tables: "ok", game: "ok", skater: "ok" });
  expect(b.newest("hello")).toMatchObject({ game: "12345678", known: false });
  expect((await b.told("tasks")).list).toHaveLength(2);
  expect((await b.told("tricks")).list).toHaveLength(3);
  await b.told("shapes");
  await until(() => expect(b.newest("steps")).toMatchObject({ map: "ok", tasks: "ok", spots: "ok" }));
});

test.concurrent("the menu, a replay, a level that is not in the game's list, and the game closed and started again", LONG, async ({ onTestFinished }) => {
  const { newest, run, go, quit, stage } = await start(onTestFinished);
  run({ pawn: "ghost" });
  await stage("menu");
  run(RIDE);
  await stage("playing");
  await until(() => expect(newest("way")).toBeDefined());
  const { run: count } = newest("way");
  await go({ custom: 6 });
  await stage("replay");
  run({ pawn: false });
  await stage("menu");
  run({ ...RIDE, level: "My_Custom_Park" });
  await stage("playing");
  await until(() => expect(newest("place")).toEqual({ level: "My_Custom_Park" }));
  quit();
  await stage("starting");
  run(RIDE);
  await stage("playing");
  await until(() => expect(newest("way")?.run).not.toBe(count), 10_000);
});

test.concurrent("a build without the fields, or without the tables, is not supported; classes that come late are found", LONG, async ({ onTestFinished }) => {
  const a = await start(onTestFinished);
  const b = await start(onTestFinished);
  const c = await start(onTestFinished);
  a.run({ ...RIDE, renamed: ["CustomMovementMode"] });
  b.run({ ...RIDE, stamp: 0x12345678, noTables: true });
  c.run({ ...RIDE, unborn: ["SkaterCharacterBase"] });
  await a.stage("unsupported");
  await until(() => expect(a.newest("steps")).toMatchObject({ tables: "ok", game: "ok", skater: "failed" }));
  await b.stage("unsupported");
  await until(() => expect(b.newest("steps")).toMatchObject({ attached: "ok", tables: "failed" }));
  await c.stage("menu");
  await sleep(300);
  c.run(RIDE);
  await c.stage("playing");
});

test.concurrent("stops reading when that is too slow", LONG, async ({ onTestFinished }) => {
  const { run, stage, newest } = await start(onTestFinished, { slowMs: 40 });
  run(RIDE);
  await stage("stopped");
  await until(() => expect(newest("steps")).toMatchObject({ note: expect.stringMatching(/too slow/) }));
});

/* ---- the missions, and the tricks of others */
const at = (key: string, unread = true) => ({ table: "PST_Work", key, unread });
const WORDS = {
  A_Title: "Meet the Painter",
  A_Text: "Somebody <b>paints</b> under the bridge.",
  A_1: "Talk to the painter",
  A_2: "Ollie over the can: {CURRENTCOUNT} of 3",
  B_Title: "Seitenstraße",
  T_1: "Ann Example - Kickflip - First Video",
};
/** As the game writes it: one string for each mission, with more in it than is read. */
const mission = (id: string, { tracked = false, steps = 0, on = 0 } = {}) =>
  JSON.stringify({
    _definitionName: id,
    isTracked: tracked,
    completedSteps: steps,
    questStepIndex: on,
    currentMapTarget: "None",
    other: [{ deep: { isNot: true } }],
  });
const historic = (id: string, done = false, routes: [string, string][] = []) =>
  JSON.stringify({ _definitionName: id, isCompleted: done, trickLineData: routes.map((r) => ({ trick: "x", locations: r })) });
const WORK: Profile = {
  historic: [historic("HC_One", true), historic("HC_Two"), historic("HC_Line", false, [["Bench", "Bench"], ["Steps", "Steps"]])], // prettier-ignore
  saves: [[mission("QD_Painter", { tracked: true, steps: 1, on: 1 }), mission("QD_Side")]],
};
const PLAYED: World = {
  tables: { PST_Other: { Nothing: "nothing" }, PST_Work: WORDS },
  tricks: [
    { id: "HC_One", level: "Yard_Persistent", title: at("T_1"), places: [["GapStart", "GapEnd"]] },
    { id: "HC_Two", level: "Mill", title: "Bo Sample - Heelflip - Second Video", places: [["Bank", "None"], ["Bank", "None"], ["Wall", "WallEnd"]], cls: "LineChallengeDefinition" }, // prettier-ignore
    { id: "HC_Line", level: "Yard_Persistent", title: "Cy Madeup - Line - Third Video" },
    { id: "HC_Unknown", level: "Yard_Persistent", title: "Not in the profile" },
    { id: "HC_TEST", level: "Yard_Persistent", title: "For its makers" },
    { id: "HC_Nowhere", title: "In no level" },
    { id: "CD_Can", level: "Yard_Persistent", scope: 1, title: "Over the can", track: at("A_2"), places: [["CanStart", "CanEnd"]] },
  ],
  quests: [
    { id: "QD_Else", title: "Not his" },
    {
      id: "QD_Painter",
      title: at("A_Title"),
      text: at("A_Text"),
      level: "Yard_Persistent",
      steps: [{ text: at("A_1"), giver: "Painter" }, { challenge: "CD_Can" }, { level: "Mill", node: "T_Mill" }],
    },
    { id: "QD_Side", title: at("B_Title"), level: "Mill" },
  ],
  profile: WORK,
};

test.concurrent("the missions with the game's words, also those it has not shown yet, and the tricks with their places", LONG, async ({ onTestFinished }) => {
  const s = await start(onTestFinished);
  s.run({ ...RIDE, ...PLAYED });
  await until(() => expect(s.newest("tasks")?.offers, s.log()).toBeDefined(), 20_000);
  expect(await s.told("tasks")).toEqual({
    state: "done",
    offers: [],
    list: [
      {
        id: "QD_Painter",
        title: WORDS.A_Title,
        text: WORDS.A_Text,
        level: "Yard",
        tracked: true,
        steps: [
          { done: true, text: WORDS.A_1, giver: "Painter" },
          { done: false, now: true, text: WORDS.A_2, from: "CanStart", to: "CanEnd" },
          { done: false, level: "Mill", node: "T_Mill" },
        ],
      },
      { id: "QD_Side", title: WORDS.B_Title, level: "Mill", steps: [] },
    ],
  });
  expect(await s.told("done")).toEqual({ state: "done", list: ["HC_One"] });
  expect((await s.told("tricks")).list).toEqual([
    { id: "HC_One", level: "Yard", title: WORDS.T_1, route: [["GapStart", "GapEnd"]] },
    { id: "HC_Two", level: "Mill", title: "Bo Sample - Heelflip - Second Video", route: [["Bank", "Bank"], ["Wall", "WallEnd"]] }, // prettier-ignore
    { id: "HC_Line", level: "Yard", title: "Cy Madeup - Line - Third Video", route: [["Bench", "Bench"], ["Steps", "Steps"]] }, // prettier-ignore
  ]);
  // one is done, a step is ticked, and a mission goes
  s.run({ ...RIDE, ...PLAYED, profile: { historic: [WORK.historic![0]!, historic("HC_Two", true), WORK.historic![2]!], saves: [[mission("QD_Painter", { tracked: true, steps: 3, on: 2 })]] } }); // prettier-ignore
  await until(() => expect(s.newest("done").list, s.log()).toEqual(["HC_One", "HC_Two"]), 10_000);
  await until(() => expect(s.newest("tasks").list[0].steps.map((x: { done: boolean }) => x.done)).toEqual([true, true, false]), 10_000);
  expect(s.newest("tasks").list).toHaveLength(1);
  expect(s.newest("tasks").list[0]).toMatchObject({ title: WORDS.A_Title, steps: [{ text: WORDS.A_1 }, { text: WORDS.A_2 }, { now: true }] });
});

test.concurrent("what people here have to give: not what he has, had, or can't have yet", LONG, async ({ onTestFinished }) => {
  const s = await start(onTestFinished);
  const quests: World["quests"] = [
    ...PLAYED.quests!,
    { id: "QD_Free", title: at("B_Title"), text: "Free to take", level: "Yard_Persistent" },
    { id: "QD_Past", title: "Done long ago" },
    { id: "QD_After", title: "After one", needs: ["QD_Past"] },
    { id: "QD_After2", title: "After two", needs: ["QD_Past", "QD_Painter"] },
    { id: "QD_After3", title: "After names", needs: ["QD_Past"], named: true },
    { id: "QD_Never", title: "After something else", needs: ["QD_Else"] },
  ];
  const ids = () => s.newest("tasks")?.offers.map((o: { id: string }) => o.id);
  const placed: World["placed"] = [
    { cls: "NPCQuestGiver", at: [100, 0, 0], giver: "Ann", gives: ["QD_Painter", "QD_Free", "QD_Past", "QD_After", "QD_After2", "QD_After3", "QD_Never"] },
    { cls: "NPCQuestGiver", at: [200, 0, 0], giver: "Nobody" },
  ];
  const world: World = { ...RIDE, ...PLAYED, quests, placed };
  s.run({ ...world, profile: { ...WORK, past: ["QD_Past"] } });
  await until(() => expect(ids(), s.log()).toEqual(["QD_Free", "QD_After", "QD_After3"]), 20_000);
  // its words may come after it
  await until(() => expect(s.newest("tasks").offers[0]).toEqual({ id: "QD_Free", giver: "Ann", title: WORDS.B_Title, text: "Free to take", level: "Yard" })); // prettier-ignore
  s.run({ ...world, profile: { saves: [[mission("QD_Free")]], past: ["QD_Past", "QD_Painter"] } });
  await until(() => expect(ids(), s.log()).toEqual(["QD_After", "QD_After2", "QD_After3"]), 20_000);
});

test.concurrent("the save whose missions change is the one that is played; another level keeps everything", LONG, async ({ onTestFinished }) => {
  const s = await start(onTestFinished);
  const ids = () => s.newest("tasks").list.map((t: { id: string }) => t.id);
  s.run({ ...RIDE, ...PLAYED, profile: { ...WORK, saves: [[mission("QD_Side")], []] } });
  expect(await s.told("tasks")).toMatchObject({ saves: true });
  expect(ids()).toEqual(["QD_Side"]);
  s.run({ ...RIDE, ...PLAYED, profile: { ...WORK, saves: [[mission("QD_Side")], [mission("QD_Painter")]] } });
  await until(() => expect(ids(), s.log()).toEqual(["QD_Painter"]), 10_000);
  await s.told("tasks");
  s.run({ ...RIDE, ...PLAYED, level: "Mill", profile: { ...WORK, saves: [[mission("QD_Side")], [mission("QD_Painter", { tracked: true })]] } });
  await until(() => expect(s.newest("tasks").list[0]).toMatchObject({ title: WORDS.A_Title, tracked: true }), 10_000);
  await s.told("tricks");
});

test.concurrent("nothing to do, no profile yet, no managers, and a table that is missing", LONG, async ({ onTestFinished }) => {
  const [a, b, c, d] = await Promise.all([start(onTestFinished), start(onTestFinished), start(onTestFinished), start(onTestFinished)]);
  a.run({ ...RIDE, ...PLAYED, profile: { saves: [[]] } });
  b.run({ ...RIDE, ...PLAYED, profile: undefined });
  c.run({ ...RIDE, profile: WORK });
  d.run({ ...RIDE, ...PLAYED, tables: { PST_Work: WORDS }, lostTables: true });
  expect(await a.told("tasks")).toMatchObject({ state: "done", list: [] });
  expect(await a.told("done")).toEqual({ state: "done", list: [] });
  await b.playing();
  await sleep(1500);
  expect(b.newest("tasks")).toBeUndefined();
  b.run({ ...RIDE, ...PLAYED });
  expect((await b.told("tasks")).list).toHaveLength(2);
  expect(await c.told("tasks")).toMatchObject({
    note: expect.stringMatching(/list of missions/),
    list: [{ id: "QD_Painter", tracked: true }, { id: "QD_Side" }],
  });
  expect((await c.told("tricks", "off")).note).toMatch(/list of challenges/);
  expect((await d.told("tasks")).list[0]).toMatchObject({ id: "QD_Painter", level: "Yard" });
  expect(d.newest("tasks").list[0].title).toBeUndefined();
});

test.concurrent("a profile that is built otherwise, and fields that are gone, take only their own part with them", LONG, async ({ onTestFinished }) => {
  const [a, b, c] = await Promise.all([start(onTestFinished), start(onTestFinished), start(onTestFinished)]);
  a.run({ ...RIDE, ...PLAYED, placed: LEVEL, profile: { ...WORK, version: "what" } });
  b.run({ ...RIDE, ...PLAYED, placed: LEVEL, renamed: ["_playerProfile"] });
  c.run({ ...RIDE, ...PLAYED, placed: LEVEL, renamed: ["_challengeScope"] });
  for (const s of [a, b]) {
    expect((await s.told("tasks", "off")).note).toMatch(/the profile is not/);
    await s.told("done", "off");
    await s.told("shapes");
    await until(() => expect(s.newest("steps")).toMatchObject({ skater: "ok", map: "ok", tasks: "failed", spots: "failed" }));
  }
  await c.told("tricks", "off");
  expect((await c.told("tasks")).list[0].title).toBe(WORDS.A_Title);
  await until(() => expect(c.newest("steps")).toMatchObject({ map: "ok", tasks: "ok", spots: "failed" }));
});

test.concurrent("one bad moment is none for good: empty lists, managers that come later, a profile that is not ready", LONG, async ({ onTestFinished }) => {
  const [a, b, c] = await Promise.all([start(onTestFinished), start(onTestFinished), start(onTestFinished)]);
  a.run({ ...RIDE, ...PLAYED, emptyLists: true });
  b.run({ ...RIDE, tables: PLAYED.tables!, profile: WORK });
  c.run({ ...RIDE, ...PLAYED, profile: { ...WORK, version: "what" } });
  expect((await a.told("tasks")).note).toMatch(/was not found/);
  expect((await a.told("tricks", "off")).note).toMatch(/was not found/);
  expect((await b.told("tasks")).note).toMatch(/was not met/);
  await b.told("tricks", "off");
  await c.told("tasks", "off");
  a.run({ ...RIDE, ...PLAYED });
  b.run({ ...RIDE, ...PLAYED, level: "Mill" });
  c.run({ ...RIDE, ...PLAYED });
  for (const s of [a, b, c]) {
    const list = [{ title: WORDS.A_Title }, { title: WORDS.B_Title }];
    await until(() => expect(s.newest("tasks"), s.log()).toMatchObject({ state: "done", list }), 15_000);
    expect(s.newest("tasks").note).toBeUndefined();
    expect((await s.told("tricks")).list).toHaveLength(3);
    expect(await s.told("done")).toEqual({ state: "done", list: ["HC_One"] });
    await until(() => expect(s.newest("steps")).toMatchObject({ tasks: "ok", spots: "ok" }));
  }
});

test.concurrent("what can't be read of what was done stays open, and everything else is told", LONG, async ({ onTestFinished }) => {
  const s = await start(onTestFinished);
  const broken = [historic("HC_One", true), "{ half a", historic("HC_Line")];
  s.run({ ...RIDE, ...PLAYED, profile: { ...WORK, historic: broken } });
  await until(() => expect(s.newest("tricks")?.list, s.log()).toHaveLength(4), 15_000); // with the one the profile does not have: that is not known yet
  expect(s.newest("done")).toMatchObject({ state: "reading", list: ["HC_One"] });
  expect(s.newest("tricks").state).toBe("reading");
  await until(() => expect(s.newest("done").note).toMatch(/could not be read/), 15_000);
  expect((await s.told("tasks")).list).toHaveLength(2);
  s.run({ ...RIDE, ...PLAYED, profile: { ...WORK, historic: [historic("HC_One", true), historic("HC_Two", true), historic("HC_Line")] } });
  expect(await s.told("done")).toEqual({ state: "done", list: ["HC_One", "HC_Two"] });
  expect((await s.told("tricks")).list).toHaveLength(3);
});

test.concurrent("after a pause what was done is read again before the page may call it news", LONG, async ({ onTestFinished }) => {
  const s = await start(onTestFinished);
  s.run({ ...RIDE, ...PLAYED });
  await s.told("tricks");
  await s.told("done");
  const before = s.lines.length;
  s.hangUp();
  await until(() => {
    const states = s.lines.slice(before).flatMap((l) => (l.includes('"t":"done"') ? [JSON.parse(l).state] : []));
    expect([states[0], states.at(-1)], s.log()).toEqual(["reading", "done"]);
  }, 20_000);
  expect(s.newest("tricks").state).toBe("done");
});

test.concurrent("words that lie in a table nobody finds hold up nothing else", LONG, async ({ onTestFinished }) => {
  const s = await start(onTestFinished, { ...TIMED, other: timed() });
  const quests = PLAYED.quests!.map((q) => (q.id === "QD_Side" ? { ...q, title: "Plain words" } : q));
  const placed = [{ cls: "NPCQuestGiver", giver: "Ann", gives: ["QD_Else"] }];
  s.run({ ...RIDE, ...PLAYED, quests, paused: true, room: 0x1000000, crowd: 8000, lostTables: true, placed });
  // while all objects are still gone through for the table
  await until(() => expect(s.newest("tasks"), s.log()).toMatchObject({ state: "reading", offers: [{ id: "QD_Else", title: "Not his" }] }), 90_000);
  const list = [{ id: "HC_One", route: [["GapStart", "GapEnd"]] }, {}, {}];
  await until(() => expect(s.newest("tricks"), s.log()).toMatchObject({ state: "reading", list }), 90_000);
  expect(s.newest("tasks").list).toMatchObject([{ id: "QD_Painter", steps: [{ giver: "Painter" }, { from: "CanStart" }, { node: "T_Mill" }] }, { title: "Plain words" }]); // prettier-ignore
  expect(s.newest("done")).toMatchObject({ state: "done" });
  // and in the end it does without them
  await until(() => expect(s.newest("tasks"), s.log()).toMatchObject({ state: "done" }), 90_000);
  await s.told("tricks");
});

test.concurrent("the first mission of a save that had none, or that is new, tells which save is played", LONG, async ({ onTestFinished }) => {
  const s = await start(onTestFinished);
  const ids = () => s.newest("tasks")?.list.map((t: { id: string }) => t.id);
  const played = (saves: string[][]) => s.run({ ...RIDE, ...PLAYED, profile: { ...WORK, saves } });
  played([[mission("QD_Side")], []]);
  await until(() => expect(ids(), s.log()).toEqual(["QD_Side"]));
  played([[mission("QD_Side")], [mission("QD_Painter")]]);
  await until(() => expect(ids(), s.log()).toEqual(["QD_Painter"]), 10_000);
  played([[mission("QD_Side")], [mission("QD_Painter")], [mission("QD_Else")]]);
  await until(() => expect(ids(), s.log()).toEqual(["QD_Else"]), 10_000);
});

test.concurrent("who has missions to give is not told until it is known, also in the next level", LONG, async ({ onTestFinished }) => {
  const [a, b] = await Promise.all([start(onTestFinished), start(onTestFinished)]);
  const ann = { cls: "NPCQuestGiver", giver: "Ann", gives: ["QD_Else"] };
  a.run({ ...RIDE, ...PLAYED, placed: [ann] });
  b.run({ ...RIDE, profile: WORK, placed: [{ cls: "NPCQuestGiver", giver: "Ann" }] });
  await a.told("tasks");
  await until(() => expect(a.newest("tasks").offers, a.log()).toHaveLength(1));
  a.run({ ...RIDE, ...PLAYED, level: "Mill", placed: [] });
  await until(() => expect(a.newest("place").level).toBe("Mill"));
  await until(() => expect(a.newest("tasks").offers).toEqual([]), 10_000);
  await b.told("tasks");
  await b.told("things");
  await sleep(1000);
  expect(b.newest("tasks").offers).toBeUndefined();
});

test.concurrent(
  "a trick gets its words from a table that is known only since another one, while the list is gone through",
  LONG,
  async ({ onTestFinished }) => {
    const s = await start(onTestFinished);
    const T: Record<string, string> = { T_0: WORDS.T_1, T_1: "Bo Sample - Heelflip - Second Video" };
    const tricks = [0, 1].map((i) => ({ id: `HC_${i}`, level: "Yard_Persistent", title: at(`T_${i}`, i > 0) }));
    s.run({ ...RIDE, tables: { PST_Work: T }, tricks, quests: [], profile: { historic: tricks.map((t) => historic(t.id)), saves: [[]] } });
    expect((await s.told("tricks")).list).toMatchObject([{ title: T.T_0 }, { title: T.T_1 }]);
    await until(() => expect(s.newest("steps")).toMatchObject({ spots: "ok" }));
  },
);

test.concurrent("long words end between two letters, and a game may have many tables", LONG, async ({ onTestFinished }) => {
  const s = await start(onTestFinished);
  const others = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`PST_More${i}`, { Nothing: "nothing" }]));
  const long = ["Ж", "滑"].map((c) => `a${c.repeat(300)}`);
  const tricks = long.map((title, i) => ({ id: `HC_${i}`, level: "Yard_Persistent", title }));
  const quests = [{ id: "QD_Side", title: at("B_Title"), text: long[1]!, level: "Yard_Persistent" }];
  s.run({ ...RIDE, ...PLAYED, tables: { ...others, PST_Work: WORDS }, tricks, quests, profile: { historic: tricks.map((t) => historic(t.id)), saves: [[mission("QD_Side")]] } }); // prettier-ignore
  const { list } = await s.told("tricks");
  long.forEach((text, i) => expect([list[i].title.length > 50, text.startsWith(list[i].title)]).toEqual([true, true]));
  const [side] = (await s.told("tasks")).list;
  expect([side.title, long[1]!.startsWith(side.text)]).toEqual([WORDS.B_Title, true]);
});

/* ---- the map */
test.concurrent(
  "the names of places come from the game's lists, and the direction from where he is when the game tells none",
  LONG,
  async ({ onTestFinished }) => {
    const a = await start(onTestFinished);
    const b = await start(onTestFinished);
    const stops: World["stops"] = [["T_Hall", "Yard_Persistent", "Brick Hall"], ["T_Park", "Yard_Persistent", "Pond Park"], ["T_Sewer", "Sewer_Persistent", "Sewers"]]; // prettier-ignore
    const game: World = { ...RIDE, velocity: [0, 0, 0], stride: 35, at: [1000, 2000, 300], maps: [["Yard", "The Yard"]], stops, placed: [{ cls: "TransitNode", at: [600, 0, 0], tag: "T_Park" }, { cls: "TransitNode", at: [700, 0, 0], tag: "T_Hall" }, { cls: "TransitNode", at: [800, 0, 0], tag: "T_Else" }] }; // prettier-ignore
    a.run(game);
    b.run({ ...RIDE, level: "Sewer_Persistent", stops });
    await Promise.all([a.playing(), b.playing()]);
    await until(() => expect(b.newest("place")).toEqual({ level: "Sewer", name: "Sewers" })); // it has one stop and is in no list of maps
    expect(a.newest("place")).toEqual({ level: "Yard", name: "The Yard" });
    await until(() => expect(a.newest("way").dir).toBe(0));
    await until(() =>
      expect(a.newest("things")?.list).toEqual([
        { kind: "way", points: [80, 0, 0] }, // from the end of the game's list
        { kind: "way", points: [70, 0, 0], name: "Brick Hall" },
        { kind: "way", points: [60, 0, 0], name: "Pond Park" },
      ]),
    );
  },
);

test.concurrent("the way: numbered points", LONG, async ({ onTestFinished }) => {
  const { newest, run, go, playing } = await start(onTestFinished);
  run({ ...RIDE, at: [1000, 2000, 300], velocity: [0, 500, 0] });
  await playing();
  await until(() => expect(newest("way")).toMatchObject({ level: "Yard", dir: 90, points: [] })); // he has not gone anywhere yet
  for (let i = 1; i <= 75; i++) await go({ at: [1000, 2000 + 100 * i, 300] }, 120);
  const way = await until(() => {
    expect(newest("way").n).toBeGreaterThan(42);
    return newest("way");
  });
  expect(way.points).toHaveLength(40);
  expect(way.at[1]).toBeGreaterThan(600);
  expect(way.points.every((p: number[]) => p.length === 4 && p[3] === 0 && p[2] === 30)).toBe(true);
});

test.concurrent("the way is not joined over a jump, a replay or another level, and being on foot is told", LONG, async ({ onTestFinished }) => {
  const { newest, run, go, playing } = await start(onTestFinished);
  run({ ...RIDE, at: [0, 0, 0] });
  await playing();
  await go({ at: [100, 0, 0] });
  await go({ at: [50_000, 0, 0] }); // put somewhere and then somewhere else: the first was never skated
  await go({ at: [90_000, 0, 0] });
  await go({ at: [90_000, 100, 0] });
  await go({ custom: 6, at: [0, 0, 0] });
  await go({ custom: 6, at: [200, 0, 0] });
  await go({ ...FOOT, at: [90_000, 200, 0] });
  await go({ ...FOOT, at: [90_000, 300, 0] });
  const at = (p: number[]) => [Math.round(p[0]! / 1000), p[1], p[3], p[4]];
  const points = () => newest("way").points.map(at);
  await until(() => expect(points()).toEqual([[0, 0, 0, 1], [0, 0, 0, undefined], [9, 0, 0, 1], [9, 10, 0, undefined], [9, 20, 3, 1], [9, 30, 3, undefined]]), 10_000); // prettier-ignore
  const way = newest("way");
  run({ ...RIDE, level: "Mill", at: [90_000, 400, 0] });
  await until(() => expect(newest("way")).toMatchObject({ level: "Mill" }), 10_000);
  await go({ ...RIDE, level: "Mill", at: [90_000, 400, 0] }, 600);
  await go({ at: [90_000, 500, 0] });
  await until(() => expect(points()).toEqual([[9, 40, 0, 1], [9, 50, 0, undefined]]), 10_000); // prettier-ignore
  const mill = newest("way");
  expect(mill.n).toBe(way.n + 2);
  expect(mill.run).toBe(way.run);
});

const RAIL = { points: [[0, 0, 50], [400, 0, 50]] }; // prettier-ignore
const LEVEL: World["placed"] = [
  ...Array.from({ length: 200 }, () => ({ cls: "StaticMeshActor" })),
  { cls: "BP_Bench_C", at: [1000, 0, 0], turned: 90, size: 2, rails: [RAIL] },
  {
    cls: "BP_Bench_C",
    at: [0, 0, 0],
    rails: [
      { ...RAIL, off: true },
      { ...RAIL, type: 0 },
    ],
  },
  { cls: "StaticMeshActor", at: [0, 5000, 0], rails: [{ points: [[0, 0, 0, 800, 0, 0], [400, 400, 0, 0, 800, 0]], curved: true, added: true }] }, // prettier-ignore
  { cls: "BP_Bench_C", rails: [{ points: [[0, 0, 0], [100, 0, 0], [100, 100, 0]], loops: true }] }, // prettier-ignore
  { cls: "BP_Challenge_C", at: [300, 0, 0], event: [3, "The Odd Five"] },
  { cls: "SkateEventLocationTriggerBox", at: [400, 0, 0], event: [1, "Learn to push"] },
  { cls: "LoadLevelTrigger", at: [500, 0, 0] },
  { cls: "TransitNode", at: [600, 0, 0] },
  { cls: "SkateShop", at: [700, 0, 0] },
  { cls: "NPCQuestGiver", at: [800, 0, 0], giver: "Painter" },
  { cls: "BP_Bench_C", broken: true },
];
type Started = Awaited<ReturnType<typeof start>>;
const done = (s: Started, state = "done") => s.told("things", state);

test.concurrent("what the game marks in the level: turned, scaled, curved, and nothing it does not mark", LONG, async ({ onTestFinished }) => {
  const s = await start(onTestFinished);
  s.run({ ...RIDE, placed: LEVEL, parts: 2 });
  await s.playing();
  const things = await done(s);
  const of = (kind: string) => things.list.filter((t: { kind: string }) => t.kind === kind);
  expect(of("rail")[2].points).toEqual([100, 0, 10, 100, 80, 10]);
  expect(of("ledge").map((t: { points: number[] }) => t.points)).toEqual([[0, 0, 5, 40, 0, 5]]);
  const curve = of("rail")[1].points;
  expect([curve.length, ...curve.slice(0, 3), ...curve.slice(-3)]).toEqual([15, 0, 500, 0, 40, 540, 0]);
  expect(curve[6]).toBe(30); // half way: out beyond the straight line
  expect(of("rail")[0].points.slice(-3)).toEqual([0, 0, 0]);
  expect(of("challenge")).toEqual([{ kind: "challenge", points: [30, 0, 0], name: "The Odd Five" }]);
  expect(
    of("way")
      .map((t: { points: number[] }) => t.points[0])
      .sort(),
  ).toEqual([50, 60]);
  expect(of("quest")[0]).toMatchObject({ name: "Painter" });
  expect([of("shop").length, of("quest").length, things.list.length]).toEqual([1, 1, 9]);
  // another part of the level is loaded, goes again, and then another level
  s.run({ ...RIDE, parts: 3, placed: [...LEVEL!, { cls: "BP_Bench_C", part: 2, at: [9000, 0, 0], rails: [RAIL] }] }); // prettier-ignore
  await until(() => expect(s.newest("things").list, s.log()).toHaveLength(10), 15_000);
  s.run({ ...RIDE, parts: 2, placed: LEVEL });
  await until(() => expect(s.newest("things").list).toHaveLength(9), 15_000);
  s.run({ ...RIDE, level: "Mill", placed: [{ cls: "SkateShop" }] });
  await until(() => expect(s.newest("things")).toMatchObject({ level: "Mill", state: "done", list: [{ kind: "shop" }] }), 15_000);
});

test.concurrent("when the level's things are kept otherwise only they are missing", LONG, async ({ onTestFinished }) => {
  const a = await start(onTestFinished);
  const b = await start(onTestFinished);
  const c = await start(onTestFinished);
  a.run({ ...RIDE, placed: LEVEL, renamed: ["_grindType"] });
  b.run({ ...RIDE, placed: LEVEL, otherPlaces: true });
  c.run({ ...RIDE, placed: Array.from({ length: 200 }, () => ({ cls: "BP_Bench_C", broken: true })) });
  await Promise.all([a.playing(), b.playing(), c.playing()]);
  expect((await done(a, "off")).note).toMatch(/a field that is needed/);
  expect((await done(b, "off")).note).toMatch(/places in the level/);
  expect((await done(c, "off")).note).toMatch(/not built as expected/);
  expect(a.newest("steps")).toMatchObject({ skater: "ok", map: "failed" });
});

test.concurrent("a part that can't be read is left out, and when none can only the level is missing", LONG, async ({ onTestFinished }) => {
  const [a, b] = await Promise.all([start(onTestFinished), start(onTestFinished)]);
  const placed = [...LEVEL!, { cls: "BP_Bench_C", part: 1, at: [9000, 0, 0] as [number, number, number], rails: [RAIL] }];
  a.run({ ...RIDE, placed, parts: 3, lostParts: [1] });
  b.run({ ...RIDE, placed, parts: 3, lostParts: [0, 1, 2] });
  expect(await done(a)).toMatchObject({ more: true, list: expect.objectContaining({ length: 9 }) });
  expect((await done(b, "off")).note).toMatch(/what the level holds was not found/);
  await until(() => expect(b.newest("steps")).toMatchObject({ skater: "ok", map: "failed" }));
});

test.concurrent("a level with a very long name, and a build whose fields lie farther than there is room for", LONG, async ({ onTestFinished }) => {
  const [a, b] = await Promise.all([start(onTestFinished), start(onTestFinished)]);
  const level = `My_${"Very_".repeat(20)}Long_Park`;
  a.run({ ...RIDE, level, placed: LEVEL });
  b.run({ ...RIDE, stamp: 0x12345678, shift: 0x600 });
  await until(() => expect(a.newest("place")).toEqual({ level: level.slice(0, 63) }), 10_000);
  await done(a);
  await b.stage("unsupported");
});

test.concurrent("odd curves are left out, and a level with too much in it is read up to the limit", LONG, async ({ onTestFinished }) => {
  const s = await start(onTestFinished);
  const odd = (point: number[]) => ({ cls: "BP_Bench_C", rails: [{ points: [[0, 0, 0], point] }] });
  const many = Array.from({ length: 700 }, () => ({ cls: "StaticMeshActor" }));
  s.run({ ...RIDE, placed: [odd([NaN, 0, 0]), odd([9e9, 0, 0]), odd([1, 0, 0]), { cls: "BP_Bench_C", rails: [RAIL] }, ...many] });
  await s.playing();
  const things = await done(s);
  expect(things.more).toBe(true);
  expect(things.list).toEqual([{ kind: "rail", points: [0, 0, 5, 40, 0, 5] }]);
});

test.concurrent("the probe counts into the log, and only when its file is there", LONG, async ({ onTestFinished }) => {
  const a = await start(onTestFinished, { probe: "probe" });
  const b = await start(onTestFinished, { probe: "no" });
  for (const s of [a, b]) s.run({ ...RIDE, placed: LEVEL });
  await Promise.all([a.playing(), b.playing()]);
  await until(() => expect(a.log()).toMatch(/probe: done/), 90_000);
  expect(a.log()).toMatch(/probe: 5 of GrindSplineComponent/);
  expect(a.log()).toMatch(/probe: BP_Challenge_C Thing in PersistentLevel at 300 0 0/);
  await done(b);
  expect(b.log()).not.toMatch(/probe/);
});

test.concurrent("a part that is unloaded while it is read takes nothing else with it", LONG, async ({ onTestFinished }) => {
  const s = await start(onTestFinished);
  const first = { cls: "BP_Bench_C", rails: [RAIL] };
  const rest = (broken: boolean) => Array.from({ length: 560 }, () => ({ cls: "StaticMeshActor", part: 1, broken }));
  s.run({ ...RIDE, parts: 2, placed: [first, ...rest(false)] });
  await s.playing();
  await until(() => expect(s.newest("things")).toMatchObject({ state: "reading" }), 15_000);
  await sleep(500);
  s.run({ ...RIDE, parts: 1, placed: [first, ...rest(true)] });
  expect((await done(s)).list).toHaveLength(1);
});

/** With a clock in which only reads and pauses take time, much faster than it says: game-src/test/clock.c. And none of the short pauses above. */
const TIMED = { slowMs: 1 };
const timed = (flags: string[] = []) =>
  buildNative(
    [...readdirSync(join(mod, "game-src")).filter((f) => f.endsWith(".c")).map((f) => join(mod, "game-src", f)), join(mod, "game-src/test/clock.c")], // prettier-ignore
    ["-Dusleep=test_sleep", "-Dgettimeofday=test_time", ...flags],
  );
const CITY: World = {
  ...RIDE,
  paused: true, // a file this large is not written again and again
  room: 0x1000000,
  shapes: { block: { half: [200, 100, 50] } },
  placed: Array.from({ length: 4500 }, (_, i) => ({ cls: "StaticMeshActor", mesh: "block", at: [(i % 70) * 1000, Math.floor(i / 70) * 1000, 0] as [number, number, number] })), // prettier-ignore
};

describe("with what reading takes on the device", () => {
  let clocked: string;
  beforeAll(() => void (clocked = timed()), 60_000);

  for (const [what, env] of [
    ["0.3 ms", { READ_US: "300" }],
    ["0.15 ms, and every now and then one of 15 ms", { READ_US: "150", STRAY: "150" }],
  ] as const)
    test.concurrent(`a whole city of 4,500 things is read at ${what} a read, with the missions, and nothing stops`, LONG, async ({ onTestFinished }) => {
      const s = await start(onTestFinished, { ...TIMED, other: clocked, env });
      s.run({ ...CITY, ...PLAYED, placed: [...CITY.placed!, { cls: "NPCQuestGiver", at: [100, 0, 0], giver: "Ann", gives: ["QD_Else"] }] });
      await until(() => expect(s.newest("tasks"), s.log()).toMatchObject({ state: "done" }), 90_000);
      await until(() => expect(s.newest("shapes"), s.log()).toMatchObject({ state: "done" }), 90_000);
      expect(s.newest("shapes").boxes).toHaveLength(4500 * 8);
      expect(s.newest("shapes").more).toBeUndefined();
      await until(() => expect(s.newest("tasks").offers, s.log()).toMatchObject([{ id: "QD_Else" }]), 20_000);
      expect((await s.told("tricks")).list).toHaveLength(3);
      expect(s.newest("status")).toMatchObject({ stage: "playing" });
      expect(s.log()).not.toMatch(/went into reading|stopped/);
      // no more than its share, and a little for what one step takes too much
      const shares = [...s.log().matchAll(/, (\d+\.\d)% of the time/g)].map((m) => Number(m[1]));
      expect(shares.length).toBeGreaterThan(2);
      expect(Math.max(...shares)).toBeLessThan(7);
    });

  test.concurrent("the game instance is found behind many other objects, however slow it is", LONG, async ({ onTestFinished }) => {
    const [a, b] = await Promise.all([start(onTestFinished, { ...TIMED, other: clocked }), start(onTestFinished, { ...TIMED, other: clocked, env: { READ_US: "1000" } })]); // prettier-ignore
    for (const s of [a, b]) s.run({ ...RIDE, paused: true, room: 0x1000000, crowd: 5000 });
    await Promise.all([a, b].map((s) => until(() => expect(s.newest("steps"), s.log()).toMatchObject({ skater: "ok" }), 90_000)));
    for (const s of [a, b]) expect(s.log()).not.toMatch(/went into reading|stopped/);
  });

  test.concurrent("where reading is very slow the page hears that the rest waits, and nothing stops", LONG, async ({ onTestFinished }) => {
    const s = await start(onTestFinished, { ...TIMED, other: clocked, env: { READ_US: "1500" } });
    s.run(CITY);
    await until(() => expect(s.newest("status")?.waits, s.log()).toBeGreaterThanOrEqual(50), 90_000);
    expect(s.newest("status").stage).toBe("playing");
    expect(s.log()).not.toMatch(/went into reading|stopped/);
  });

  test("the page gets what there is while a level takes long, and then all of it", LONG, async ({ onTestFinished }) => {
    const s = await start(onTestFinished, { ...TIMED, other: timed(["-DPART_TIME=500u"]) });
    s.run(CITY);
    const part = await until(() => {
      expect(s.newest("shapes")?.boxes.length, s.log()).toBeGreaterThan(0);
      return s.newest("shapes");
    }, 90_000);
    expect(part).toMatchObject({ state: "reading" });
    await until(() => expect(s.newest("shapes"), s.log()).toMatchObject({ state: "done" }), 90_000);
    expect(s.newest("shapes").boxes.length).toBeGreaterThan(part.boxes.length);
  });
});

test.concurrent("a closed rail is round all the way, and one that is too long is missed aloud", LONG, async ({ onTestFinished }) => {
  const s = await start(onTestFinished);
  const k = 1657; // the slope that makes a quarter of a circle of 10 m
  const circle = [[1000, 0, 0, 0, k, 0], [0, 1000, 0, -k, 0, 0], [-1000, 0, 0, 0, -k, 0], [0, -1000, 0, k, 0, 0]]; // prettier-ignore
  s.run({ ...RIDE, placed: [{ cls: "BP_Bench_C", rails: [{ points: circle, curved: true, loops: true }] }] });
  await s.playing();
  const points: number[] = (await done(s)).list[0].points;
  expect(points.slice(-3)).toEqual(points.slice(0, 3));
  for (let i = 0; i < points.length; i += 3) expect(Math.abs(Math.hypot(points[i]!, points[i + 1]!) - 100)).toBeLessThan(3);
  expect(points).toHaveLength(17 * 3);
  const long = Array.from({ length: 250 }, (_, i) => [i * 50, 0, 0]);
  s.run({ ...RIDE, level: "Mill", placed: [{ cls: "BP_Bench_C", rails: [{ points: long }] }] });
  await until(() => expect(s.newest("things")).toMatchObject({ level: "Mill", state: "done", more: true, list: [] }), 15_000);
});

const HOUSES: World["shapes"] = {
  house: { name: "SM_House_A", origin: [0, 0, 400], half: [1000, 500, 400] },
  floor: { half: [900, 400, 10] },
  plane: { half: [500, 500, 0] },
  oak: { name: "SM_Oak_Tree_01", origin: [0, 0, 300], half: [200, 200, 300] },
  sky: { half: [90_000, 90_000, 90_000] },
  crumb: { half: [5, 5, 5] },
  step: { name: "STM_Plaza_5Stair", half: [100, 20, 10] },
};
const numbers = (list: number[], of: number) => Array.from({ length: list.length / of }, (_, i) => list.slice(i * of, i * of + of));

test.concurrent("the shapes of the level: turned, many at once, trees, and nothing that is hidden or under a roof", LONG, async ({ onTestFinished }) => {
  const s = await start(onTestFinished);
  const placed: World["placed"] = [
    { cls: "StaticMeshActor", mesh: "house", at: [0, 0, 0], turned: 30 },
    { cls: "StaticMeshActor", mesh: "floor", at: [0, 0, 300], turned: 30 },
    { cls: "StaticMeshActor", mesh: "plane", at: [5000, 0, 0], size: 2 },
    { cls: "StaticMeshActor", mesh: "house", at: [9000, 0, 0], hidden: true },
    { cls: "StaticMeshActor", mesh: "sky" },
    { cls: "StaticMeshActor", mesh: "crumb", at: [3000, 3000, 0] },
    { cls: "LODActor", mesh: "house", at: [20_000, 0, 0] },
    { cls: "StaticMeshActor", mesh: "oak", at: [-4000, 0, 0] },
    { cls: "BP_Bench_C", mesh: "step", hangs: true, at: [0, 4000, 50] },
    { cls: "StaticMeshActor", mesh: "step", at: [0, 8000, 0], turned: 90, many: [[0, 0, 0], [0, 100, 20], [0, 200, 40], [0, -100, 0, 0, 100, 0, 0, 0, 0, 0, 1, 0, 1000, 0, 0, 1]] }, // prettier-ignore
    { cls: "InstancedFoliageActor", mesh: "oak", many: [[0, -4000, 0], [0, -6000, 0]] }, // prettier-ignore
  ];
  s.run({ ...RIDE, shapes: HOUSES, placed });
  const { boxes, green } = await s.told("shapes");
  expect(numbers(green, 5)).toEqual(expect.arrayContaining([[-400, 0, 20, 0, 60], [0, -400, 20, 0, 60], [0, -600, 20, 0, 60]])); // prettier-ignore
  expect(green).toHaveLength(15);
  const all = numbers(boxes, 8);
  expect(all).toContainEqual([0, 0, 100, 50, 300, 0, 80, 1]);
  expect(all).toContainEqual([500, 0, 100, 100, 0, 0, 0, 0]);
  expect(all).toContainEqual([0, 400, 10, 2, 0, 4, 6, 4]);
  for (const x of [0, -10, -20])
    expect(
      all.some((b) => b[0] === x && b[1] === 800 && b[2] === 10 && b[3] === 2 && b[4] === 900),
      `${x}`,
    ).toBe(true);
  expect(all).toHaveLength(7);
  expect(all.map((b) => b[6])).toEqual(all.map((b) => b[6]!).sort((a, b) => a - b));
  // a part of the level goes, and with it what stood there
  s.run({ ...RIDE, shapes: HOUSES, placed, parts: 2, level: "Mill" });
  await until(() => expect(s.newest("shapes")).toMatchObject({ level: "Mill", state: "done" }), 15_000);
  s.run({ ...RIDE, shapes: HOUSES, placed: [...placed, { cls: "StaticMeshActor", mesh: "house", at: [0, 20_000, 0], part: 2 }], parts: 3, level: "Mill" });
  await until(() => expect(numbers(s.newest("shapes").boxes, 8)).toHaveLength(8), 15_000);
  s.run({ ...RIDE, shapes: HOUSES, placed, parts: 2, level: "Mill" });
  await until(() => expect(numbers(s.newest("shapes").boxes, 8)).toHaveLength(7), 15_000);
});

test.concurrent("a map that is longer than a message may be comes without its smallest things, and says so", LONG, async ({ onTestFinished }) => {
  const s = await start(onTestFinished);
  // 12,900 with long numbers, far up and far out
  const many = Array.from({ length: 12_900 }, (_, i) => [1_100_000 + (i % 110) * 500, -1_300_000 - Math.floor(i / 110) * 500, 150_000 + i]);
  s.run({ ...RIDE, paused: true, shapes: { slab: { half: [200, 150, 15] }, house: { half: [1000, 900, 900] } }, placed: [{ cls: "StaticMeshActor", mesh: "slab", turned: 77.7, many }, { cls: "StaticMeshActor", mesh: "house" }] }); // prettier-ignore
  const { boxes, more } = await s.told("shapes");
  expect(more).toBe(true);
  expect(boxes.length / 8).toBeGreaterThan(9000);
  expect(JSON.stringify(boxes).length).toBeLessThan(451_000);
  expect(numbers(boxes, 8)).toContainEqual([0, 0, 100, 90, 0, -90, 90, 1]);
});

test.concurrent("the kind of a mesh comes from its name, and what is skated stays under a roof", LONG, async ({ onTestFinished }) => {
  const s = await start(onTestFinished);
  const names: [name: string, kind: number][] = [
    ["STM_Old_10StairHandrail", 5], ["STM_Old_Planter11StairLSoil", 11], ["SM_Plaza_Fountain_3Stair_Ledges", 6], ["STM_TrafficLightPole_A", 12],
    ["SMG_Sidewalk_Long", 3], ["STM_ParkBench", 7], ["Old_Carpet", 0], ["STM_JerseyBarrier_02", 9], ["STM_GarageRoad_A_Curb", 14], ["Trail_Big", 0],
    ["STM_5Stair_Handiramp", 15], ["BP_Dist_Car_2", 13], ["STM_Mainroad_AK", 2], ["Pool", 10], ["STM_Old_Fountain", 10], ["STM_FountainStairs_B", 4], ["Park_Statue_2", 16],
  ]; // prettier-ignore
  const shapes: World["shapes"] = {
    ...HOUSES,
    ...Object.fromEntries(names.map(([name], i) => [`m${i}`, { name, half: [100, 50, 20] as [number, number, number] }])),
  };
  const put = (mesh: string, at: [number, number, number]) => ({ cls: "StaticMeshActor", mesh, at });
  s.run({
    ...RIDE,
    shapes,
    placed: [...names.map((_, i) => put(`m${i}`, [i * 1000, 20_000, 20])), put("house", [0, 0, 0]), put("m5", [0, 0, 20]), put("m6", [300, 0, 20])],
  });
  const all = numbers((await s.told("shapes")).boxes, 8);
  names.forEach(([name, kind], i) => expect(all.find((b) => b[0] === i * 100 && b[1] === 2000)?.[7], name).toBe(kind));
  expect(all.filter((b) => b[1] === 0).map((b) => b[7])).toEqual([7, 1]);
});

test.concurrent("without the shapes the marks of the level are still there", LONG, async ({ onTestFinished }) => {
  const s = await start(onTestFinished);
  s.run({ ...RIDE, ...PLAYED, shapes: HOUSES, placed: [...LEVEL!, { cls: "StaticMeshActor", mesh: "house" }], renamed: ["ExtendedBounds"] });
  expect((await done(s)).list).toHaveLength(9);
  expect((await s.told("shapes", "off")).note).toMatch(/a field that is needed/);
  expect((await s.told("tasks")).list).toHaveLength(2);
});
