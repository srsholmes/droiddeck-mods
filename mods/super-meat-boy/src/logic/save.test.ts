import { expect, test } from "vitest";
import type { LevelFacts } from "./chapter-file.ts";
import { bandages, padsOf, percent, recordsOf, rowsOf, warpWorlds, type Progress } from "./save.ts";

const none = { light: 0, dark: 0, bandages: 0, warpLevels: 0, warps: 0, flags: 0 };
const save = (levels: Progress["levels"], first: Partial<typeof none> = {}, rest = none): Progress => ({
  deaths: 0,
  open: 0b11,
  chapters: [{ ...none, ...first }, ...Array(6).fill(rest)],
  levels,
});
const facts = new Map<number, LevelFacts>(
  Array.from({ length: 40 }, (_, i) => [i, { name: `Level ${i}`, par: 10, warp: i === 4 ? 1 : i === 25 ? 2 : undefined }]),
);

test("a pad: beaten, best, A+, bandage, warp zone", () => {
  const pads = padsOf(1, 0, recordsOf(save([[0, 2, 9.5], [1, 3, 10], [4, 10, 12]])), facts); // prettier-ignore
  expect(pads).toHaveLength(20);
  expect(pads[0]).toMatchObject({ name: "Level 0", beaten: true, best: 9.5, aPlus: true, bandage: false });
  expect(pads[1]).toMatchObject({ aPlus: false, bandage: true, warp: false });
  expect(pads[4]).toMatchObject({ warp: true, hidden: false });
  expect(pads[5]).toMatchObject({ beaten: false, best: undefined, aPlus: false });
});
test("a dark level opens with the A+ of its light one", () => {
  const records = recordsOf(save([[0, 2, 9.5], [1, 2, 11], [22, 2, 8]])); // prettier-ignore
  expect(padsOf(1, 1, records, facts).slice(0, 4).map((p) => p.open)).toEqual([true, false, true, false]); // prettier-ignore
  expect(padsOf(1, 1, records, undefined).slice(0, 4).map((p) => p.open)).toEqual([undefined, undefined, true, false]); // prettier-ignore
});
test("without the chapter files an A+ is unknown, not missing", () => {
  expect(padsOf(1, 0, recordsOf(save([[0, 2, 9.5]])), undefined)[0]!.aPlus).toBeUndefined();
  expect(rowsOf(save([[0, 2, 9.5]]), undefined)[0]!.aPlus).toBeUndefined();
});
test("a hidden warp zone shows with hints only, and only until it is found", () => {
  const hidden = (levels: Progress["levels"], hints: boolean) => padsOf(1, 0, recordsOf(save(levels)), facts, hints).filter((p) => p.hidden).map((p) => p.level); // prettier-ignore
  expect(hidden([], false)).toEqual([]);
  expect(hidden([], true)).toEqual([4]);
  expect(hidden([[4, 8]], true)).toEqual([]);
});
test("only warp zones the player has been to are listed", () => {
  expect(warpWorlds(1, recordsOf(save([])), facts)).toEqual([]);
  expect(warpWorlds(1, recordsOf(save([[25, 10, 9], [46, 2, 8]])), facts)).toEqual([3, 4]); // prettier-ignore
  expect(warpWorlds(1, recordsOf(save([])), facts, { chapter: 1, world: 5, level: 0 })).toEqual([5]);
  expect(warpWorlds(7, recordsOf(save([])), facts, { chapter: 7, world: 2, level: 0 })).toEqual([]);
});
test("in a warp zone only the mark says beaten, and 5 s is no time", () => {
  const pads = padsOf(1, 2, recordsOf(save([[40, 2, 5], [41, 0, 9], [42, 2, 8]])), facts); // prettier-ignore
  expect(pads.map((p) => [p.beaten, p.best])).toEqual([[true, undefined], [false, 9], [true, 8]]); // prettier-ignore
});
test("chapter rows: open, counts, boss", () => {
  const rows = rowsOf(save([[0, 2, 9], [20, 2, 9]], { light: 17, bandages: 4, warps: 1 }), facts); // prettier-ignore
  expect(rows).toHaveLength(7);
  expect(rows[0]).toMatchObject({ open: true, light: 17, aPlus: 2, bandages: { got: 4, all: 20 }, boss: "open" });
  expect(rows[1]).toMatchObject({ open: true, aPlus: undefined, boss: "shut" });
  expect(rows[2]!.open).toBe(false);
  expect(rows[6]).toMatchObject({ boss: undefined, bandages: undefined });
  expect(rowsOf(save([], { flags: 4 }), facts)[0]!.boss).toBe("beaten");
});
test("the game's own percent, rounded up; 417 things are all of it", () => {
  expect(percent(save([]))).toBe(0);
  expect(percent(save([], { light: 1 }))).toBe(1);
  const full = { light: 20, dark: 20, bandages: 20, warpLevels: 12, warps: 4, flags: 4 };
  const end = { ...none, light: 5, dark: 5, flags: 12 };
  const all: Progress = { deaths: 1, open: 127, levels: [], chapters: [full, full, full, full, full, end, { ...none, light: 20, dark: 20 }] };
  expect(percent(all)).toBe(100);
  expect(bandages(all)).toBe(100);
  all.chapters[5] = { ...end, flags: 4 };
  expect(percent(all)).toBe(100); // rounded up, as the game does
  for (const i of [0, 1, 2, 3, 4, 5]) all.chapters[i] = { ...all.chapters[i]!, flags: all.chapters[i]!.flags | 32 };
  expect(percent(all)).toBe(106);
});
