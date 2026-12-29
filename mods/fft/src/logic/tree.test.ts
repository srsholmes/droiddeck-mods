import { expect, test } from "vitest";
import { JOBS } from "../data/jobs.ts";
import { BRANCHES, jobsFor, place } from "./tree.ts";

test("every job has a place of its own, and a branch only where the game asks for that job", () => {
  for (const gender of ["male", "female"] as const) {
    const jobs = jobsFor({ gender });
    expect(jobs.length).toBe(19);
    expect(new Set(jobs.map((j) => place(j).join())).size).toBe(jobs.length);
  }
  for (const [from, to] of BRANCHES) expect(JOBS[to]!.needs.map(([job]) => job)).toContain(from);
});
