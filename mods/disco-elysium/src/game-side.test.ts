import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkBuilt, checkVersion } from "@mods/cli/testing";
import { parseLine } from "@mods/kit";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { gaveUp, ofThisSave } from "./logic/words.ts";
import { protocol } from "./protocol.ts";

/** Runs the real reader.c and main.c against the made-up game in game-src/test/. */
const source = join(import.meta.dirname, "../game-src");
let dir: string;
const compile = (out: string, ...files: string[]) =>
  execFileSync("cc", [
    "-std=gnu11",
    "-D_GNU_SOURCE",
    "-O1",
    "-w",
    "-I",
    join(source, "test/windows"),
    "-o",
    join(dir, out),
    ...files.map((f) => join(source, f)),
    "-lpthread",
  ]);

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "disco-elysium-"));
  compile("harness", "test/harness.c", "reader.c");
  compile("main-harness", "test/main-harness.c");
}, 60_000);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** Every finished message in turn, checked against the protocol, and what was left out because it looked wrong. */
function play(situation: string) {
  const messages: { topic: string; data: any }[] = [];
  const missing = new Set<string>();
  const rejected: string[] = [];
  const stages = new Set<number>();
  for (const line of execFileSync(join(dir, "harness"), [situation], { encoding: "utf8" }).trimEnd().split("\n")) {
    const [topic, result, gap, ...rest] = line.split(" ");
    const body = rest.join(" ");
    if (topic === "stage") stages.add(Number(result));
    else if (topic === "rejected") rejected.push(body);
    else {
      if (gap !== "-") missing.add(`${topic}: ${gap}`);
      if (result !== "0") continue;
      const parsed = parseLine(protocol, `{"t":"${topic}","v":1,"session":"s","seq":1${body && ","}${body}}`);
      if (!parsed.ok) throw new Error(`${topic}: ${parsed.error}`);
      messages.push({ topic: topic!, data: parsed.data });
    }
  }
  const last = Object.fromEntries(messages.map((m) => [m.topic, m.data]));
  return { messages, last, missing: [...missing].sort(), rejected: rejected.sort(), stages: [...stages] };
}

describe("reader.c speaks the protocol", () => {
  test("while playing", () => {
    const { last, missing, rejected, stages } = play("play");
    expect({ missing, rejected, stages }).toEqual({ missing: [], rejected: [], stages: [4] });
    expect(last.now).toEqual({ doing: "play", save: 0, day: 2, minutes: 1307, money: 1240, level: 4, points: 1, health: [2, 4], morale: [3, 3] });
    expect(last.sheet.attributes).toEqual([1, 2, 3, 4]);
    expect(last.sheet.skills).toHaveLength(24);
  });

  test("a skill says what changes it, without what the attribute and the points give", () => {
    const [logic] = play("play").last.sheet.skills;
    expect(logic).toEqual({
      value: 4,
      base: 3,
      rank: 1,
      signature: true,
      because: [
        { amount: 2, kind: "item", name: 'Hat "Test"' },
        { amount: -1, kind: "thought", name: "An Idea" },
        { amount: -1, kind: "drug" },
      ],
    });
  });

  test("a signature skill, damage and the rest are told apart", () => {
    const { skills } = play("play").last.sheet;
    expect(skills[6].because).toEqual([
      { amount: 1, kind: "signature" },
      { amount: -2, kind: "damage" },
      { amount: 1, kind: "other" },
    ]);
  });

  test("the number on the character sheet: without what one of the senses gets, with what empty hands give", () => {
    const { skills } = play("play").last.sheet;
    expect(skills[19]).toEqual({ value: 5, base: 4, rank: 1, because: [{ amount: 3, kind: "thought", name: "An Idea", part: "sight" }] });
    expect(skills[20]).toEqual({ value: 8, base: 4, rank: 2, because: [] });
  });

  test("tasks as the journal shows them: what is not visible there is not sent", () => {
    const { list } = play("play").last.tasks;
    expect(list).toHaveLength(23); // more than one slice
    expect(list.slice(0, 3)).toEqual([
      {
        id: "TASK.door",
        name: "Open the door\nor not",
        state: "open",
        timed: true,
        day: 1,
        minutes: 480,
        steps: [
          { name: "Find the key", done: true },
          { name: "Find an axe", done: false },
        ],
      },
      { id: "TASK.done", name: "Get up", state: "done", day: 1, minutes: 500 },
      { id: "TASK.never", name: "Phone home", state: "cancelled", day: 1, minutes: 510 },
    ]);
    expect(JSON.stringify(list)).not.toMatch(/Not shown yet|Nobody knows/);
  });

  test("a task will not wait when one of its open steps will not, as in the journal", () => {
    const { list } = play("play").last.tasks;
    const timed = [0, 1, 2, 3].map((i) => list.find((t: { id: string }) => t.id === `TASK.more_${i}`).timed);
    expect(timed).toEqual([true, undefined, undefined, undefined]); // open; done; cancelled; open, but it can wait
  });

  test("thoughts: neither those still to be found nor the forgotten ones, and what each does now", () => {
    expect(play("play").last.thoughts.list).toEqual([
      { id: "new", name: "New One", state: "known", total: 60, effects: ["Psyche asks -1 of you"] },
      { id: "slow", name: "Slow One", state: "cooking", left: 45, total: 120, effects: ["+1 for each lamp"] },
      { id: "idea", name: "An Idea", state: "fixed", effects: ["-1 Psyche: It is élan"] },
      {
        id: "many",
        name: "Many",
        state: "fixed",
        effects: [
          "Psyche can go 1 higher",
          "Psyche can go up to 7",
          "Logic alone can go up to 6",
          "Everything can go up to 5",
          "Try all again",
          "Try all of Logic again",
          "-2 Logic with a king",
          "+2 Logic with a queen",
          "+1 Logic for A Friend",
          "Tea gives +2",
          "3 more fame",
          "See 25% further",
        ],
      },
    ]);
  });

  test("clothes, by the game's name of the place they are worn at", () => {
    expect(play("play").last.clothes.list).toEqual([
      { slot: "HAT", id: "hat_test", name: 'Hat "Test"', effects: ["+1 Logic", "Hand/Eye Coordination with free hands: -2"] },
      { slot: "COAT", id: "coat_test", name: "Coat", effects: [] },
    ]);
  });

  test("in the player's language, and in English where that has a gap", () => {
    const { last } = play("french");
    expect(last.clothes.list.map((c: { name: string }) => c.name)).toEqual(["Chapeau", "Coat"]);
    expect(last.clothes.list[0].effects[0]).toBe("+1 Logique");
  });

  test("without any language a task keeps the name it was made with; the rest is left out, not called empty", () => {
    const { last } = play("notext");
    expect(last.tasks.list[0].name).toBe("The door");
    expect(last.sheet.skills[0].because[0]).toEqual({ amount: 2, kind: "item" });
    expect(last).not.toHaveProperty("thoughts");
    expect(last).not.toHaveProperty("clothes");
  });

  test("before, between and at the very start", () => {
    expect(play("menu")).toMatchObject({ stages: [3], last: { now: { doing: "menu" } } });
    expect(Object.keys(play("menu").last)).toEqual(["now"]); // the title screen has a character too
    for (const s of ["loading", "starting"]) expect(play(s).last).toEqual({ now: { doing: "loading", save: 0 } });
    expect(play("empty").last).toMatchObject({ tasks: { list: [] }, thoughts: { list: [] }, clothes: { list: [] } });
  });

  test("nothing of the save before counts any more, with or without the title screen in between", () => {
    for (const situation of ["othersave", "sameplace"]) {
      const { messages, last } = play(situation);
      const at = messages.findIndex((m) => m.topic === "now" && m.data.save === last.now.save);
      for (const topic of ["sheet", "tasks", "thoughts", "clothes"]) {
        expect(messages.slice(0, at).filter((m) => m.topic === topic && ofThisSave(m.data, last.now))).toEqual([]);
        expect(ofThisSave(last[topic], last.now)).toBe(last[topic]);
      }
      expect(last.sheet.skills[0].base).toBe(5);
    }
  });

  test("a task that comes in while the list is read is never lost or sent twice", () => {
    const { messages, last } = play("grows");
    expect(last.tasks.list.at(-1).name).toBe("Late");
    for (const m of messages.filter((m) => m.topic === "tasks")) expect(new Set(m.data.list.map((t: { id: string }) => t.id)).size).toBe(m.data.list.length);
  });

  test("values out of range are left out and named for the log", () => {
    const { last, rejected } = play("odd");
    expect(last.now).toEqual({ doing: "play", save: 0, day: 2, level: 4, points: 1, health: [0, 4], morale: [3, 3] });
    expect(last.sheet.attributes).toEqual([1, 2, null, 4]);
    expect(rejected).toEqual(["a time of day", "now: money", "sheet: an attribute", "thoughts: state"]);
  });

  test("names this version does not have cost only their own detail, and no list is called empty for it", () => {
    const { last, missing } = play("renamed");
    expect(missing).toEqual(["clothes: InventoryItemList", "now: money", "sheet: modifiers", "tasks: GainedTasks", "thoughts: _state"]);
    expect(Object.keys(last).sort()).toEqual(["now", "sheet"]);
    expect(last.sheet.skills[0]).toEqual({ value: 4, base: 3, rank: 1, signature: true });
  });
});

test("lists built in another way are not called empty either", () => {
  const { last } = play("inside");
  expect(Object.keys(last).sort()).toEqual(["now", "sheet"]);
  expect(last.sheet.skills[0]).toEqual({ value: 4, base: 3, rank: 1, signature: true });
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
  test("nothing breaks: everything goes on, also a topic that comes in pieces", () => {
    expect(crash("nothing")).toMatchObject({ hello: { off: [] }, now: { money: 59 }, tasks: { list: [] }, end: { rounds: 60, beats: true } });
  });

  test("one topic: the page is told in the words it looks for, the rest goes on", () => {
    const now = crash("tasks");
    expect(gaveUp(now.hello, "tasks")).toBe(true);
    expect(now).toMatchObject({ now: { money: 59 }, end: { beats: true } });
  });

  test("the strip, or all of it: nothing more is sent, so the page says how old it is", () => {
    for (const what of ["now", "stage"]) expect(crash(what).end).toEqual({ rounds: 8, beats: false });
  });
});

describe("main.c at the start", () => {
  /** `answers`: at which of the messages posted to it the game's thread takes its first one. 300 are posted. */
  const start = (answers: number) =>
    JSON.parse(
      execFileSync(join(dir, "main-harness"), ["start", String(answers)], { encoding: "utf8" })
        .trimEnd()
        .split("\n")
        .at(-1)!,
    );

  test("the game's thread answers at once: the hook goes again", () => {
    expect(start(1)).toEqual({ reads: true, hooked: false });
  });

  test("a thread that is busy for longer than the wait is still read when it is done", () => {
    expect(start(300)).toMatchObject({ reads: true });
    expect(start(1000)).toMatchObject({ reads: true });
  });
});

const mod = join(import.meta.dirname, "..");
test("game/version.dll was built from these sources: run game-src/build.sh after changing them", () =>
  checkBuilt(mod, { folders: ["game-src"], only: /game-src\/[^/]+\.(c|h|def)$/ }));
test("the version is the same on both sides", () => checkVersion(mod, { file: "game-src/main.c", pattern: /#define VERSION "([^"]+)"/ }));
