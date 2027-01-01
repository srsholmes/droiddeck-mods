import { expect, test } from "vitest";
import { camera } from "./camera.ts";
import { chestFiles, doors, frameAt, readChests, readRoom, region, signs, tile } from "./room.ts";

const props = (o: Record<string, unknown>) => Object.entries(o).map(([name, value]) => ({ name, value }));
const entities = JSON.stringify({
  layers: [
    {
      type: "objectgroup",
      objects: [
        { x: 32, y: 48, gid: 5, properties: props({ object_type: 7, flag_id: 9, link_object_id: 3 }) },
        { x: 32, y: 48, gid: 5, properties: props({ object_type: 7, flag_id: 10, link_object_id: 0 }) },
        { x: 0, y: 16, gid: 5, properties: props({ object_type: 3, map_id: 77 }) },
        { x: 0, y: 0, width: 64, height: 32, properties: props({ object_type: 27 }) },
      ],
    },
  ],
});
const tilemap = JSON.stringify({
  width: 4,
  height: 4,
  properties: props({ backdrop: "#ff102030" }),
  tilesets: [
    { firstgid: 1, image: "a.png", columns: 8 },
    { firstgid: 100, image: "b.png", columns: 8 },
  ],
  layers: [
    { type: "tilelayer", data: new Array(16).fill(1) },
    { type: "tilelayer", visible: false, data: new Array(16).fill(2) },
    { type: "tilelayer", data: [1] },
  ],
});
const room = readRoom(tilemap, entities);

test("reads chests with a real box, and leaves hidden items out", () => {
  expect(readChests(entities)).toEqual([{ x: 2, y: 2, flag: 9 }]);
});

test("chests the story puts in count too, once each", () => {
  const chest = (flag: number, x: number) => ({ x: x * 16, y: 32, gid: 5, properties: props({ object_type: 7, flag_id: flag, link_object_id: 1 }) });
  const story = (...objects: object[]) => JSON.stringify({ layers: [{ type: "objectgroup", objects }] });
  const all = [
    { x: 2, y: 2, flag: 9 },
    { x: 1, y: 1, flag: 11 },
    { x: 3, y: 1, flag: 12 },
  ];
  // Before and after the world breaks: the same two chests with other things in them.
  expect(readRoom(tilemap, entities, [story(chest(11, 1), chest(12, 3)), story(chest(11, 1), chest(12, 3))]).chests).toEqual(all);
});

test("skips hidden and broken layers", () => {
  expect(room.layers).toHaveLength(1);
  expect(room.backdrop).toBe("#102030");
  expect(room.exits).toEqual([{ x: 0, y: 0, map: 77 }]);
});

test("finds the sheet and the flips of a tile", () => {
  expect(tile(room, 0)).toBeUndefined();
  expect(tile(room, 109)).toMatchObject({ sheet: { image: "b.png" }, sx: 16, sy: 16, flipX: false });
  expect(tile(room, 0x80000000 + 1)).toMatchObject({ sx: 0, flipX: true, flipY: false });
});

test("shows only the frame the party is in", () => {
  expect(frameAt(room, 1, 1)).toEqual({ x: 0, y: 0, w: 4, h: 2 });
  expect(frameAt(room, 1, 3)).toEqual({ x: 0, y: 0, w: 4, h: 4 });
});

test("one arrow for a wide door", () => {
  const wide = [1, 2, 3].map((x) => ({ x, y: 0, map: 5 }));
  expect(doors([...wide, { x: 9, y: 0, map: 5 }])).toEqual([
    { x: 2, y: 0, map: 5 },
    { x: 9, y: 0, map: 5 },
  ]);
});

test("huge maps are painted in windows that contain the player", () => {
  const big = { width: 256, height: 256 };
  for (const at of [0, 20, 130, 255]) {
    const r = region(big, at, at);
    expect([r.w, r.h]).toEqual([128, 128]);
    expect(at >= r.x && at < r.x + r.w && r.x >= 0 && r.x + r.w <= 256).toBe(true);
  }
  expect(region({ width: 20, height: 30 }, 5, 5)).toEqual({ x: 0, y: 0, w: 20, h: 30 });
});

test("the camera follows, stops at the edges, and centres small rooms", () => {
  const view = { width: 1000, height: 900, top: 100, bottom: 200 };
  const frame = { x: 0, y: 0, w: 100, h: 100 };
  const mid = camera(view, frame, { x: 50, y: 50 }, false, 4);
  expect(mid.x + 50.5 * 16 * 4).toBe(500);
  expect(camera(view, frame, { x: 0, y: 0 }, false, 4)).toEqual({ scale: 4, x: 0, y: 100 });
  expect(camera(view, { ...frame, w: 5, h: 5 }, { x: 0, y: 0 }, false, 4)).toEqual({ scale: 4, x: 340, y: 240 });
  expect(camera(view, frame, undefined, true, 4).scale).toBeCloseTo(600 / 1600);
});

test("counts only the rooms asked for, not another place in the same file", () => {
  const paths = ["a/Map_1_1/entity_default.json", "a/Map_1_11/entity_default.json", "a/Map_1_1/tilemap.json"];
  expect(chestFiles(paths, ["Map_1_1", "Map_2_1"])).toEqual([paths[0]]);
  const story = ["a/Map_1_1/ev_e_0001.json", "a/Map_1_1/ev_e_0001_1.json"];
  expect(chestFiles([...story, "a/Map_1_1/sc_e_0001.json", "a/Map_1_11/ev_e_0001.json"], ["Map_1_1"])).toEqual(story);
});

test("without hints only opened chests are drawn, and no ways out", () => {
  const map = readRoom(tilemap, entities);
  const all = { x: 0, y: 0, w: 4, h: 4 };
  expect(signs(map, all, () => false, true)).toEqual({ chests: [{ x: 2, y: 2, open: false }], exits: [{ x: 0, y: 0, map: 77 }] });
  expect(signs(map, all, () => false, false)).toEqual({ chests: [], exits: [] });
  expect(signs(map, all, () => undefined, false)).toEqual({ chests: [], exits: [] });
  expect(signs(map, all, () => true, false)).toEqual({ chests: [{ x: 2, y: 2, open: true }], exits: [] });
});
