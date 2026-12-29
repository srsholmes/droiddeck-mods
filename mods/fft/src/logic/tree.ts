import { JOBS } from "../data/jobs.ts";
import type { Member } from "../protocol.ts";

/** Where each job stands on the tree: column and row. The two starting jobs sit between the rows they open. */
const PLACE: readonly (readonly [col: number, row: number])[] = [
  [0, 0.5],
  [0, 2.5],
  [1, 0],
  [1, 1],
  [2, 0],
  [1, 2],
  [1, 3],
  [2, 3],
  [3, 3],
  [2, 1],
  [3, 2],
  [2, 2],
  [3, 0],
  [3, 1],
  [1, 4],
  [2, 4],
  [0, 4],
  [3, 4],
  [3, 4],
  [0, 5],
];
export const ROWS = 6;
/** The branches that are drawn. The jobs of the last rows need many others, so the page tells those in words. */
export const BRANCHES: readonly (readonly [from: number, to: number])[] = [
  [0, 2],
  [0, 3],
  [2, 4],
  [4, 12],
  [3, 9],
  [9, 13],
  [1, 5],
  [1, 6],
  [5, 11],
  [11, 10],
  [6, 7],
  [7, 8],
];

export const place = (job: number) => PLACE[job]!;
export const jobsFor = (m: Pick<Member, "gender">) => JOBS.map((_, job) => job).filter((job) => !JOBS[job]!.only || JOBS[job]!.only === m.gender);
