import { expect, test } from "vitest";
import { ANYWHERE, TIPS, WIND } from "../data/tips.ts";
import type { Chapter, Found, Journal, Now, Status } from "../protocol.ts";
import { count, sections } from "./berries.ts";
import { complete, left, rows } from "./journal.ts";
import { live, pinned } from "./live.ts";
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
  chapter: 1,
  side: 0,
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

test("seen rooms: kept over visits, each under its own chapter", () => {
  let shelf = remember(undefined, found({ rooms: ["1", "2"], berries: ["9b:12"], checkpoints: ["6"] }));
  expect(shelf.rooms["1/0"]).toEqual(["1", "2", "6", "9b"]);
  shelf = remember(shelf, found({ rooms: ["3"], checkpoints: ["6"], fileMinutes: 12 }));
  expect(shelf.rooms["1/0"]).toEqual(["1", "2", "3", "6", "9b"]);
  shelf = remember(shelf, found({ side: 1, fileMinutes: 12 }));
  expect(shelf.rooms).toEqual({ "1/0": ["1", "2", "3", "6", "9b"], "1/1": ["1"] });
});

test("seen rooms: the credits play in the Summit's cutscene rooms, which are no places you explored", () => {
  const before = { minutes: 60, rooms: { "7/0": ["a-00", "credits-summit"] }, checkpoints: { "7/0": [] }, parts: {} }; // stored by 0.1.1
  const shelf = remember(before, found({ chapter: 7, rooms: ["a-01", "credits-dashes"], fileMinutes: 61 }));
  expect(shelf.rooms["7/0"]).toEqual(["a-00", "a-01"]);
});

test("seen rooms survive a killed game, which starts again from an older file; another save in the slot empties them", () => {
  let shelf = remember(undefined, found({ chapter: 4, rooms: ["a-00", "a-01"], checkpoints: ["b-00"], fileMinutes: 60 }));
  shelf = remember(shelf, found({ chapter: 5, rooms: ["a-00", "a-05"], checkpoints: ["b-00"], berries: ["a-05:3"], fileMinutes: 65 }));
  const again = remember(shelf, found({ chapter: 5, rooms: ["a-00"], checkpoints: ["b-00"], fileMinutes: 60 }));
  expect(again.rooms).toEqual({ "4/0": ["a-00", "a-01", "b-00"], "5/0": ["a-00", "a-05", "b-00"] });

  // A save that just began, and one that never reached a checkpoint this slot had here.
  expect(remember(shelf, found({ chapter: 0, rooms: ["0"], fileMinutes: 0 })).rooms).toEqual({ "0/0": ["0"] });
  expect(remember(shelf, found({ chapter: 4, rooms: ["a-00"], fileMinutes: 40 })).rooms).toEqual({ "4/0": ["a-00"] });
  expect(remember(shelf, found({ chapter: 4, rooms: ["a-00"], fileMinutes: 400 })).rooms).toEqual({ "4/0": ["a-00"] });
});

test("seen rooms: storage", () => {
  const shelf = remember(undefined, found());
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
  // Farewell: nothing to collect, so it is complete once it is climbed.
  const farewell = row(10, { berries: 0, total: 0, hearts: [], cassette: false });
  expect(left(farewell, 3)).toEqual({ berries: 0, cassette: 0, hearts: 0 });
  expect(complete(farewell, 3)).toBe(true);
  expect(complete({ ...farewell, done: [false] }, 3)).toBe(false);
});

test("only what belongs to this chapter and still works counts as live", () => {
  const status = (stage: Status["stage"], off?: string): Status => ({
    stage,
    parts: { chapter: "ok", found: "ok", now: "ok", ...(off && { [off]: "off" }) },
    slowestMs: 1,
  });
  const five = { id: 5, side: 0 } as Chapter;
  const at = (n: number, side = 0) => ({ found: found({ chapter: n, side }), now: { chapter: n, side, room: "a-00" } as Now });
  const playing = status("playing");
  // The game sends a new chapter first; the lists of the last one are still there.
  expect(live({ status: playing, chapter: five, ...at(4) })).toMatchObject({ chapter: five, found: undefined, visited: undefined, now: undefined });
  expect(live({ status: playing, chapter: five, ...at(5, 1) }).found).toBeUndefined();
  expect(live({ status: playing, chapter: five, ...at(5) })).toMatchObject({ found: { chapter: 5 }, now: { room: "a-00" }, stopped: false, lost: false });

  expect(live({ status: status("menu"), chapter: five, ...at(5) })).toMatchObject({ chapter: undefined, found: undefined, now: undefined });
  expect(live({ status: status("stopped"), chapter: five, ...at(5) })).toMatchObject({ stopped: true, chapter: undefined, now: undefined });
  expect(live({ status: status("playing", "now"), chapter: five, ...at(5) })).toMatchObject({ lost: true, now: undefined, chapter: five });
  expect(live({ status: status("playing", "found"), chapter: five, ...at(5) })).toMatchObject({ found: undefined, visited: { rooms: ["1"] } });
  expect(live({ status: status("playing", "chapter"), chapter: five, ...at(5) }).chapter).toBeUndefined();
});

test("a berry you asked for is forgotten in another chapter", () => {
  const at = (id: number, side = 0) => ({ id, side }) as Chapter;
  const pin = { chapter: at(1), berry: berry("5:1") };
  expect(pinned(pin, at(1))).toBe(pin.berry);
  expect(pinned(pin, at(2))).toBeUndefined();
  expect(pinned(pin, at(1, 1))).toBeUndefined();
  expect(pinned(pin, undefined)).toBeUndefined();
});
