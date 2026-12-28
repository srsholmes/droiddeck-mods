import { expect, test } from "vitest";
import { JOBS } from "../data/jobs.ts";
import type { Member } from "../protocol.ts";
import { affordable, into, jobLevel, jobRow, jpTo, opensNext, progress } from "./jobs.ts";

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
  expect([into(100), into(300), into(3000)]).toEqual([0.5, 0.5, 0]);
  expect([jpTo(150, 2), jpTo(150, 3), jpTo(900, 2)]).toEqual([50, 250, 0]);
});
test("the table is the known one", () => {
  const needs = (name: string) => JOBS.find((j) => j.name === name)!.needs.map(([j, l]) => `${JOBS[j]!.name} ${l}`);
  expect(needs("Knight")).toEqual(["Squire 2"]);
  expect(needs("Geomancer")).toEqual(["Squire 2", "Knight 3", "Monk 4"]);
  expect(JOBS[5]!.learn[0]).toEqual([1, 50]);
});
test("what opens next is the job that needs the least JP, with every missing level", () => {
  const next = opensNext(member({ 0: 250 }));
  expect(next[0]).toEqual({ job: 5, missing: [{ job: 1, level: 2, has: 1, jp: 200 }], jp: 200 });
  expect(next.some((p) => p.job === 2)).toBe(false); // Knight is open
  expect(progress(member({ 0: 250 }), 4)).toEqual({ job: 4, missing: [{ job: 2, level: 3, has: 1, jp: 400 }], jp: 400 });
});
test("Bard is for men, Dancer for women, and monsters have no jobs", () => {
  expect(progress(member({}, { gender: "female" }), 17)).toBeUndefined();
  expect(progress(member({}), 18)).toBeUndefined();
  expect(opensNext(member({}, { jobs: undefined }))).toEqual([]);
});
test("what can be paid for, without what is learned already", () => {
  const m = member({});
  m.jobs![5] = { jp: 200, total: 900, learned: 0x800000 }; // Cure learned
  expect(affordable(m, 5)).toEqual([
    { ability: 9, jp: 70 },
    { ability: 11, jp: 70 },
    { ability: 2, jp: 180 },
    { ability: 5, jp: 200 },
  ]);
});
test("game job numbers", () => {
  expect([jobRow(0x4a), jobRow(0x5d), jobRow(0x5e), jobRow(1)]).toEqual([0, 19, undefined, undefined]);
});
