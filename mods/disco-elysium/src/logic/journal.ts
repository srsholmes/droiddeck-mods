import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";

export type Task = TopicData<typeof protocol, "tasks">["list"][number];

const when = (t: Task) => (t.day === undefined ? undefined : t.day * 1440 + (t.minutes ?? 0));

/** Open tasks and finished ones, the newest first; those without a time stay in the game's order, at the end. */
export function sortTasks(list: readonly Task[]): { open: Task[]; finished: Task[] } {
  const sorted = [...list].sort((a, b) => (when(b) ?? -1) - (when(a) ?? -1));
  return { open: sorted.filter((t) => t.state === "open"), finished: sorted.filter((t) => t.state !== "open") };
}
