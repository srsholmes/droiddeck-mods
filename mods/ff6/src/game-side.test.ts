import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkBuilt, checkVersion } from "@mods/cli/testing";
import { parseLine } from "@mods/kit";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { protocol } from "./protocol.ts";

/** Runs game-src/reader.c, the real code, against the made-up game in game-src/test/harness.c. */
const source = join(import.meta.dirname, "../game-src");
let dir: string;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "ff6-"));
  execFileSync("cc", ["-std=gnu11", "-O1", "-o", join(dir, "harness"), join(source, "test/harness.c"), join(source, "reader.c"), "-lm"]);
  const standIn = ["-w", "-I", join(source, "test/windows")];
  execFileSync("cc", ["-std=gnu11", "-O1", ...standIn, "-o", join(dir, "main-harness"), join(source, "test/main-harness.c"), "-lpthread"]);
}, 60_000);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function play(situation: string) {
  const topics: Record<string, any> = {};
  const gaps: Record<string, string> = {};
  let stage = 0;
  for (const line of execFileSync(join(dir, "harness"), [situation], { encoding: "utf8" }).trimEnd().split("\n")) {
    const [topic, result, gap, ...body] = line.split(" ");
    if (topic === "stage") stage = Number(result);
    if (gap !== "-") gaps[topic!] = gap!;
    if (topic === "stage" || result !== "0") continue;
    const text = body.join(" ");
    const parsed = parseLine(protocol, `{"t":"${topic}","v":1,"session":"s","seq":1${text && ","}${text}}`);
    if (!parsed.ok) throw new Error(`${topic}: ${parsed.error}`);
    topics[topic!] = (parsed as { data: unknown }).data;
  }
  return { stage, topics, gaps };
}

describe("reader.c speaks the protocol", () => {
  test("on the map", () => {
    const { stage, topics, gaps } = play("field");
    expect(stage).toBe(4);
    expect(gaps).toEqual({});
    // The room starts at tile 10,20 of its map file and is 20 by 30; the party is 1.5 left of and 2.5 above its middle.
    expect(topics.place).toEqual({ map: 396, x: 18, y: 32 });
    expect(topics.party.members.map((m: { id: number }) => m.id)).toEqual([7, 2]);
    expect(topics.party.members[1]).toEqual({
      id: 2,
      name: 'Lo"é😀',
      level: 21,
      hp: 688,
      maxHp: 3270,
      mp: 41,
      esper: 62,
      commands: [10, 7],
      skills: [
        [372, 60],
        [373, 30],
      ],
    });
    expect(topics.bag.items).toEqual([
      [2, 12],
      [32, 1],
    ]);
    expect(topics.flags.story).toMatch(/^80000001(0{8}){30}00000010$/);
    expect(topics.battle).toEqual({ on: false });
  });

  test("in a fight: the fight's own HP, live weaknesses, what was stolen", () => {
    const { topics } = play("battle");
    expect(topics.party.members).toMatchObject([
      { id: 7, hp: 55, mp: 90 },
      { id: 2, hp: 100, mp: 7, armour: true },
    ]);
    expect(topics.party.members[0]).not.toHaveProperty("armour");
    expect(topics.battle).toEqual({
      on: true,
      party: 439,
      enemies: [
        {
          uid: 1,
          id: 264,
          hp: 2410,
          maxHp: 3270,
          res: [
            [6, 1],
            [2, 4],
          ],
          robbed: true,
        },
        {
          uid: 2,
          id: 62,
          hp: 0,
          maxHp: 3270,
          res: [
            [6, 1],
            [2, 4],
          ],
          hidden: true,
          robbed: false,
        },
      ],
    });
  });

  test("before a save is loaded", () => {
    const { stage, topics } = play("title");
    expect(stage).toBe(3);
    expect(topics).toMatchObject({ place: {}, party: { members: [] }, battle: { on: false } });
    expect(topics.flags).toBeUndefined();
  });

  test("values out of range are left out, not sent", () => {
    const { topics } = play("odd");
    expect(topics.place).toEqual({ map: 396 });
    expect(topics.party.members[1].hp).toBeUndefined();
  });

  test("names this version does not have cost only their own detail", () => {
    const { topics, gaps } = play("renamed");
    expect(gaps).toEqual({ place: "fieldController", party: "magicStoneId", flags: "DataStorage" });
    expect(topics.place).toEqual({ map: 396 });
    expect(topics.party.members[1]).not.toHaveProperty("esper");
  });

  test("the class everything hangs on is gone: the stage names it", () => {
    const { stage, gaps } = play("lost");
    expect(stage).toBe(2);
    expect(gaps.stage).toBe("UserDataManager");
  });

  test("a number whose name is gone is left out, not 0, and a theft that can't be seen is not denied", () => {
    const { topics, gaps } = play("bare");
    expect(gaps).toEqual({ party: "currentMP", battle: "stealedTargetsDic" });
    for (const m of topics.party.members) {
      expect(m).not.toHaveProperty("hp");
      expect(m).not.toHaveProperty("mp");
    }
    expect(topics.battle.enemies).toHaveLength(2);
    for (const e of topics.battle.enemies) {
      expect(e).not.toHaveProperty("hp");
      expect(e).not.toHaveProperty("robbed");
      expect(e.maxHp).toBe(3270);
    }
  });

  test("when the game doesn't say whether there is a fight, neither do we", () => {
    const { topics, gaps } = play("blind");
    expect(gaps.battle).toBe("isBattle");
    expect(topics.battle).toBeUndefined();
  });
});

/** main.c with a reader that crashes from the 5th look on: the newest message of each topic. */
function crash(what: string) {
  const out: Record<string, any> = {};
  for (const line of execFileSync(join(dir, "main-harness"), [what, "4"], { encoding: "utf8" }).trimEnd().split("\n")) {
    const parsed = parseLine(protocol, line);
    if (!parsed.ok) throw new Error(`${line}: ${parsed.error}`);
    out[JSON.parse(line).t] = (parsed as { data: unknown }).data;
  }
  return out;
}

describe("main.c takes back what it can no longer read", () => {
  test("nothing breaks: everything stays", () => {
    const now = crash("nothing");
    expect(now.hello).not.toHaveProperty("stopped");
    expect(now.battle.on).toBe(true);
    expect(now.place.map).toBe(396);
  });

  test("one topic: only that one is emptied", () => {
    const now = crash("battle");
    expect(now.battle).toEqual({ on: false });
    expect(now.hello).toMatchObject({ stage: 4, off: ["battle: it kept failing"] });
    expect(now.place.map).toBe(396);
    expect(crash("flags").flags).toEqual({ story: "", treasure: "" });
    expect(crash("party").party).toEqual({ members: [] });
  });

  test("all of it: every topic is emptied and hello says so", () => {
    const now = crash("stage");
    expect(now.hello.stopped).toBe(true);
    expect(now).toMatchObject({ place: {}, party: { members: [] }, bag: { items: [] }, battle: { on: false } });
    expect(now.place).not.toHaveProperty("map");
  });
});

describe("main.c says so when it can never read", () => {
  test("a name everything hangs on is missing", () => {
    expect(crash("class").hello).toMatchObject({ stage: 2, unsupported: "UserDataManager" });
    expect(crash("function").hello.unsupported).toBe("il2cpp_domain_get");
    expect(crash("nothing").hello).not.toHaveProperty("unsupported");
  });

  test("the hook is refused, or the game's thread does not answer", () => {
    for (const what of ["hook", "silent"]) {
      expect(crash(what).hello.stopped).toBe(true);
      expect(crash(what).hello).not.toHaveProperty("unsupported");
    }
  });

  test("the game's thread answers late: reading goes on", () => {
    const now = crash("late");
    expect(now.hello).not.toHaveProperty("stopped");
    expect(now.place.map).toBe(396);
  });
});

const mod = join(import.meta.dirname, "..");
test("game/version.dll was built from these sources: run game-src/build.sh after changing them", () =>
  checkBuilt(mod, { folders: ["game-src"], only: /game-src\/[^/]+\.(c|h|def)$/ }));
test("the version is the same on both sides", () => checkVersion(mod, { file: "game-src/main.c", pattern: /#define VERSION "([^"]+)"/ }));
