import { expect, test } from "vitest";
import { readMeta, unpack } from "./atlas.ts";
import { chapterPictures } from "./gallery.ts";
import { readMap, skyOf } from "./map-file.ts";
import { pickTile, readTiles } from "./tiles.ts";
import { Writer, writeMap } from "./write.ts";

const map = readMap(
  writeMap({
    name: "Map",
    in: [
      {
        name: "levels",
        in: [
          {
            name: "level",
            has: { name: "lvl_a-00", x: -320, y: 40000, width: 320, height: 184 },
            in: [
              { name: "solids", has: { innerText: "11\n01\n" } },
              { name: "bg", has: { innerText: "" } },
              { name: "fgtiles", has: { innerText: "-1,5\n,2" } },
              { name: "fgdecals", in: [{ name: "decal", has: { texture: "City\\Flag00.png", x: 12.5, y: 8, scaleX: -1 } }] },
              {
                name: "entities",
                in: [
                  { name: "spikesUp", has: { x: 8, y: 16, width: 24, type: "outline" } },
                  { name: "strawberry", has: { x: 1, y: 2 } },
                ],
              },
            ],
          },
        ],
      },
      {
        name: "Style",
        in: [
          {
            name: "Backgrounds",
            in: [
              { name: "parallax", has: { texture: "bgs/01/far", alpha: 0.5 } },
              { name: "apply", has: { only: "a-*", exclude: "a-01" }, in: [{ name: "parallax", has: { texture: "bgs/01/near" } }] },
              { name: "parallax", has: { texture: "bgs/01/glow", blendmode: "additive" } },
              { name: "parallax", has: { texture: "bgs/01/later", flag: "story" } },
              { name: "snowBg", has: {} },
            ],
          },
        ],
      },
    ],
  }),
);

test("a map file: rooms, tiles, scenery, decals, things", () => {
  const room = map.rooms.get("a-00")!;
  expect(room).toMatchObject({ x: -320, y: 40000, w: 320, h: 180, solids: ["11", "01", ""], back: [] });
  expect(room.frontScenery).toEqual([
    [-1, 5],
    [-1, 2],
  ]);
  expect(room.frontDecals).toEqual([{ picture: "decals/city/flag00", x: 12.5, y: 8, scaleX: -1, scaleY: 1 }]);
  expect(room.things[0]).toMatchObject({ name: "spikesUp", x: 8, y: 16, w: 24, has: { type: "outline" } });
  expect(() => readMap(new Writer().text("something else").file())).toThrow("not a Celeste map");
  expect(() => readMap(new Writer().text("CELESTE MAP").text("cut").i16(9).u8(200, 1).file())).toThrow();
});

test("the sky of a room: story layers and glows stay out, patterns decide the rest", () => {
  expect(skyOf(map, "a-00").map((l) => l.picture)).toEqual(["bgs/01/far", "bgs/01/near"]);
  expect(skyOf(map, "a-01").map((l) => l.picture)).toEqual(["bgs/01/far"]);
  expect(skyOf(map, "b-00").map((l) => l.picture)).toEqual(["bgs/01/far"]);
  expect(skyOf(map, "a-00")[0]!.alpha).toBe(0.5);
});

const tiles = readTiles(`<Data>
  <!-- <Tileset id="9" path="no" /> -->
  <Tileset id="z" path="Template">
    <set mask="x0x-111-x1x" tiles="0,0;1,0" />
    <set mask="000-010-000" tiles="5,5" />
    <set mask="xxx-x1x-xxx" tiles="7,7" />
    <set mask="padding" tiles="2,2" />
    <set mask="center" tiles="3,3" />
  </Tileset>
  <Tileset id="1" copy="z" path="Dirt" ignores="2"/>
  <Tileset id="2" copy="z" path="snow"/>
</Data>`);
/** What is drawn at x, y of these rows; outside is empty. */
const at = (rows: string[], x: number, y: number, dice = 0) => pickTile(tiles, (dx, dy) => rows[y + dy]?.[x + dx] ?? "0", dice);

test("tiles by the game's rules: copied sets, the strictest mask, edges, padding, centre", () => {
  expect(tiles.has("9")).toBe(false);
  expect(at(["1"], 0, 0)).toEqual({ sheet: "tilesets/dirt", cell: [5, 5] });
  expect(at(["000", "111", "111"], 1, 1)).toEqual({ sheet: "tilesets/dirt", cell: [0, 0] });
  expect(at(["000", "111", "111"], 1, 1, 0.9)?.cell).toEqual([1, 0]);
  expect(at(["0"], 0, 0)).toBeNull();
  const full = Array(5).fill("11111");
  expect(at(full, 2, 2)?.cell).toEqual([3, 3]);
  expect(at(full, 1, 1)?.cell).toEqual([2, 2]);
  expect(at(["12"], 0, 0)?.cell).toEqual([5, 5]); // dirt ignores snow
  expect(at(["12"], 1, 0)?.cell).toEqual([7, 7]); // snow does not ignore dirt
});

test("a sprite sheet: names, places, runs across rows, see-through and plain colours", async () => {
  const meta = readMeta(
    new Writer().i32(1).text("").i32(0).i16(1).text("Gui0").i16(1).text("Areas\\City").i16(1).i16(0).i16(2).i16(2).i16(-3).i16(-4).i16(9).i16(8).file(),
  );
  const city = meta.get("areas/city")!;
  expect(city).toEqual({ sheet: "Gui0", x: 1, y: 0, w: 2, h: 2, left: 3, top: 4, fullW: 9, fullH: 8 });
  // 3 x 2: one empty, then a run of three over the row's end in half-clear red, one blue, one empty. Colours are alpha, b, g, r.
  const sheet = new Writer().i32(3).i32(2).u8(1).u8(1, 0).u8(3, 128, 0, 0, 128).u8(1, 255, 255, 0, 0).u8(1, 0).file();
  const [picture] = await unpack(sheet, [city], () => undefined);
  expect([...picture!.rgba]).toEqual([255, 0, 0, 128, 255, 0, 0, 128, 0, 0, 255, 255, 0, 0, 0, 0]);
  await expect(unpack(sheet.slice(0, 12), [city], () => undefined)).rejects.toThrow("too early");
});

test("the pictures a chapter needs, never its secrets", () => {
  const want = chapterPictures({ map, front: tiles, back: tiles }, "cliffside");
  expect(want).toEqual(expect.arrayContaining(["tilesets/dirt", "danger/spikes/cliffside_*", "danger/spikes/outline_*", "decals/city/flag00", "bgs/01/far"]));
  expect(want.filter((n) => /berry|cassette|heart/.test(n))).toEqual([]);
});
