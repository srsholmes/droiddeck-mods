import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseLine } from "@mods/kit";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { protocol } from "./protocol.ts";

/** Runs game-src/reader.c, the real code, against the made-up game in game-src/test/harness.c. */
const source = join(import.meta.dirname, "../game-src");
let dir: string;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "ff6-"));
  execFileSync("cc", ["-std=gnu11", "-O1", "-o", join(dir, "harness"), join(source, "test/harness.c"), join(source, "reader.c"), "-lm"]);
}, 60_000);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function play(situation: string) {
  const topics: Record<string, any> = {};
  const gaps: Record<string, string> = {};
  let stage = 0;
  for (const line of execFileSync(join(dir, "harness"), [situation], { encoding: "utf8" }).trimEnd().split("\n")) {
    const [topic, result, gap, ...body] = line.split(" ");
    if (topic === "stage") stage = Number(result);
    else if (gap !== "-") gaps[topic!] = gap!;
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
    expect(topics.party.members[1]).toMatchObject({ hp: 100, mp: 7 });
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
});

test("game/version.dll was built from these sources", () => {
  const hash = createHash("sha256");
  for (const file of ["main.c", "reader.c", "reader.h", "version.def"]) hash.update(readFileSync(join(source, file)));
  expect(readFileSync(join(source, "../game/version.dll")).includes(hash.digest("hex"))).toBe(true);
});
