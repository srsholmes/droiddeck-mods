import { existsSync, openSync, readSync } from "node:fs";
import { join } from "node:path";
import { unpack } from "@mods/art";
import { describe, expect, test } from "vitest";
import { portraits } from "../data/portraits.ts";
import { skills } from "../data/skills.ts";
import { readTextures, type Read } from "./archive.ts";
import { archive, crunched } from "./crunch.fake.ts";
import { uncrunch } from "./crunch.ts";
import { partReader } from "./part.ts";

const from =
  (bytes: Uint8Array): Read =>
  async (at, length) =>
    bytes.slice(at, at + length);

describe("crunched pictures", () => {
  // Two colour pairs: pure red to black, and 31 steps of blue further on.
  const ends = [
    [31, 0, 0, 0, 0, 0],
    [1, 0, 31, 0, 0, 0],
  ];
  const plain = Array(8).fill(0);

  test("a block takes a new colour pair, the one on its left, or the one above", () => {
    // 8 x 8 points, four blocks. First what each block does: 0 new, 1 as on the left, 2 as above; lowest bits first, by columns.
    const group = 0 | (2 << 2) | (0 << 4); // left: new, below it as above; right: new; below it (bits 6 and 7): new
    const file = crunched({ width: 8, height: 8, ends, picks: [plain], blocks: [group, 0, 0, 1, 0, 0, 1, 0] });
    const picture = uncrunch(file);
    expect(picture).toMatchObject({ format: "bc1", width: 8, height: 8 });
    const points = unpack(picture);
    const at = (x: number, y: number) => [...points.subarray((y * 8 + x) * 4, (y * 8 + x) * 4 + 3)];
    expect([at(0, 0), at(4, 0), at(0, 4), at(4, 4)]).toEqual([
      [255, 0, 0],
      [0, 0, 255],
      [255, 0, 0],
      [0, 0, 255],
    ]);
  });

  test("an odd edge: the blocks outside are read and dropped", () => {
    const { data, width } = uncrunch(crunched({ width: 4, height: 4, ends, picks: [plain], blocks: [0, 1, 0, 0, 0, 0, 0, 0, 0] }));
    expect([data.length, width]).toEqual([8, 4]);
    expect(data[0]! | (data[1]! << 8)).toBe(31); // the second pair's blue
  });

  test("with alpha", () => {
    const file = crunched({
      width: 4,
      height: 4,
      ends,
      picks: [plain],
      alphaEnds: [[60, 10]],
      alphaPicks: [Array(8).fill(0)],
      blocks: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    });
    const picture = uncrunch(file);
    expect(picture.format).toBe("bc3");
    expect([...unpack(picture).subarray(0, 4)]).toEqual([255, 0, 0, 60]);
  });

  test("something else, or half of one, is an error and not a picture", () => {
    expect(() => uncrunch(new Uint8Array(200))).toThrow("not a crunched picture");
    const file = crunched({ width: 8, height: 8, ends, picks: [plain], blocks: Array(9).fill(0) });
    expect(() => uncrunch(file.subarray(0, 90))).toThrow("cut off");
  });
});

describe("the archive's list of pictures", () => {
  const one = { name: "portrait_test", width: 368, height: 512, format: 28, file: "x.assets.resS", at: 5_000_000_000, length: 47_000 };

  test("finds each by its name, among other things", async () => {
    const found = await readTextures(from(archive([one, { ...one, name: "b", at: 7 }, { ...one, name: "b", at: 8 }, { ...one, name: "icon", inside: true }])));
    expect([...found.keys()]).toEqual(["portrait_test", "b"]);
    expect(found.get("portrait_test")).toEqual(one);
    expect(found.get("b")?.at).toBe(7);
  });

  test("another kind of archive is refused, one without pictures is empty", async () => {
    await expect(readTextures(from(archive([one], 21)))).rejects.toThrow("version 21");
    expect((await readTextures(from(archive([])))).size).toBe(0);
  });
});

describe("a part of a file", () => {
  const file = Uint8Array.from({ length: 100 }, (_, i) => i);
  /** A web view that answers a request for a part in its own way. */
  const reader = (cut: (from: number, to: number) => Uint8Array, status = 200) =>
    partReader(async (_, init) => {
      const [, from, to] = /bytes=(\d+)-(\d+)/.exec(new Headers(init.headers).get("Range") ?? "") ?? [];
      return new Response(from ? new Uint8Array(cut(Number(from), Number(to) + 1)) : file, { status });
    });

  test.each([
    ["just the part", (from: number, to: number) => file.subarray(from, to)],
    ["everything from its start on, as on the Thor", (from: number) => file.subarray(from)],
    ["the whole file", () => file],
  ])("is right when the answer is %s", async (_, cut) => {
    const readPart = reader(cut);
    for (const [at, length] of [
      [48, 20],
      [0, 20],
      [20, 60],
      [90, 10],
    ] as const)
      expect([...(await readPart("f", at, length))]).toEqual([...file.subarray(at, at + length)]);
  });

  test("too little, or nothing, is an error, and the next try starts afresh", async () => {
    await expect(reader((from) => file.subarray(from))("f", 90, 20)).rejects.toThrow("shorter");
    await expect(reader(() => file, 404)("f", 0, 5)).rejects.toThrow("404");
    let broken = true;
    const readPart = partReader(async (_, init) => new Response(init.headers ? file.slice(broken ? 40 : 16) : file));
    await expect(readPart("f", 16, 4)).rejects.toThrow("cannot tell");
    broken = false;
    expect([...(await readPart("f", 16, 4))]).toEqual([16, 17, 18, 19]);
  });
});

test("every skill has a portrait", () => {
  expect(Object.keys(portraits).sort()).toEqual(skills.map((s) => s.key).sort());
});

/* With your own copy of the game's files in game-files/: every picture the page asks for is there and can be unpacked. */
const own = join(import.meta.dirname, "../../game-files/disco_Data");
describe.skipIf(!existsSync(join(own, "sharedassets1.assets")))("your own copy of the game", () => {
  const part = (file: string): Read => {
    const f = openSync(join(own, file), "r");
    return async (at, length) => {
      const bytes = new Uint8Array(length);
      expect(readSync(f, bytes, 0, length, at)).toBe(length);
      return bytes;
    };
  };
  test("has all the portraits", async () => {
    const all = await readTextures(part("sharedassets1.assets"));
    for (const { texture } of Object.values(portraits)) {
      const t = all.get(texture)!;
      expect(uncrunch(await part(t.file)(t.at, t.length))).toMatchObject({ width: 368, height: 512 });
    }
    for (const name of ["Archetype Background Tmp", "new_char", "signature_crown"]) expect(all.has(name)).toBe(true);
    expect((await readTextures(part("resources.assets"))).has("THC2")).toBe(true);
  });
});
