import { FIRST_JOB, JOBS } from "../data/jobs.ts";
import type { Member } from "../protocol.ts";

/** Total JP that makes levels 2 to 8. */
const STEPS = [200, 400, 700, 1100, 1600, 2200, 3000];

export const jobLevel = (total: number) => 1 + STEPS.filter((s) => total >= s).length;
/** JP still missing for a level. */
export const jpTo = (total: number, level: number) => Math.max(0, (STEPS[level - 2] ?? 0) - total);
export interface Missing {
  job: number;
  level: number;
  has: number;
}

export const levels = (m: Member) => m.jobs?.map((j) => jobLevel(j.total));

/** What a job still needs before it opens; empty when it is open, undefined when this character can never take it. */
export function missing(member: Member, job: number): Missing[] | undefined {
  const mine = member.jobs;
  const wanted = JOBS[job];
  if (!mine || !wanted || (wanted.only && wanted.only !== member.gender)) return undefined;
  return wanted.needs.flatMap(([need, level]) => {
    const has = jobLevel(mine[need]?.total ?? 0);
    return has >= level ? [] : [{ job: need, level, has }];
  });
}

/** Row of JOBS for the game's job number, or undefined for monsters and characters with a job of their own. */
export const jobRow = (id: number) => (id >= FIRST_JOB && id < FIRST_JOB + JOBS.length ? id - FIRST_JOB : undefined);
