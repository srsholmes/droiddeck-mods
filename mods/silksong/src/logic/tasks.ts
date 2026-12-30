import type { Tasks } from "../protocol.ts";

export type Task = Tasks["list"][number];

/** The game's own order: the main wish, the others, and what is finished last. */
export function grouped(list: readonly Task[]): { open: Task[]; done: Task[] } {
  const open = list.filter((t) => !t.done);
  return { open: [...open.filter((t) => t.main), ...open.filter((t) => !t.main)], done: list.filter((t) => t.done) };
}

/** "3/5", or "3" when the game keeps the total to itself. Nothing for a wish that counts nothing, or that is finished. */
export function progress(task: Task): string | undefined {
  if (task.done || task.steps.length === 0) return undefined;
  const have = task.steps.reduce((sum, s) => sum + s.have, 0);
  if (task.steps.some((s) => s.need === undefined)) return String(have);
  return `${have}/${task.steps.reduce((sum, s) => sum + s.need!, 0)}`;
}
