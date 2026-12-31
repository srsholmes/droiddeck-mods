import { expect, test } from "vitest";
import { Pack, webp } from "./pack.ts";

const text = (s: string) => [...new TextEncoder().encode(s)];
const le = (n: number, bytes: number) => Array.from({ length: bytes }, (_, i) => Math.floor(n / 256 ** i) % 256);
const texture = (picture: string) => {
  const inside = [...text("WEBP"), ...text("RIFF"), ...text(picture)];
  return [...text("GDST"), ...le(0, 20), ...le(inside.length, 4), ...inside];
};
const hash = (n: number) => String(n).padStart(32, "0");

/** An archive like the game's: a list, then the files. */
function archive(files: Record<string, number[]>): Uint8Array<ArrayBuffer> {
  const names = Object.keys(files);
  const padded = (name: string) => [...text(name), ...le(0, 3 - ((name.length + 3) % 4))];
  let at = 88 + names.reduce((sum, name) => sum + 4 + padded(name).length + 32, 0);
  const list = names.flatMap((name) => {
    const entry = [...le(padded(name).length, 4), ...padded(name), ...le(at, 8), ...le(files[name]!.length, 8), ...le(0, 16)];
    at += files[name]!.length;
    return entry;
  });
  return new Uint8Array([...text("GDPC"), ...le(1, 4), ...le(0, 76), ...le(names.length, 4), ...list, ...names.flatMap((name) => files[name]!)]);
}

const FILES = {
  [`res://.import/armor.png-${hash(1)}.stex`]: texture("the armor"),
  "res://main.gdc": text("a script"),
  [`res://.import/icon.png-${hash(2)}.stex`]: texture("first icon"),
  [`res://.import/icon.png-${hash(3)}.stex`]: texture("second icon"),
  "res://b/icon.png.import": text(`[remap]\npath="res://.import/icon.png-${hash(3)}.stex"\n`),
  [`res://.import/broken.png-${hash(4)}.stex`]: text("x".repeat(60)),
};

/** What a request for a part may bring: just the part, everything from its start on (the Thor's answer), or the whole file. */
type Answers = "part" | "from there on" | "whole";

/** Counts what was read of each answer: an answer nobody waits for must not go by. */
function server(bytes: Uint8Array<ArrayBuffer>, answers: Answers) {
  const asked: { range: string; read: number }[] = [];
  const get = async (_: string, init?: RequestInit) => {
    const range = (init?.headers as Record<string, string> | undefined)?.Range;
    const one = { range: range ?? "all", read: 0 };
    asked.push(one);
    const [, from, to] = /(\d+)-(\d+)/.exec(range ?? "") ?? [];
    const body = !from || answers === "whole" ? bytes : bytes.slice(Number(from), answers === "part" ? Number(to) + 1 : undefined);
    return new Response(
      new ReadableStream({
        pull(c) {
          if (one.read >= body.length) return c.close();
          c.enqueue(body.slice(one.read, (one.read += 97)));
        },
      }),
    );
  };
  return { asked, get };
}
const said = (bytes: Uint8Array | undefined) => bytes && new TextDecoder().decode(bytes);

const LARGE = { ...FILES, "res://sound.sample": new Array<number>(50_000).fill(7) };

test.each(["part", "from there on"] as const)("finds pictures by the file they were made from, also when a name occurs twice (answer: %s)", async (answers) => {
  const { get, asked } = server(archive(LARGE), answers);
  const pack = new Pack("x", get);
  const all = await Promise.all(["a/armor.png", "b/icon.png", "a/none.png"].map((p) => pack.picture(p)));
  expect(all.map(said)).toEqual(["RIFFthe armor", "RIFFsecond icon", undefined]);
  // the list, two looks at how parts are answered, then a picture, a note and the picture it leads to
  expect(asked.map((a) => a.range === "all")).toEqual([true, true, false, false, false, false]);
  await expect(pack.picture("a/broken.png")).rejects.toThrow("not a picture");
  expect(said(await pack.picture("a/armor.png"))).toBe("RIFFthe armor"); // one failure does not stop the others
  expect(Math.max(...asked.map((a) => a.read))).toBeLessThan(5000); // the rest of the archive never went by
});

test("where only the whole file comes there are no pictures, and it is not read for each of them", async () => {
  const { get, asked } = server(archive(LARGE), "whole");
  const pack = new Pack("x", get);
  for (const path of ["a/armor.png", "b/icon.png", "a/armor.png"]) await expect(pack.picture(path)).rejects.toThrow("only the whole archive");
  expect(asked).toHaveLength(3); // the list and the two looks
  expect(Math.max(...asked.map((a) => a.read))).toBeLessThan(5000);
});

test("an error for a part says so", async () => {
  const { get } = server(archive(FILES), "part");
  const pack = new Pack("x", async (url, init) => (init.headers ? new Response(null, { status: 416 }) : get(url, init)));
  await expect(pack.picture("a/armor.png")).rejects.toThrow("416");
});

test("after a failure the next picture tries again", async () => {
  let there = false;
  const { get } = server(archive(FILES), "from there on");
  const pack = new Pack("x", async (url, init) => (there ? get(url, init) : new Response(null, { status: 404 })));
  await expect(pack.picture("a/armor.png")).rejects.toThrow("404");
  there = true;
  expect(said(await pack.picture("a/armor.png"))).toBe("RIFFthe armor");
});

test("says why when the archive is missing, another format or cut short", async () => {
  const say = (get: ConstructorParameters<typeof Pack>[1]) => new Pack("x", get).picture("a/armor.png");
  await expect(say(async () => new Response("no", { status: 404 }))).rejects.toThrow("404");
  const other = archive(FILES);
  other[4] = 2;
  await expect(say(server(other, "part").get)).rejects.toThrow("not an archive");
  await expect(say(server(archive(FILES).slice(0, 200), "part").get)).rejects.toThrow("cut short");
});

test("only a whole texture counts as a picture", () => {
  const good = new Uint8Array(texture("0123456789"));
  expect(said(webp(good))).toBe("RIFF0123456789");
  expect(() => webp(good.slice(0, -1))).toThrow("not a picture");
});
