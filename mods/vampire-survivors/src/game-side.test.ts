import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkBuilt, checkVersion } from "@mods/cli/testing";
import { parseLine } from "@mods/kit";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { gaveUp } from "./logic/steps.ts";
import { protocol } from "./protocol.ts";

/** Runs game-src/reader.c, the real code, against the made-up game in game-src/test/harness.c. */
const source = join(import.meta.dirname, "../game-src");
let dir: string;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "vampire-survivors-"));
  execFileSync("cc", ["-std=gnu11", "-O1", "-o", join(dir, "harness"), join(source, "test/harness.c"), join(source, "reader.c"), "-lm"]);
  const standIn = ["-w", "-I", join(source, "test/windows")];
  execFileSync("cc", ["-std=gnu11", "-O1", ...standIn, "-o", join(dir, "main-harness"), join(source, "test/main-harness.c"), "-lpthread"]);
}, 60_000);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

interface Round {
  stage: number;
  topics: Record<string, any>;
  gaps: Record<string, string>;
}
/** Every reading of the game in turn, and what was left out because it looked wrong. */
function play(situation: string) {
  const rounds: Round[] = [];
  const rejected: string[] = [];
  for (const line of execFileSync(join(dir, "harness"), [situation], { encoding: "utf8" }).trimEnd().split("\n")) {
    const [topic, result, gap, ...rest] = line.split(" ");
    const body = rest.join(" ");
    if (topic === "stage") {
      rounds.push({ stage: Number(result), topics: {}, gaps: {} });
      continue;
    }
    if (topic === "rejected") {
      rejected.push(body);
      continue;
    }
    const round = rounds.at(-1)!;
    if (gap !== "-") round.gaps[topic!] = gap!;
    if (result !== "0") continue;
    const parsed = parseLine(protocol, `{"t":"${topic}","v":1,"session":"s","seq":1${body && ","}${body}}`);
    if (!parsed.ok) throw new Error(`${topic}: ${parsed.error}`);
    round.topics[topic!] = (parsed as { data: unknown }).data;
  }
  return { rounds, first: rounds[0]!, last: rounds.at(-1)!, rejected };
}

describe("reader.c speaks the protocol", () => {
  test("during a run", () => {
    const { first, last, rejected } = play("run");
    expect(first.stage).toBe(4);
    expect(first.gaps).toEqual({});
    expect(rejected).toEqual([]);
    expect(first.topics.run).toEqual({
      cycle: 30,
      cycles: 2,
      on: true,
      stage: 11,
      name: "Mad Forest",
      minute: 10,
      time: 612,
      level: 34,
      gold: 1234,
      kills: 5678,
    });
    // The destroyed knife is gone, though its shell is still in the list.
    expect(first.topics.build).toEqual({
      weapons: [
        [3, 8],
        [9, 5],
      ],
      passives: [[40, 2]],
      weaponSlots: 6,
      passiveSlots: 6,
    });
    expect(first.topics.pool).toEqual({ primed: [100], banished: [], offered: [9, 40, 41], collected: [3, 100] });
    expect(first.topics.offer).toEqual({ open: false });
    // The big tables come once per run.
    expect(Object.keys(last.topics)).toEqual(["run", "build", "offer"]);
  });

  test("the weapon table, with recipes and without the freed entry", () => {
    const items = play("run").first.topics.items.list;
    const by = (id: number) => items.find((i: { id: number }) => i.id === id);
    expect(items).toHaveLength(10);
    expect(by(3)).toEqual({ id: 3, name: "Whip", art: "Whip.png", levels: 8, into: 100 });
    expect(by(9).name).toBe('Axe "\\');
    expect(by(41)).toEqual({ id: 41, name: "Candelabrador", levels: 5, passive: true }); // picture in a DLC sheet
    expect(by(42).found).toBe(true);
    expect(by(100)).toMatchObject({ evolved: true, from: [3], req: [40] });
    expect(by(102).hidden).toBe(true);
    expect(by(103).special).toBe(true); // a result without ingredients
    expect(by(104)).toMatchObject({ from: [7], max: [42] });
  });

  test("the stage's plan", () => {
    expect(play("run").first.topics.chests).toEqual({
      stage: 11,
      minutes: [
        { at: 0 },
        { at: 3, bosses: 1, evolves: false, chance: 100, events: ["BAT_SWARM"] },
        { at: 8, bosses: 1 },
        { at: 10, bosses: 2, evolves: true, chance: 30, events: ["FLOWER_WALL"] },
      ],
    });
  });

  test("a level-up: weapon, limit break, item, and a card not filled in yet", () => {
    expect(play("levelup").first.topics.offer).toEqual({
      open: true,
      cards: [
        { kind: "gear", id: 9 },
        { kind: "limit", id: 3 },
        { kind: "item", name: "Coin Bag" },
      ],
    });
  });

  test("a run that is not endless has no rounds", () => {
    const { run } = play("levelup").first.topics;
    expect(run.minute).toBe(10);
    expect(run).not.toHaveProperty("cycle");
    expect(run).not.toHaveProperty("cycles");
  });

  test("what a reroll takes off the game's list stays offered until the next run", () => {
    const { rounds } = play("reroll");
    expect(rounds.map((r) => r.topics.pool?.offered)).toEqual([[9, 40, 41], [9, 40, 41], undefined, [9, 41]]);
  });

  test("before the first run", () => {
    const { first } = play("menu");
    expect(first).toEqual({ stage: 3, gaps: {}, topics: { run: { on: false }, offer: { open: false } } });
  });

  test("after a run: over, with its last numbers, and nothing followed into destroyed objects", () => {
    const { last } = play("over");
    expect(last.stage).toBe(3);
    expect(last.topics.run).toMatchObject({ on: false, time: 612, kills: 5678 });
    expect(last.topics.build).toBeUndefined(); // the page keeps the one it has
  });

  test("a table the game has not made yet is waited for", () => {
    const { first } = play("loading");
    expect(first.topics.items).toBeUndefined();
    expect(first.gaps).toEqual({});
  });

  test("values out of range are left out and named for the log", () => {
    const { first, rejected } = play("odd");
    expect(first.topics.run).not.toHaveProperty("time");
    expect(first.topics.build.weapons).toEqual([[3, 8]]);
    expect(rejected).toEqual(["run: time", "build: level"]);
  });

  test("names this version does not have cost only their own detail", () => {
    const { first, rejected } = play("renamed");
    expect(first.gaps).toEqual({
      run: "_level",
      build: "_maxWeaponBonus",
      offer: "m_visibility",
      pool: "LevelUpFactory",
      items: "<hidden>k__BackingField",
      chests: "<eventType>k__BackingField",
    });
    expect(first.topics.run).not.toHaveProperty("level");
    expect(first.topics.build).not.toHaveProperty("weaponSlots");
    expect(first.topics.offer).toEqual({ open: false }); // so the build, the clock and the chests go on
    expect(first.topics.pool).toEqual({ collected: [3, 100] });
    expect(first.topics.items.list.every((i: { hidden?: true }) => i.hidden)).toBe(true); // rather too little than a secret told
    expect(rejected).toEqual([]);
  });
});

/** main.c with a reader that crashes from the 5th look on: the newest message of each topic, and how it ended. */
function crash(what: string) {
  const out: Record<string, any> = {};
  let end = { rounds: 0, beats: true };
  for (const line of execFileSync(join(dir, "main-harness"), [what, "4"], { encoding: "utf8" }).trimEnd().split("\n")) {
    if (line.startsWith('{"rounds"')) {
      end = JSON.parse(line);
      continue;
    }
    const parsed = parseLine(protocol, line);
    if (!parsed.ok) throw new Error(`${line}: ${parsed.error}`);
    out[JSON.parse(line).t] = (parsed as { data: unknown }).data;
  }
  return { ...out, end } as Record<string, any>;
}

describe("main.c when reading keeps failing", () => {
  test("nothing breaks: everything goes on", () => {
    expect(crash("nothing")).toMatchObject({ hello: { off: [] }, run: { time: 23 }, pool: { primed: [23] }, end: { rounds: 24, beats: true } });
  });

  test("the lists for chests: the page is told in the words it looks for, the rest goes on", () => {
    const now = crash("pool");
    expect(gaveUp(now.hello, "pool")).toBe(true);
    expect(now).toMatchObject({ run: { time: 23 }, end: { beats: true } });
  });

  test("the run, the build or the cards: nothing more is sent, so the page says how old it is", () => {
    for (const what of ["run", "build", "offer", "stage"]) expect(crash(what).end).toEqual({ rounds: 8, beats: false });
  });
});

const mod = join(import.meta.dirname, "..");
test("game/version.dll was built from these sources: run game-src/build.sh after changing them", () =>
  checkBuilt(mod, { folders: ["game-src"], only: /game-src\/[^/]+\.(c|h|def)$/ }));
test("the version is the same on both sides", () => checkVersion(mod, { file: "game-src/main.c", pattern: /#define VERSION "([^"]+)"/ }));
