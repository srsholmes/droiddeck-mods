import { expect, test } from "vitest";
import { GAMES, LEVELS } from "../data/levels.ts";
import { countsOf, isDone, totalsOf, worldsOf, type Found } from "./found.ts";

const all = (game: number): Found[] =>
  Object.entries(LEVELS)
    .filter(([id]) => Math.floor(Number(id) / 100) === game)
    .map(([id, { has }]) => ({
      id: Number(id),
      ...has,
      gems: has.prizes ? 0 : has.gems,
    }));

test("the table adds up to the 100 % of each game", () => {
  const sums = ([1, 2, 3] as const).map((g) => totalsOf(g, all(g)).map((t) => `${t.of} ${t.what}`));
  expect(sums).toEqual([
    ["14000 gems", "80 dragons", "12 eggs"],
    ["10000 gems", "64 orbs", "14 talismans"],
    ["20000 gems", "150 eggs"],
  ]);
});
test("a finished game has found everything, in every world", () => {
  for (const g of [1, 2, 3] as const) {
    expect(totalsOf(g, all(g)).every((t) => t.found === t.of)).toBe(true);
    expect(worldsOf(g, all(g)).every((w) => w.done)).toBe(true);
    expect(GAMES[g].name).toBeTruthy();
  }
});
test("every level belongs to a home world of its own game", () => {
  for (const [id, { world }] of Object.entries(LEVELS)) {
    expect(LEVELS[world]!.kind).toBe("home");
    expect(Math.floor(world / 100)).toBe(Math.floor(Number(id) / 100));
  }
});
test("what is left in a level", () => {
  expect(countsOf(LEVELS[102]!, { id: 102, gems: 173, dragons: 2, eggs: 1 })).toEqual([
    { what: "gems", found: 173, of: 200, left: 27 },
    { what: "dragons", found: 2, of: 4, left: 2 },
    { what: "eggs", found: 1, of: 1, left: 0 },
  ]);
  expect(countsOf(LEVELS[102]!, undefined)[0]).toMatchObject({
    found: 0,
    left: 200,
  });
  expect(countsOf(LEVELS[102]!, { id: 102, gems: 205 })[0]!.left).toBe(0);
  expect(isDone(countsOf(LEVELS[208]!, undefined))).toBe(true); // nothing to find in it
});
test("a flight level counts prizes; each is worth a fifth of its gems", () => {
  expect(countsOf(LEVELS[105]!, { id: 105, gems: 0, prizes: 3 })).toEqual([{ what: "prizes", found: 3, of: 5, left: 2 }]);
  expect(totalsOf(1, [{ id: 105, gems: 0, prizes: 3 }])[0]).toMatchObject({ found: 180, of: 12000 });
  expect(totalsOf(1, [{ id: 105, gems: 0, prizes: 5 }])[0]).toMatchObject({ found: 300 });
  // a save of year 3 that was played: 6155 gems in the levels and three prizes, 6395 of 15000 in the game's guidebook
  expect(totalsOf(3, [{ id: 302, gems: 6155 }, { id: 316, gems: 0, prizes: 3 }])[0]).toEqual({ what: "gems", found: 6395, of: 15000 }); // prettier-ignore
  expect(totalsOf(2, [{ id: 209, gems: 400, prizes: 5, orbs: 1 }])[0]!.found).toBe(400);
});
test("visited is what the save knows, and where the player is", () => {
  const [artisans, peace] = worldsOf(1, [{ id: 101, gems: 5 }], 102);
  expect(artisans!.places.map((p) => p.visited)).toEqual([true, true, false, false, false, false]);
  expect([artisans!.visited, artisans!.done, peace!.visited]).toEqual([true, false, false]);
});
