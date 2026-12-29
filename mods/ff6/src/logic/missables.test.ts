import { expect, test } from "vitest";
import data from "../data/missables.json";
import { mapLine } from "./map-line.ts";
import { closing } from "./missables.ts";

const words = (set: number[]) => {
  const w = new Array<number>(32).fill(0);
  for (const b of set) w[b >> 5]! |= 1 << (b & 31);
  return w.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
};
const S = (segment: number, i: number) => (segment - 1) * 256 + i;
const FACTORY = 43;

test("the factory warns only between its last chance and its end", () => {
  const at = (story: number[], treasure: number[] = []) => closing(FACTORY, { story: words(story), treasure: words(treasure) });
  expect(at([S(4, 176)])).toBeUndefined();
  expect(at([S(4, 176), S(4, 177)], [121])?.chests).toBe(11);
  expect(at([S(4, 176), S(4, 177), S(1, 193)])).toBeUndefined();
  const all = data.places.filter((p) => p.area === FACTORY).flatMap((p) => p.chests);
  expect(at([S(4, 176), S(4, 177)], all)).toBeUndefined();
});

test("only what is really there keeps a warning up", () => {
  const at = (area: number, story: number[], treasure: number[] = []) => closing(area, { story: words(story), treasure: words(treasure) });
  // Area 17 has no chest with bit 103; it kept the warning up for ever.
  expect(at(17, [S(1, 81)])).toBeUndefined();
  // Bit 131 in area 44 is a hidden item, not a chest.
  expect(at(44, [S(4, 177)])).toMatchObject({ chests: 0, hidden: 1 });
  expect(at(44, [S(4, 177)], [131])).toBeUndefined();
});

test("no story bit set at all is a title screen, not a missed game", () => {
  expect(closing(FACTORY, { story: words([]), treasure: words([]) })).toBeUndefined();
});

test("every rule in the data can be read", () => {
  const term = "(monster:\\d+|[ST][1-4]:\\d+)";
  const whole = new RegExp(`^[!(]*${term}([&|)!(]+${term})*\\)*$`);
  for (const e of [...data.places, ...data.events]) for (const r of [e.opens, e.closes, e.soon].filter(Boolean)) expect(r).toMatch(whole);
});

test("what is lost soon comes before what is only left", () => {
  expect(mapLine({ closing: { chests: 2, hidden: 1, events: [] }, here: 1, place: 2 })).toMatchObject({
    gold: "2 chests still shut. 1 hidden item still here.",
  });
  expect(mapLine({ here: 1, place: 3 })).toEqual({ gold: "1 chest left in this room.", quiet: "2 more in other rooms here." });
  expect(mapLine({ here: 0, place: 0, any: true }).quiet).toBe("Every chest here is open.");
  expect(mapLine({ here: 0, any: false }).quiet).toBe("No chests in this place.");
  expect(mapLine({ any: true }).quiet).toContain("has not said");
});
