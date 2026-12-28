import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseLine } from "@mods/kit";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { decodeRows, readPack } from "./art/pack.ts";
import { protocol } from "./protocol.ts";

/** Runs the real reader.c and pictures.c against the made-up game in game-src/test/. */
const source = join(import.meta.dirname, "../game-src");
let dir: string;
const compile = (out: string, ...files: string[]) =>
  execFileSync("cc", ["-std=gnu11", "-D_GNU_SOURCE", "-O1", "-w", "-o", join(dir, out), ...files.map((f) => join(source, f)), "-lm"]);

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "ori-wotw-"));
  compile("harness", "test/harness.c", "reader.c");
  compile("pictures", "test/pictures.c", "pictures.c");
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
    expect(last.place).toEqual({ doing: "play", area: 1, x: 4, y: -3 });
    expect(last.outline.rooms).toEqual([
      [0, 0, 100, 0, 100, -56, 0, -50],
      [100, 0, 200, 0, 200, -50, 100, -56],
      [0, 0, 100, 0, 100, -56],
    ]);
    expect(last.rooms).toEqual({ area: 1, seen: "210" }); // found by the rooms' own numbers, not by their order
    expect(last.ori).toEqual({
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
    expect(play("loading").last).toEqual({ place: { doing: "loading" } });
    expect(play("scene").last).toEqual({ place: { doing: "scene" } });
  });

  test("walking into another area never mixes the two", () => {
    const { messages, last } = play("moved");
    expect(last.place.area).toBe(4);
    expect(last.icons).toMatchObject({ area: 4 });
    expect(last.icons.list).toHaveLength(5);
    expect(last.rooms).toEqual({ area: 4, seen: "000" });
    for (const m of messages.filter((m) => m.topic === "icons")) expect(m.data.list).toHaveLength(m.data.area === 4 ? 5 : 30);
  });

  test("values out of range are left out and named for the log", () => {
    const { last, rejected } = play("odd");
    expect(last.place).toEqual({ doing: "play" });
    expect(last.ori).not.toHaveProperty("ore");
    expect(last.ori.shards).toEqual([
      [8, 2],
      [39, 1],
    ]);
    expect(rejected.sort()).toEqual(["ori: a shard's level", "ori: ore", "place: area", "place: position"]);
  });

  test("names this version does not have cost only their own detail, and unreadable secrets count as secret", () => {
    const { last, missing } = play("renamed");
    expect(missing).toEqual(["icons: IsSecret", "ori: m_ore", "place: m_prevPosition", "quests: QuestsController"]);
    expect(last.place).toEqual({ doing: "play", area: 1 });
    expect(last.ori).not.toHaveProperty("ore");
    expect(last.icons.list.every((i: number[]) => i[3]! & 2)).toBe(true);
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

  test("an archive of another kind, or cut short, leaves the file unfinished", () => {
    writeFileSync(join(dir, "resources.assets"), archive(22));
    expect(run()).toContain("found -1 of 1 copied 0 ready 0");
    writeFileSync(join(dir, "resources.assets"), archive());
    writeFileSync(join(dir, "resources.assets.resS"), Buffer.alloc(110));
    expect(run()).toContain("found 1 of 1 copied 0 ready 0");
  });
});

test("game/version.dll was built from these sources and has the package's version", () => {
  const hash = createHash("sha256");
  for (const file of ["main.c", "reader.c", "reader.h", "pictures.c", "pictures.h", "picture-list.h", "version.def"])
    hash.update(readFileSync(join(source, file)));
  const dll = readFileSync(join(source, "../game/version.dll"));
  const { version } = JSON.parse(readFileSync(join(source, "../companion.json"), "utf8"));
  expect(dll.includes(hash.digest("hex"))).toBe(true);
  expect(dll.includes(`ori-wotw-companion ${version}`)).toBe(true);
  expect(existsSync(join(source, "../game/ori-wotw-companion.log"))).toBe(true);
});
