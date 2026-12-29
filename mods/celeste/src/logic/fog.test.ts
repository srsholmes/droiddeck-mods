import { expect, test } from "vitest";
import type { Chapter, Found, Now } from "../protocol.ts";
import { look, parts, revealed, WHOLE } from "./fog.ts";
import { explore, load, remember, save } from "./memory.ts";

const small = { n: "s", x: 0, y: 0, w: 320, h: 184 };
const long = { n: "l", x: 1000, y: -200, w: 1600, h: 180 };
const tall = { n: "t", x: 0, y: 0, w: 500, h: 1000 };
const chapter = { id: 1, side: 0, rooms: [small, long, tall], sections: [{ berries: [{ id: "l:9", room: "l", x: 2500, y: -100 }] }] } as unknown as Chapter;
const found = (more: Partial<Found> = {}) =>
  ({ chapter: 1, side: 0, slot: 0, fileMinutes: 10, berries: [], rooms: ["s", "l"], checkpoints: [], ...more }) as unknown as Found;
const at = (room: string, x?: number, y?: number) => ({ room, x, y }) as unknown as Now;
const area = (boxes: { w: number; h: number }[]) => boxes.reduce((n, b) => n + b.w * b.h, 0);

test("a large room opens a screen at a time, not past its edge, and is one letter when seen in full", () => {
  const start = look(undefined, long, { x: 1010, y: -100 });
  expect(parts(start, long)[0]).toEqual({ x: 1000, y: -200, w: 320, h: 45 });
  expect(area(parts(start, long))).toBe(320 * 180);
  let seen = start;
  for (let x = 1010; x < 2600; x += 150) seen = look(seen, long, { x, y: -100 });
  expect(seen).toBe(WHOLE);
  expect(look(undefined, small, { x: 5, y: 5 })).toBe(WHOLE);
  // The far end of a tall room, and a place that is another room's.
  expect(parts(look(undefined, tall, { x: 480, y: 990 }), tall).at(-1)).toEqual({ x: 160, y: 990, w: 340, h: 10 });
  expect(look(start, long, { x: 100, y: -100 })).toBe(start);
});

test("the map gets only the seen parts; a large room of which nothing is known is left out", () => {
  expect([...revealed(chapter.rooms, new Set(["s", "l"]), {}, undefined).keys()]).toEqual(["s"]);
  const here = revealed(chapter.rooms, new Set(["s", "l"]), {}, at("l", 1010, -100));
  expect(area(here.get("l")!)).toBe(320 * 180);
  expect(here.has("t")).toBe(false);
});

test("seen parts are kept per chapter, with the place of a berry you took; another save in the slot empties them", () => {
  const first = explore(remember(undefined, found()), chapter, found(), at("l", 1010, -100));
  expect(Object.keys(first.parts["1/0"]!)).toEqual(["l"]);
  expect(explore(first, chapter, found(), at("l", 1012, -100))).toBe(first); // nothing new, nothing to store
  const berry = explore(first, chapter, found({ berries: ["l:9"] }), undefined);
  expect(area(parts(berry.parts["1/0"]!["l"], long))).toBe(2 * 320 * 180);
  expect(remember(berry, found({ fileMinutes: 11 })).parts).toEqual(berry.parts);
  expect(remember(berry, found({ fileMinutes: 0 })).parts).toEqual({});
});

test("a shelf from before parts were kept shows its rooms in full", () => {
  const store = new Map([["celeste.rooms.0", JSON.stringify({ minutes: 9, rooms: { "1/0": ["l"] }, checkpoints: { "1/0": [] } })]]);
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  const old = load(0, storage)!;
  expect(parts(old.parts["1/0"]!["l"], long)).toEqual([{ x: 1000, y: -200, w: 1600, h: 180 }]);
  save(0, old, storage);
  expect(load(0, storage)).toEqual(old);
});

test("what is stored stays small, however a room is walked", () => {
  const huge = { n: "h", x: 0, y: 0, w: 4000, h: 4000 };
  let seen: string | undefined;
  for (let i = 0; i < 300; i++) seen = look(seen, huge, { x: (i * 937) % 4000, y: ((i * 613) % 1800) + 1 });
  expect(seen!.length).toBe(Math.ceil((100 * 89) / 6));
});
