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

const whole = () => new Response(new Blob([dat as Uint8Array<ArrayBuffer>]).stream(), { status: 200 });
test("ranges: cut out by the web view, or kept as the whole file goes by", async () => {
  let asked = 0;
  const cutting = async (_: string, init?: RequestInit) => {
    asked++;
    const [, a, b] = /bytes=(\d+)-(\d+)/.exec((init!.headers as Record<string, string>).Range!)!;
    return new Response(dat.slice(Number(a), Number(b) + 1) as Uint8Array<ArrayBuffer>, { status: 206 });
  };
  const ranges = [{ at: 4, length: 9 }, { at: 0, length: 6 }]; // prettier-ignore
  const wanted = await read(ranges);
  expect(await rangesOf("x", cutting)(ranges)).toEqual(wanted);
  expect(asked).toBe(2);
  expect(await rangesOf("x", async () => whole())(ranges)).toEqual(wanted);
});
test("ranges: a missing file and one that is too short are errors", async () => {
  const get = (r: () => Response) => rangesOf("x", async () => r());
  await expect(get(() => new Response("", { status: 404 }))([{ at: 0, length: 4 }])).rejects.toThrow("404");
  await expect(get(whole)([{ at: dat.length - 2, length: 4 }])).rejects.toThrow("too early");
  await expect(get(() => new Response("ab", { status: 206 }))([{ at: 0, length: 4 }])).rejects.toThrow("wrong length");
});
