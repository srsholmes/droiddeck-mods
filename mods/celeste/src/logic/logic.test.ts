import { expect, test } from "vitest";
import { ANYWHERE, TIPS, WIND } from "../data/tips.ts";
import type { Chapter, Found, Journal } from "../protocol.ts";
import { count, sections } from "./berries.ts";
import { complete, left, rows } from "./journal.ts";
import { load, remember, roomOf, save } from "./memory.ts";
import { DEATHS_BEFORE_TIP, tipFor } from "./tip.ts";
import { around, centre, fit } from "./view.ts";

const berry = (id: string) => ({ id, room: roomOf(id), x: 0, y: 0 });
const chapter = {
  sections: [
    { berries: [berry("1:1"), berry("2:1")] },
    { name: "Crossing", room: "6", berries: [berry("7:3")] },
    { room: "9b", berries: [berry("9:1")] },
    { name: "Empty", room: "z", berries: [] },
  ],
} as unknown as Chapter;
const found = (more: Partial<Found> = {}): Found => ({
  slot: 0,
  fileMinutes: 10,
  berries: [],
  cassette: false,
  heart: false,
  rooms: ["1"],
  checkpoints: [],
  ...more,
});

test("berries by section; names of sections ahead stay hidden", () => {
  const names = (list: ReturnType<typeof sections>) => list.map((s) => (s.known ? s.name : "?"));
  expect(names(sections(chapter, found(), new Set(["1"]), false))).toEqual(["Start", "?", "?"]);
  expect(names(sections(chapter, found(), new Set(["1", "6"]), false))).toEqual(["Start", "Crossing", "?"]);
  expect(names(sections(chapter, found({ berries: ["7:3"] }), new Set(), false))).toEqual(["Start", "Crossing", "?"]);
  expect(names(sections(chapter, undefined, new Set(), true))).toEqual(["Start", "Crossing", "Part 3"]);
  // The golden berry is in the save's list, but not one of the counted ones.
  expect(count(chapter, found({ berries: ["1:1", "golden:9"] }))).toEqual({ found: 1, total: 4 });
});

test("seen rooms: kept over visits, forgotten when another save takes the slot", () => {
  let shelf = remember(undefined, "1/0", found({ rooms: ["1", "2"], berries: ["9b:12"], checkpoints: ["6"] }));
  expect(shelf.rooms["1/0"]).toEqual(["1", "2", "6", "9b"]);
  shelf = remember(shelf, "1/0", found({ rooms: ["3"], fileMinutes: 12 }));
  expect(shelf.rooms["1/0"]).toEqual(["1", "2", "3", "6", "9b"]);
  shelf = remember(shelf, "1/1", found({ fileMinutes: 12 }));
  expect(Object.keys(shelf.rooms)).toEqual(["1/0", "1/1"]);
  expect(remember(shelf, "1/0", found({ fileMinutes: 3 })).rooms).toEqual({ "1/0": ["1"] });

  const store = new Map<string, string>();
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  save(2, shelf, storage);
  expect(load(2, storage)).toEqual(shelf);
  expect(load(1, storage)).toBeUndefined();
  store.set("celeste.rooms.1", "{broken");
  expect(load(1, storage)).toBeUndefined();
  expect(() =>
    save(0, shelf, {
      setItem: () => {
        throw new Error("full");
      },
    }),
  ).not.toThrow();
});

test("a tip only after many deaths, and only for the room you are in", () => {
  const room = { n: "5", things: ["spinner", "booster"] };
  expect(tipFor(room, "5", DEATHS_BEFORE_TIP - 1)).toBeUndefined();
  expect(tipFor(room, "5", DEATHS_BEFORE_TIP)?.title).toBe("Bubbles");
  expect(tipFor(room, "6", 50)).toBe(ANYWHERE);
  expect(tipFor(undefined, "5", 50)).toBe(ANYWHERE);
  expect(tipFor({ n: "5", things: [], wind: true }, "5", 50)).toBe(WIND);
  for (const t of [...TIPS, ANYWHERE, WIND]) expect(t.text.length, t.title).toBeLessThan(150);
});

test("where the map looks", () => {
  const window = { w: 400, h: 200 };
  expect(centre({ x: 0, y: 0, w: 320, h: 180 }, window, { x: 5, y: 5 }, undefined)).toEqual({ x: 160, y: 90 });
  const long = { x: 1000, y: 0, w: 2000, h: 180 };
  expect(centre(long, window, { x: 1010, y: 90 }, undefined).x).toBe(1200); // not past the room's edge
  expect(centre(long, window, { x: 2000, y: 90 }, undefined).x).toBe(2000);
  expect(centre(long, window, { x: 2100, y: 90 }, { x: 2000, y: 90 }).x).toBe(2000); // a few steps do not move it
  expect(centre(long, window, { x: 2130, y: 90 }, { x: 2000, y: 90 }).x).toBe(2130);
  expect(centre(long, window, undefined, { x: 2000, y: 90 }).x).toBe(2000); // between two tries it stays
  expect(
    around([
      { x: -8, y: 0, w: 8, h: 8 },
      { x: 10, y: 4, w: 10, h: 10 },
    ]),
  ).toEqual({ x: -8, y: 0, w: 28, h: 14 });
  expect(around([])).toBeUndefined();
  expect(fit({ x: 0, y: 0, w: 1000, h: 10 }, window, 2)).toBe(0.4);
  expect(fit({ x: 0, y: 0, w: 10, h: 10 }, window, 2)).toBe(2);
});

test("the journal: no interludes, one lock for all that is ahead, only sides the save has opened", () => {
  const row = (id: number, more = {}) => ({
    id,
    name: `c${id}`,
    interlude: false,
    berries: 3,
    total: 3,
    cassette: true,
    done: [true],
    hearts: [true, false, false],
    goldens: [false],
    ...more,
  });
  const list = [row(0, { interlude: true }), row(1), row(2, { berries: 1, cassette: false }), row(3, { name: undefined }), row(4, { name: undefined })];
  expect(rows({ chapters: list } as unknown as Journal).map((r) => r.id)).toEqual([1, 2, 3]);
  expect(complete(list[1]!, 1)).toBe(true);
  expect(complete(list[1]!, 2)).toBe(false);
  expect(left(list[2]!, 3)).toEqual({ berries: 2, cassette: 1, hearts: 2 });
  expect(left(row(10, { hearts: [true], cassette: false }), 3)).toEqual({ berries: 0, cassette: 0, hearts: 0 });
});
