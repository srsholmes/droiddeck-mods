import { expect, test } from "vitest";
import { rangesOf } from "../art/ranges.ts";
import { findFiles, type Read } from "./archive.ts";
import { madeUpArchive } from "./archive.fake.ts";

const files = { "Levels/Forest.chapter": "one", "pc/Other.tp": "22", "Levels/Hell.chapter": "three" };
const dat = madeUpArchive(files);
const read: Read = async (ranges) => ranges.map((r) => dat.slice(r.at, r.at + r.length));
const text = (parts: Uint8Array[]) => parts.map((p) => new TextDecoder().decode(p));

test("finds files by name, whatever the case, and leaves out what is not there", async () => {
  const found = await findFiles(read, ["levels/forest.chapter", "Levels\\Hell.chapter", "Levels/None.chapter"]);
  expect([...found.keys()]).toEqual(["levels/forest.chapter", "Levels\\Hell.chapter"]);
  expect(text(await read([...found.values()]))).toEqual(["one", "three"]);
});
test("another kind of file is refused with words", async () => {
  await expect(findFiles(async (r) => r.map((x) => new Uint8Array(x.length).fill(255)), ["a"])).rejects.toThrow("not the list of folders");
});

type Get = NonNullable<Parameters<typeof rangesOf>[2]>;
const whole = () => new Response(new Blob([dat as Uint8Array<ArrayBuffer>]).stream(), { status: 200 });
const cutting =
  (status: number): Get =>
  async (_, init) => {
    const [, a, b] = /bytes=(\d+)-(\d+)/.exec((init!.headers as Record<string, string>).Range!)!;
    return new Response(dat.slice(Number(a), Number(b) + 1) as Uint8Array<ArrayBuffer>, { status });
  };
const ranges = [{ at: 9, length: 9 }, { at: 0, length: 6 }]; // prettier-ignore
test.each([
  ["cut out, as 206", cutting(206)],
  ["cut out, but called 200", cutting(200)],
  ["the whole file every time", async () => whole()],
] as [string, Get][])("ranges: %s", async (_, get) => {
  expect(await rangesOf("x", undefined, get)(ranges)).toEqual(await read(ranges));
});
test("ranges: a missing file and one that is too short are errors", async () => {
  const from = (get: Get) => rangesOf("x", undefined, get);
  await expect(from(async () => new Response("", { status: 404 }))([{ at: 0, length: 4 }])).rejects.toThrow("404");
  await expect(from(async () => whole())([{ at: dat.length - 2, length: 4 }])).rejects.toThrow("too early");
  await expect(from(cutting(206))([{ at: dat.length - 2, length: 4 }])).rejects.toThrow("wrong length");
});
