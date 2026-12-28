import { FIRST_JOB, JOBS } from "../data/jobs.ts";
import type { Member } from "../protocol.ts";

/** Total JP that makes levels 2 to 8. */
const STEPS = [200, 400, 700, 1100, 1600, 2200, 3000];

export const jobLevel = (total: number) => 1 + STEPS.filter((s) => total >= s).length;
/** JP still missing for a level. */
export const jpTo = (total: number, level: number) => Math.max(0, (STEPS[level - 2] ?? 0) - total);
/** How far the way to the next level is done, 0 to 1. */
export function into(total: number): number {
  const level = jobLevel(total);
  const start = STEPS[level - 2] ?? 0;
  const end = STEPS[level - 1];
  return end === undefined ? 0 : (total - start) / (end - start);
}

export interface Missing {
  job: number;
  level: number;
  has: number;
  jp: number;
}
export interface Progress {
  job: number;
  missing: Missing[];
  /** JP over all missing levels. */
  jp: number;
}

export const levels = (m: Member) => m.jobs?.map((j) => jobLevel(j.total));

export function progress(member: Member, job: number): Progress | undefined {
  const mine = member.jobs;
  const wanted = JOBS[job];
  if (!mine || !wanted || (wanted.only && wanted.only !== member.gender)) return undefined;
  const missing = wanted.needs.flatMap(([need, level]) => {
    const total = mine[need]?.total ?? 0;
    const at = jobLevel(total);
    return at >= level ? [] : [{ job: need, level, has: at, jp: jpTo(total, level) }];
  });
  return { job, missing, jp: missing.reduce((sum, x) => sum + x.jp, 0) };
}

/** Closed jobs, the one that needs the least JP first. */
export function opensNext(member: Member): Progress[] {
  return JOBS.map((_, job) => progress(member, job))
    .filter((p): p is Progress => p !== undefined && p.missing.length > 0)
    .sort((a, b) => a.jp - b.jp || a.job - b.job);
}

export interface Lesson {
  ability: number;
  jp: number;
}
/** What the character can pay for now in one job, cheapest first. */
export function affordable(member: Member, job: number): Lesson[] {
  const mine = member.jobs?.[job];
  if (!mine) return [];
  return JOBS[job]!.learn.flatMap(([ability, jp], place) => (ability && jp > 0 && jp < 9999 && jp <= mine.jp && !((mine.learned >> (23 - place)) & 1) ? [{ ability, jp }] : [])).sort(
    (a, b) => a.jp - b.jp,
  );
}

/** Row of JOBS for the game's job number, or undefined for monsters and characters with a job of their own. */
export const jobRow = (id: number) => (id >= FIRST_JOB && id < FIRST_JOB + JOBS.length ? id - FIRST_JOB : undefined);
