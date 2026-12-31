// The page's reading of the game's files, against made-up ones in the same form.
import { expect, test } from "vitest";
import { bundled, gameConfig, gif, sceneFile, sprites, stageConfig, type Layer } from "../../game-src/test/pack.ts";
import { readBundle } from "./bundle.ts";
import { readGif } from "./gif.ts";
import { BLOCK, drawBlock, drawWhole, readAct } from "./ground.ts";
import { readPieces } from "./pieces.ts";

const COLOURS = [
  [255, 0, 255],
  [200, 0, 0],
  [0, 200, 0],
  [0, 0, 200],
] as const;

test("a GIF: noise, long runs, and more than one table of codes", () => {
  let n = 7;
  const noise = Uint8Array.from({ length: 200 * 100 }, () => (n = (n * 1103515245 + 12345) & 0x7fffffff) >> 16);
  for (const pixels of [noise, new Uint8Array(200 * 100).fill(3), noise.map((p, i) => (i % 700 < 500 ? 1 : p & 3))]) {
    const sheet = readGif(gif(200, 100, COLOURS, pixels));
    expect([sheet.width, sheet.height]).toEqual([200, 100]);
    expect(Buffer.compare(sheet.pixels, pixels)).toBe(0);
    expect([...sheet.palette.subarray(3, 6)]).toEqual([200, 0, 0]);
  }
});
test("a GIF that ends in the middle, and something else", () => {
  const whole = gif(16, 16, COLOURS, new Uint8Array(256).fill(1));
  expect(() => readGif(whole.subarray(0, 790))).toThrow();
  expect(() => readGif(Buffer.from("not a picture"))).toThrow();
});

/** Tile 1 has colour 1 with one point of colour 2 in its upper left corner, tile 2 is colour 130, tile 3 is see-through. */
const TILES = new Uint8Array(16 * 16 * 1024);
TILES.fill(1, 256, 512).fill(130, 512, 768);
TILES[256] = 2;
const layer = (name: string, at: Record<number, number>): Layer => {
  const tiles = new Uint16Array(64 * 32).fill(0xffff);
  for (const [i, tile] of Object.entries(at)) tiles[Number(i)] = tile;
  return { name, w: 64, h: 32, tiles };
};
const files = (more: Record<string, Buffer> = {}) => ({
  "game.bin": gameConfig([], ["Thing"], { 0: [...COLOURS.slice(0, 2), [10, 20, 30]] }),
  "stage.bin": stageConfig(["Other"], {
    8: [
      [0, 0, 0],
      [0, 0, 0],
      [40, 50, 60],
    ],
  }),
  "scene.bin": sceneFile(
    [layer("Background", { 0: 2, 9: 2 }), layer("FG Low", { 0: 1, 1: 0x401, 2: 0x801, 3: 2 }), layer("FG High", { 0: 3, 3: 1 })],
    [{ cls: "Thing", slot: 0, x: 1, y: 1 }],
  ),
  "tiles.gif": gif(16, 16 * 1024, COLOURS, TILES),
  ...more,
});
const act = (more?: Record<string, Buffer>) => readAct(readBundle(bundled(5, files(more)), 5)!);
const point = (rgba: Uint8ClampedArray, width: number, x: number, y: number) => [...rgba.subarray(4 * (y * width + x), 4 * (y * width + x) + 4)];

test("the ground: layers over each other, flipped tiles, the colours of the game and of the stage", async () => {
  const g = await act();
  expect([g.width, g.height, g.layers.length]).toEqual([1024, 512, 2]);
  const b = drawBlock(g, 0, 0, 1);
  const at = (x: number, y: number) => point(b, BLOCK, x, y);
  expect(at(0, 0)).toEqual([10, 20, 30, 255]); // the game's colour 2, seen through the empty tile above it
  expect(at(1, 0)).toEqual([200, 0, 0, 255]);
  expect(at(31, 0)).toEqual([10, 20, 30, 255]); // sideways
  expect(at(32, 15)).toEqual([10, 20, 30, 255]); // upside down
  expect(at(50, 5)).toEqual([200, 0, 0, 255]); // the higher layer is on top
  expect(at(9 * 16, 0)).toEqual([0, 0, 0, 0]); // the background is no ground
});
test("Encore Mode has its own colours in the lower half only", async () => {
  const only = (tile: number) => ({ "scene.bin": sceneFile([layer("FG Low", { 0: tile })], []) });
  const colour = async (more: Record<string, Buffer>) => point(drawBlock(await act(more), 0, 0, 1), BLOCK, 5, 5);
  const encore = { "encore.act": Buffer.alloc(768, 99) };
  expect(await colour(only(2))).toEqual([40, 50, 60, 255]);
  expect(await colour({ ...only(2), ...encore })).toEqual([99, 99, 99, 255]);
  expect(await colour({ ...only(1), ...encore })).toEqual([200, 0, 0, 255]);
});
test("half size and the whole act keep the colours and how much is covered", async () => {
  const g = await act();
  const half = drawBlock(g, 0, 0, 2);
  expect(point(half, BLOCK, 4, 4)).toEqual([200, 0, 0, 255]);
  expect(point(half, BLOCK, 0, 0)).toEqual([152, 5, 8, 255]); // one of four points is the other colour
  const whole = drawWhole(g);
  expect([whole.width, whole.height]).toEqual([128, 64]);
  expect(point(whole.rgba, 128, 7, 1)).toEqual([200, 0, 0, 255]);
  expect(point(whole.rgba, 128, 8, 0)).toEqual([0, 0, 0, 0]);
});
test("past the end of the act nothing is drawn", async () => {
  const b = drawBlock(await act(), 9, 9, 2);
  expect(b.every((v) => v === 0)).toBe(true);
});

test("a file with another number is not the one, a damaged one is an error", async () => {
  expect(readBundle(bundled(5, files()), 6)).toBeUndefined();
  expect(readBundle(new Uint8Array(0), 0)).toBeUndefined();
  expect(() => readBundle(bundled(5, files()).subarray(0, -10), 5)).toThrow();
  await expect(act({ "tiles.gif": Buffer.from("nothing") })).rejects.toThrow();
  await expect(act({ "scene.bin": sceneFile([layer("Background", {})], []) })).rejects.toThrow("no ground");
  await expect(act({ "tiles.gif": gif(16, 20, COLOURS, new Uint8Array(320)) })).rejects.toThrow("tiles");
  await expect(act({ "scene.bin": sceneFile([{ name: "FG Low", w: 0, h: 0, tiles: new Uint16Array(0) }], []) })).rejects.toThrow("without ground");
});

test("pieces are cut from the sheets; what can't be read is left out", () => {
  const sheet = gif(
    32,
    32,
    COLOURS,
    Uint8Array.from({ length: 1024 }, (_, i) => (i % 32 < 16 ? 0 : 1)),
  );
  const pieces = readPieces(
    new Map<string, Uint8Array>([
      ["items.gif", sheet],
      ["ring.bin", sprites([[[14, 0, 4, 2]], [[30, 0, 16, 16]]])],
      ["objects.gif", sheet],
      ["post.bin", Buffer.from("broken")],
    ]),
  );
  expect([...pieces.keys()]).toEqual(["ring"]); // the other one lies outside its sheet
  expect(pieces.get("ring")).toMatchObject({ width: 4, height: 2 });
  expect(point(pieces.get("ring")!.rgba, 4, 1, 1)).toEqual([0, 0, 0, 0]);
  expect(point(pieces.get("ring")!.rgba, 4, 2, 1)).toEqual([200, 0, 0, 255]);
});
