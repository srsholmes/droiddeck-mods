import { expect, test } from "vitest";
import { openFlash, openSource, toTrueType } from "./index.ts";

/** Writes the parts of a made-up Flash file. */
class Bin {
  bits: number[] = [];
  u(width: number, v: number) {
    for (let i = width - 1; i >= 0; i--) this.bits.push(Math.floor((v < 0 ? v + 2 ** width : v) / 2 ** i) % 2);
    return this;
  }
  align() {
    while (this.bits.length % 8) this.bits.push(0);
    return this;
  }
  le(size: number, ...vs: number[]) {
    this.align();
    for (const v of vs) for (let i = 0; i < size; i++) this.u(8, Math.floor(v / 256 ** i) % 256);
    return this;
  }
  text(s: string) {
    return this.le(1, ...[...s].map((c) => c.charCodeAt(0)));
  }
  box(left: number, right: number, top: number, bottom: number) {
    return this.align().u(5, 18).u(18, left).u(18, right).u(18, top).u(18, bottom).align();
  }
  matrix(scale: number, x: number, y: number) {
    this.align()
      .u(1, 1)
      .u(5, 24)
      .u(24, scale * 65536)
      .u(24, scale * 65536);
    return this.u(1, 0).u(5, 20).u(20, x).u(20, y).align();
  }
  /** A square, `size` twentieths wide, from the point 0,0 on. */
  square(size: number) {
    this.u(1, 0)
      .u(5, 1 | 4)
      .u(5, 16)
      .u(16, 0)
      .u(16, 0)
      .u(1, 1);
    for (const [down, by] of [
      [0, size],
      [1, size],
      [0, -size],
      [1, -size],
    ] as const)
      this.u(1, 1).u(1, 1).u(4, 14).u(1, 0).u(1, down).u(16, by);
    return this.u(6, 0).align();
  }
  bytes() {
    this.align();
    return Uint8Array.from({ length: this.bits.length / 8 }, (_, i) => this.bits.slice(i * 8, i * 8 + 8).reduce((a, b) => a * 2 + b, 0));
  }
}
const tag = (code: number, body: Bin) => {
  const b = body.bytes();
  return [
    ...new Bin()
      .le(2, code * 64 + 63)
      .le(4, b.length)
      .bytes(),
    ...b,
  ];
};
const coloured = (id: number, size: number) => new Bin().le(2, id).box(0, size, 0, size).le(1, 1, 0, 200, 100, 50, 0).u(4, 1).u(4, 0).square(size);
const pictured = (id: number, size: number, scale: number, x: number, y: number) =>
  new Bin().le(2, id).box(0, size, 0, size).le(1, 1, 0x41).le(2, 7).matrix(scale, x, y).le(1, 0).u(4, 1).u(4, 0).square(size);
const names = (...list: [number, string][]) => list.reduce((b, [id, name]) => b.le(2, id).text(name).le(1, 0), new Bin().le(2, list.length));
const file = (...tags: number[][]) => {
  const body = tags.flat();
  const head = new Bin()
    .text("FWS")
    .le(1, 6)
    .le(4, 21 + body.length + 2)
    .box(0, 100, 0, 100)
    .le(1, 0, 12, 1, 0)
    .bytes();
  const whole = Uint8Array.from([...head, ...body, 0, 0]);
  new DataView(whole.buffer).setUint32(4, whole.length, true);
  return whole;
};
/** As DroidDeck might hand the file over: the part asked for, everything from its start on (the Thor), or always the whole. */
type Answer = "part" | "rest" | "whole";
const ANSWERS: Answer[] = ["part", "rest", "whole"];
const served = (bytes: Uint8Array, answer: Answer) => async (_: string, init?: RequestInit) => {
  const m = /(\d+)-(\d+)/.exec(new Headers(init?.headers).get("range") ?? "");
  const part = m && answer !== "whole" ? bytes.slice(+m[1]!, answer === "part" ? +m[2]! + 1 : undefined) : bytes;
  return new Response(
    new ReadableStream({
      start(c) {
        for (let i = 0; i < part.length; i += 100) c.enqueue(part.slice(i, i + 100));
        c.close();
      },
    }),
  );
};
const open = async (bytes: Uint8Array, answer: Answer = "part") => openFlash(await openSource("a.swf", served(bytes, answer)));

const sheet = tag(
  512,
  new Bin()
    .le(2, 7, 2048, 2048)
    .le(4, 0)
    .le(1, ...new Array(300).fill(9)),
);
const clip = tag(39, new Bin().le(2, 5, 1).le(1, ...tag(26, new Bin().le(1, 6).le(2, 1, 1).matrix(1, 200, 400)), 0x40, 0));

test.each(ANSWERS)("names, drawings and pictures of a file (what comes is the %s)", async (answer) => {
  const f = await open(
    file(tag(22, coloured(1, 200)), sheet, tag(22, pictured(2, 1000, 10, -5000, -300)), clip, tag(56, names([1, "Room"], [2, "Tin"], [5, "Placed"]))),
    answer,
  );
  expect([...f.names.keys()]).toEqual(["Room", "Tin", "Placed"]);
  expect(f.drawing("Room")).toEqual([{ colour: "rgb(200 100 50)", d: "M0 0L10 0L10 10L0 10L0 0Z" }]);
  expect(f.drawing("Placed")[0]!.d).toBe("M10 20L20 20L20 30L10 30L10 20Z");
  expect(f.picture("Tin")).toMatchObject({
    x: 500,
    y: 30,
    width: 100,
    height: 100,
    sheet: { id: 7, format: "bc1", width: 2048, length: 300 },
  });
  expect(f.picture("Room")).toBeUndefined();
  expect(f.picture("Nothing")).toBeUndefined();
  expect(f.drawing("Nothing")).toEqual([]);
});

test("an icon of the first release is found on the sheet that is twice as large now", async () => {
  // 64 wide at 1500, on a sheet that was 1024 and repeats: 3000 of 2048 is 952
  const f = await open(file(sheet, tag(22, pictured(2, 1280, 20, -30000, -12800)), tag(56, names([2, "Old"]))));
  expect(f.picture("Old")).toMatchObject({
    x: 952,
    y: 1280,
    width: 128,
    height: 128,
  });
});

test("an icon counted on a repeat of its sheet is found on the sheet", async () => {
  // 128 wide at 4224 on a sheet of 2048: the third time round, 128
  const f = await open(file(sheet, tag(22, pictured(2, 1280, 10, -42240, -5120)), tag(56, names([2, "Far"]))));
  expect(f.picture("Far")).toMatchObject({ x: 128, y: 512, width: 128, height: 128 });
});

test("where files come from the asked byte on, a far part is asked for, not waited for", async () => {
  const bytes = Uint8Array.from({ length: 3 << 20 }, (_, i) => i % 251);
  const asked: string[] = [];
  const s = await openSource("a", (url, init) => {
    asked.push(new Headers(init?.headers).get("range") ?? "all");
    return served(bytes, "rest")(url, init);
  });
  expect([...(await s.read(2 << 20, 5))]).toEqual([...bytes.slice(2 << 20, (2 << 20) + 5)]);
  expect([...(await s.read(50, 5))]).toEqual([...bytes.slice(50, 55)]);
  expect([...(await s.read(60, 5))]).toEqual([...bytes.slice(60, 65)]);
  expect(asked.slice(2)).toEqual([`bytes=${2 << 20}-${(2 << 20) + 4}`, "bytes=50-54"]);
});

test("the bytes of a sheet are where it says", async () => {
  const bytes = file(sheet);
  const { sheets } = await open(bytes);
  const s = sheets.get(7)!;
  expect(new Set(bytes.slice(s.at, s.at + s.length))).toEqual(new Set([9]));
});

test("a broken file says so and does not hang", async () => {
  const whole = file(tag(22, coloured(1, 200)), tag(56, names([1, "Room"])));
  await expect(open(Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9]))).rejects.toThrow("not a plain Flash file");
  await expect(open(whole.slice(0, 40))).rejects.toThrow("cut off");
  const f = await open(file(tag(22, new Bin().le(2, 1).box(0, 9, 0, 9)), tag(56, names([1, "Half"]))));
  expect(() => f.drawing("Half")).toThrow("cut off");
});

test("a clip that holds itself ends", async () => {
  const self = tag(39, new Bin().le(2, 5, 1).le(1, ...tag(26, new Bin().le(1, 2).le(2, 1, 5)), 0x40, 0));
  expect((await open(file(self, tag(56, names([5, "Self"]))))).drawing("Self")).toEqual([]);
});

test("a source gives any part, also backwards and past the end", async () => {
  const bytes = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);
  for (const answer of ANSWERS) {
    const s = await openSource("a", served(bytes, answer));
    expect([...(await s.read(700, 5))]).toEqual([...bytes.slice(700, 705)]);
    expect([...(await s.read(150, 220))]).toEqual([...bytes.slice(150, 370)]);
    expect([...(await s.read(998, 10))]).toEqual([...bytes.slice(998)]);
    s.close();
  }
  await expect(openSource("a", async () => new Response(null, { status: 404 }))).rejects.toThrow("404");
});

test("after a stream that broke, the file is asked for anew", async () => {
  let times = 0;
  const bytes = Uint8Array.from({ length: 100 }, (_, i) => i);
  const s = await openSource("a", async () => {
    const breaks = ++times === 3; // the first two find out how files come
    return new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(bytes.slice(0, 50));
          if (breaks) return c.error(new Error("gone"));
          c.enqueue(bytes.slice(50));
          c.close();
        },
      }),
    );
  });
  await expect(s.read(40, 20)).rejects.toThrow("gone");
  expect([...(await s.read(40, 20))]).toEqual([...bytes.slice(40, 60)]);
});

test("a file without its last part says so", async () => {
  const whole = file(tag(56, names([1, "Room"])), tag(22, coloured(1, 200)));
  await expect(open(whole.slice(0, whole.length - 2))).rejects.toThrow("cut off");
});

test("a font becomes a TrueType file with its characters", async () => {
  const glyph = new Bin().u(4, 1).u(4, 0).square(512).bytes();
  const body = new Bin()
    .le(2, 3)
    .le(1, 0x80 | 4, 1, 4)
    .text("Deco")
    .le(2, 1)
    .le(2, 4, 4 + glyph.length)
    .le(1, ...glyph)
    .le(2, 65)
    .le(2, 800, 200, 0)
    .le(2, 600);
  const f = await open(file(tag(48, body)));
  const ttf = toTrueType(f.fonts.get("Deco")!);
  const v = new DataView(ttf.buffer);
  const table = (name: string) => {
    for (let i = 0; i < v.getUint16(4); i++) if (String.fromCharCode(...ttf.slice(12 + i * 16, 16 + i * 16)) === name) return v.getUint32(12 + i * 16 + 8);
    throw new Error(name);
  };
  expect(v.getUint16(table("maxp") + 4)).toBe(2);
  expect(v.getUint16(table("hmtx") + 4)).toBe(600);
  const cmap = table("cmap") + 12;
  expect([v.getUint16(cmap + 6), v.getUint16(cmap + 14)]).toEqual([4, 65]);
  expect(v.getInt16(table("glyf"))).toBe(1);
});
