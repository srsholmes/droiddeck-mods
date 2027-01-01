import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkBuilt, checkVersion } from "@mods/cli/testing";
import { parseLine } from "@mods/kit";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { decodeRows, readPack } from "./art/pack.ts";
import { ofThisSave } from "./logic/save.ts";
import { gaveUp } from "./logic/words.ts";
import { protocol } from "./protocol.ts";

/** Runs the real reader.c and pictures.c against the made-up game in game-src/test/. */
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
    "-lm",
    "-lpthread",
  ]);

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "ori-wotw-"));
  compile("harness", "test/harness.c", "reader.c");
  compile("pictures", "test/pictures.c", "pictures.c");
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
  return { messages, last, missing: [...missing].sort(), rejected, stages: [...stages] };
}

describe("reader.c speaks the protocol", () => {
  test("while playing", () => {
    const { last, missing, rejected, stages } = play("play");
    expect(stages).toEqual([4]);
    expect(missing).toEqual([]);
    expect(rejected).toEqual([]);
    expect(last.place).toEqual({ doing: "play", save: 0, area: 1, x: 4, y: -3 });
    expect(last.outline.rooms).toEqual([
      [0, 0, 100, 0, 100, -56, 0, -50],
      [100, 0, 200, 0, 200, -50, 100, -56],
      [0, 0, 100, 0, 100, -56],
    ]);
    expect(last.rooms).toEqual({ save: 0, area: 1, seen: "210" }); // found by the rooms' own numbers, not by their order
    expect(last.ori).toEqual({
      save: 0,
      light: 1250,
      ore: 6,
      keys: 2,
      buttons: [1002, 2010, 0],
      slots: 4,
      shards: [
        [8, 2],
        [1, 1],
        [39, 1],
      ],
    });
  });

  test("icons: taken comes from the game's store, revealed from the list of revealed ones", () => {
    const { list } = play("play").last.icons;
    expect(list).toHaveLength(30); // more than one slice
    expect(list.slice(0, 5)).toEqual([
      [33, 3, -2, 8 + 1],
      [29, 12, -3, 8 + 2],
      [28, 5, -1, 0],
      [17, 15, -1, 8 + 16],
      [24, 16, -1, 8 + 4],
    ]);
    expect(play("revealed").last.icons.list.every((i: number[]) => i[3]! & 4)).toBe(true);
  });

  test("only quests under way, in the game's words", () => {
    expect(play("play").last.quests.list).toEqual([
      { name: 'Hand to "Hand"', kind: 1, text: "Bring it to the élder." },
      { name: "Main", kind: 0, followed: true },
    ]);
  });

  test("before and between", () => {
    expect(play("menu")).toMatchObject({ stages: [3], last: { place: { doing: "menu" } } });
    expect(play("loading").last).toEqual({ place: { doing: "loading", save: 0 } });
    expect(play("scene").last).toEqual({ place: { doing: "scene", save: 0 } });
  });

  test("walking into another area never mixes the two", () => {
    const { messages, last } = play("moved");
    expect(last.place.area).toBe(4);
    expect(last.icons).toMatchObject({ area: 4 });
    expect(last.icons.list).toHaveLength(5);
    expect(last.rooms).toEqual({ save: 0, area: 4, seen: "000" });
    for (const m of messages.filter((m) => m.topic === "icons")) expect(m.data.list).toHaveLength(m.data.area === 4 ? 5 : 30);
  });

  test("after the title screen nothing of the save before counts, and all of it is sent again", () => {
    const { messages, last } = play("othersave");
    const title = messages.findIndex((m) => m.data.doing === "menu");
    const at = messages[title]!.data;
    const [old, fresh] = [messages.slice(0, title), messages.slice(title)];
    for (const topic of ["rooms", "icons", "ori", "quests"]) {
      const before = old.filter((m) => m.topic === topic);
      const after = fresh.filter((m) => m.topic === topic);
      expect(before.map((m) => ofThisSave(m.data, at)).filter(Boolean)).toEqual([]);
      expect(after.length).toBeGreaterThan(0);
      for (const m of after) expect(ofThisSave(m.data, last.place)).toBe(m.data);
    }
    expect(last.rooms).toMatchObject({ area: 1, seen: "000" });
  });

  test("values out of range are left out and named for the log", () => {
    const { last, rejected } = play("odd");
    expect(last.place).toEqual({ doing: "play", save: 0 });
    expect(last.ori).not.toHaveProperty("ore");
    expect(last.ori).not.toHaveProperty("buttons"); // one that cannot be right: "nothing on it" would be a guess
    expect(last.ori.shards).toEqual([
      [8, 2],
      [39, 1],
    ]);
    expect(rejected.sort()).toEqual(["ori: a shard's level", "ori: ability on a button", "ori: ore", "place: area", "place: position"]);
  });

  test("names this version does not have cost only their own detail, and unreadable secrets count as secret", () => {
    const { last, missing } = play("renamed");
    expect(missing).toEqual(["icons: IsSecret", "ori: m_ore", "place: m_prevPosition", "quests: QuestsController"]);
    expect(last.place).toEqual({ doing: "play", save: 0, area: 1 });
    expect(last.ori).not.toHaveProperty("ore");
    expect(last.icons.list.every((i: number[]) => i[3]! & 2)).toBe(true);
  });

  test("without the game's store nothing is called still to be found, and no quest list is called empty", () => {
    const { last, missing } = play("nostore");
    expect(last).not.toHaveProperty("icons");
    expect(last).not.toHaveProperty("quests");
    expect(missing).toEqual(["icons: m_groupMap", "quests: m_groupMap"]);
    expect(last.place.area).toBe(1);
  });

  test("one icon with a state of another kind is neither found nor missing; the others stay", () => {
    const { list } = play("onestate").last.icons;
    expect(list[0]).toEqual([33, 3, -2, 16]);
    expect(list[1]).toEqual([29, 12, -3, 8 + 2]);
  });

  test("shards that cannot be told apart are not called none", () => {
    const { last } = play("nogain");
    expect(last.ori).not.toHaveProperty("shards");
    expect(last.ori).toMatchObject({ light: 1250, slots: 4 });
  });
});

/** A small archive as Unity 2018.4 writes it, with one texture called like the map of area 5. */
function archive(version = 17) {
  const meta: number[] = [];
  const u32 = (n: number, to = meta) => to.push(n & 255, (n >> 8) & 255, (n >> 16) & 255, n >>> 24);
  meta.push(...Buffer.from("2018.4.24f1\0"));
  u32(19);
  meta.push(0);
  u32(2);
  (u32(114), meta.push(0, 0, 0, ...Array(32).fill(1))); // a script has one more number
  (u32(28), meta.push(0, 255, 255, ...Array(16).fill(1)));
  const object: number[] = [];
  (u32(18, object), object.push(...Buffer.from("howlsOriginAreaMap"), 0, 0));
  (u32(0, object), u32(0, object), u32(8, object), u32(8, object), u32(32, object), u32(10, object), u32(1, object));
  for (let i = 0; i < 12; i++) u32(0, object); // two flags, priority, count, dimension, settings, light map, colour space
  (u32(0, object), u32(100, object), u32(32, object));
  u32(2);
  for (const [at, size, type] of [
    [0, 16, 0],
    [16, object.length, 1],
  ] as const) {
    while (meta.length % 4) meta.push(0);
    (u32(1), u32(0), u32(at), u32(size), u32(type));
  }
  const data = 20 + meta.length;
  const head = Buffer.alloc(20);
  [meta.length, data + 16 + object.length, version, data].forEach((n, i) => head.writeUInt32BE(n, i * 4));
  return Buffer.concat([head, Buffer.from(meta), Buffer.alloc(16), Buffer.from(object)]);
}

describe("pictures.c", () => {
  const run = () => execFileSync(join(dir, "pictures"), [dir, dir, "5"], { encoding: "utf8" });

  test("copies a texture the page can read", () => {
    const red = [0x00, 0xf8, 0x00, 0xf8, 0, 0, 0, 0];
    writeFileSync(join(dir, "resources.assets"), archive());
    writeFileSync(join(dir, "resources.assets.resS"), Buffer.concat([Buffer.alloc(100), Buffer.from([...red, ...red, ...red, ...red])]));
    expect(run()).toContain("map-5.bin found 1 of 1 copied 1 ready 1 other-build 0");
    const file = readFileSync(join(dir, "map-5.bin"));
    const picture = readPack(file.buffer.slice(file.byteOffset, file.byteOffset + file.length)).get("howlsOriginAreaMap")!;
    expect(picture).toMatchObject({ width: 8, height: 8, format: 10 });
    expect([...decodeRows(picture, 0, 8).slice(0, 4)]).toEqual([255, 0, 0, 255]);
  });

  test("a file made for another list of pictures is made again", () => {
    writeFileSync(join(dir, "resources.assets"), archive());
    expect(run()).toContain("stamps differ");
  });

  test("an archive of another kind, or cut short, leaves the file unfinished", () => {
    writeFileSync(join(dir, "resources.assets"), archive(22));
    expect(run()).toContain("found -1 of 1 copied 0 ready 0");
    writeFileSync(join(dir, "resources.assets"), archive());
    writeFileSync(join(dir, "resources.assets.resS"), Buffer.alloc(110));
    expect(run()).toContain("found 1 of 1 copied 0 ready 0");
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
  test("nothing breaks: everything goes on, also a topic that comes in pieces", () => {
    const now = crash("nothing");
    expect(now).toMatchObject({ hello: { off: [] }, place: { x: 59 }, icons: { list: [] }, end: { rounds: 60, beats: true } });
  });

  test("one topic: the page is told in the words it looks for, the rest goes on", () => {
    const now = crash("icons");
    expect(gaveUp(now.hello, "icons")).toBe(true);
    expect(now).toMatchObject({ place: { x: 59 }, end: { beats: true } });
  });

  test("where Ori is, or all of it: nothing more is sent, so the page says how old it is", () => {
    for (const what of ["place", "stage"]) expect(crash(what).end).toEqual({ rounds: 8, beats: false });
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
    expect(start(1)).toEqual({ reads: true, copiers: 1, hooked: false });
  });

  test("a thread that is busy for longer than the wait is still read when it is done, with its pictures", () => {
    expect(start(300)).toMatchObject({ reads: true, copiers: 1 }); // hooked in time, the first tick after the wait
    expect(start(1000)).toMatchObject({ reads: true, copiers: 1 });
  });
});

const mod = join(import.meta.dirname, "..");
test("game/version.dll was built from these sources: run game-src/build.sh after changing them", () =>
  checkBuilt(mod, { folders: ["game-src"], only: /game-src\/[^/]+\.(c|h|def)$/ }));
test("the version is the same on both sides", () => checkVersion(mod, { file: "game-src/main.c", pattern: /#define VERSION "([^"]+)"/ }));
