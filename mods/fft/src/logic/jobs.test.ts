import { expect, test } from "vitest";
import { JOBS } from "../data/jobs.ts";
import type { Member } from "../protocol.ts";
import { jobLevel, jobRow, jpTo, missing } from "./jobs.ts";

const member = (totals: Record<number, number>, rest: Partial<Member> = {}): Member => ({
  place: 0,
  who: 1,
  job: 0x4a,
  gender: "male",
  level: 10,
  brave: 70,
  faith: 60,
  jobs: JOBS.map((_, i) => ({ jp: 0, total: totals[i] ?? 0, learned: 0 })),
  ...rest,
});

test("levels and the JP to the next", () => {
  expect([0, 199, 200, 699, 700, 2999, 3000].map(jobLevel)).toEqual([1, 1, 2, 3, 4, 7, 8]);
  expect([jpTo(150, 2), jpTo(150, 3), jpTo(900, 2)]).toEqual([50, 250, 0]);
});
test("the table is the known one", () => {
  const needs = (name: string) => JOBS.find((j) => j.name === name)!.needs.map(([j, l]) => `${JOBS[j]!.name} ${l}`);
  expect(needs("Knight")).toEqual(["Squire 2"]);
  expect(needs("Geomancer")).toEqual(["Squire 2", "Knight 3", "Monk 4"]);
  expect(JOBS[5]!.learn[0]).toEqual([1, 50]);
});
test("a closed job tells every level it still needs, an open one nothing", () => {
  expect(missing(member({ 0: 250 }), 2)).toEqual([]); // Knight
  expect(missing(member({ 0: 250 }), 5)).toEqual([{ job: 1, level: 2, has: 1 }]);
  expect(missing(member({ 0: 250 }), 4)).toEqual([{ job: 2, level: 3, has: 1 }]);
});
test("Bard is for men, Dancer for women, and monsters have no jobs", () => {
  expect(missing(member({}, { gender: "female" }), 17)).toBeUndefined();
  expect(missing(member({}), 18)).toBeUndefined();
  expect(missing(member({}, { jobs: undefined }), 0)).toBeUndefined();
});
test("game job numbers", () => {
  expect([jobRow(0x4a), jobRow(0x5d), jobRow(0x5e), jobRow(1)]).toEqual([0, 19, undefined, undefined]);
});
