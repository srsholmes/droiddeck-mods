import { afterEach, describe, expect, test, vi } from "vitest";
import { objects, pieces } from "./ranges.ts";
import { font, nameOf, picture, rect, remote, SPRITE, TEXTURE } from "./unity.ts";

/** Small made-up files with the layout of the real ones. */
class Writer {
  bytes: number[] = [];
  raw(...b: number[]) {
    this.bytes.push(...b);
    return this;
  }
  num(n: number, size = 4, little = true) {
    const b = Array.from({ length: size }, (_, i) => Math.floor(n / 256 ** i) & 255);
    return this.raw(...(little ? b : b.reverse()));
  }
  float(...f: number[]) {
    return this.raw(...new Uint8Array(new Float32Array(f).buffer));
  }
  pad(n = 4) {
    while (this.bytes.length % n) this.bytes.push(0);
    return this;
  }
  text(s: string) {
    return this.num(s.length)
      .raw(...new TextEncoder().encode(s))
      .pad();
  }
  get done() {
    return new Uint8Array(this.bytes);
  }
}
const texture = (name: string, w: number, h: number, format: number) =>
  new Writer()
    .text(name)
    .num(0)
    .num(w)
    .num(h)
    .num(w * h)
    .num(0)
    .num(format);
const sprite = new Writer()
  .text("Whip")
  .float(4, 8, 16, 15, 0, 0, 0, 0, 0, 0, 100, 0.5, 0.5)
  .num(1)
  .raw(1)
  .pad()
  .raw(...new Array(24).fill(7))
  .num(1)
  .text("icons")
  .num(0)
  .num(0, 8)
  .num(3)
  .num(143, 8).done;

function file(list: { type: number; body: Uint8Array }[]) {
  const types = [114, SPRITE, TEXTURE];
  const meta = new Writer()
    .raw(...new TextEncoder().encode("6000.3.24f1"), 0)
    .num(19)
    .raw(0)
    .num(types.length);
  for (const t of types) meta.num(t).raw(0, 255, 255, ...new Array(t === 114 ? 32 : 16).fill(1));
  meta.num(list.length);
  let at = 0;
  for (const [i, o] of list.entries()) {
    while ((48 + meta.bytes.length) % 4) meta.raw(0);
    meta
      .num(100 + i, 8)
      .num(at, 8)
      .num(o.body.length)
      .num(types.indexOf(o.type));
    at += o.body.length;
  }
  const start = 48 + meta.bytes.length + 5;
  const head = new Writer()
    .num(0, 8)
    .num(22, 4, false)
    .num(0)
    .raw(0, 0, 0, 0)
    .num(meta.bytes.length, 4, false)
    .num(start + at, 8, false)
    .num(start, 8, false)
    .num(0, 8);
  return new Uint8Array([...head.bytes, ...meta.bytes, 0, 0, 0, 0, 0, ...list.flatMap((o) => [...o.body])]);
}

/** Answers every request with the bytes, a few at a time. */
function serve(bytes: Uint8Array, step: number, ok = true) {
  const state = { sent: 0 };
  vi.stubGlobal("fetch", async () => ({
    ok,
    body: new ReadableStream({
      pull(c) {
        if (state.sent >= bytes.length) return c.close();
        c.enqueue(bytes.slice(state.sent, state.sent + step));
        state.sent += step;
      },
    }),
  }));
  return state;
}
afterEach(() => vi.unstubAllGlobals());

describe("Unity files", () => {
  test("a picture's rectangle and where it is cut from", () => {
    expect(rect(sprite)).toEqual({ name: "Whip", x: 4, y: 8, w: 16, h: 15, file: 3, picture: 143 });
  });

  test("a picture in its own object", () => {
    const pixels = Array.from({ length: 16 }, (_, i) => i);
    const body = texture("icons", 2, 2, 4).raw(...new Array(100).fill(9), ...pixels, ...new Array(16).fill(0)).done;
    expect([...picture(body).rgba]).toEqual(pixels);
    expect(remote(body)).toBeUndefined();
  });

  test("a picture in the .resS file, and kinds nobody can draw", () => {
    const tail = (w: Writer) =>
      w
        .raw(...new Array(40).fill(0))
        .num(7_077_888, 8)
        .num(18)
        .text("globalgamemanagers.assets.resS").done;
    expect(remote(tail(texture("", 2, 3, 3)))).toEqual({ width: 2, height: 3, channels: 3, at: 7_077_888, size: 18 });
    expect(remote(tail(texture("", 2, 3, 12)))).toBeUndefined();
  });

  test("a font", () => {
    const body = new Writer()
      .text("Courier")
      .num(12_000)
      .raw(0, 1, 0, 0, ...new Array(11_996).fill(5))
      .num(0);
    expect(font(body.done)).toHaveLength(12_000);
    expect(() => font(sprite)).toThrow("no font");
  });
});

describe("reading a long file in parts", () => {
  const bytes = file([
    { type: 114, body: new Uint8Array(3000) },
    { type: SPRITE, body: sprite },
    { type: TEXTURE, body: texture("icons", 2, 2, 4).done },
    { type: 114, body: new Uint8Array(9000) },
  ]);

  test.each([1, 7, 64, 100_000])("gets the chosen objects from pieces of %d bytes", async (step) => {
    const state = serve(bytes, step);
    const got = await objects("x", (list) => list.filter((e) => e.type === SPRITE || e.type === TEXTURE).reverse());
    expect(got.map((o) => [o.entry.id, nameOf(o.bytes)])).toEqual([
      [102, "icons"],
      [101, "Whip"],
    ]);
    if (step < 100) expect(state.sent).toBeLessThan(bytes.length - 8000); // stops once it has them
  });

  test("fails on a missing, unknown or shortened file instead of drawing nonsense", async () => {
    serve(bytes, 50, false);
    await expect(objects("x", () => [])).rejects.toThrow("cannot read");
    serve(bytes.slice(0, 60), 50);
    await expect(objects("x", () => [])).rejects.toThrow("cut short");
    serve(bytes.slice(0, 2000), 50);
    await expect(objects("x", (l) => l)).rejects.toThrow("cut short");
    const other = bytes.slice();
    other[11] = 23;
    serve(other, 50);
    await expect(objects("x", () => [])).rejects.toThrow("format 23");
  });

  test("pieces that touch and overlap", async () => {
    serve(
      new Uint8Array(100).map((_, i) => i),
      9,
    );
    const got = await pieces("x", [
      { at: 20, size: 5 },
      { at: 0, size: 3 },
      { at: 22, size: 10 },
    ]);
    expect(got.map((g) => [g[0], g.at(-1)])).toEqual([
      [20, 24],
      [0, 2],
      [22, 31],
    ]);
  });
});
