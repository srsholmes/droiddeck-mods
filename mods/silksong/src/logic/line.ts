import { progress, type Task } from "./tasks.ts";
import type { Crest, Hornet, Tasks } from "../protocol.ts";

/** Something that just happened. */
export type News = { kind: "tool"; tool: Crest["tools"][number] } | { kind: "task"; task: Task };

/** What the one line under the map says. A tap goes where `to` says; without it there is nothing to go to. */
export interface Line {
  kind: "news" | "cocoon" | "pin";
  pic: string;
  /** Our own words before the name: the first to go when the line is too long. */
  before?: string;
  name: string;
  after?: string;
  money?: number;
  to?: { tab: "crest" | "tasks"; id: string } | "cocoon";
}

/** The only new tool, or the first of two. More at once is the game giving things back, not news. */
export function newTool(_: Crest, now: Crest, isNew: (id: string) => boolean): News | undefined {
  const fresh = now.tools.filter((t) => isNew(t.id));
  return fresh.length > 0 && fresh.length <= 2 ? { kind: "tool", tool: fresh[0]! } : undefined;
}

/** A task that counted up or has everything now. Money picked up along the way only counts once it is enough. A new, finished or handed in one is no news: the game has just shown it. */
export function movedTask(was: Tasks, now: Tasks): News | undefined {
  const before = new Map(was.list.map((t) => [t.id, t]));
  const task = now.list.find((t) => {
    const old = before.get(t.id);
    if (!old || t.done || old.done) return false;
    if (t.ready && !old.ready) return true;
    return old.steps.length === t.steps.length && t.steps.some((s, i) => !s.money && s.have > old.steps[i]!.have);
  });
  return task && { kind: "task", task };
}

export const toolIds = (crest: Crest) => crest.tools.map((t) => t.id);
/** A task is new twice: when it is taken on, and when everything it asks for is there. */
export const taskIds = (tasks: Tasks) => tasks.list.filter((t) => !t.done).flatMap((t) => (t.ready ? [t.id, `${t.id}:ready`] : [t.id]));

/** What just happened first, then where the cocoon is, then the task the player pinned. */
export function lineFor(news: News | undefined, cocoon: Hornet["cocoon"], pinned: Task | undefined): Line | undefined {
  if (news?.kind === "tool")
    return {
      kind: "news",
      pic: news.tool.pic,
      before: news.tool.kind === "skill" ? "New skill" : "New tool",
      name: news.tool.name,
      to: { tab: "crest", id: news.tool.id },
    };
  if (news) return { kind: "news", ...about(news.task) };
  if (cocoon)
    return {
      kind: "cocoon",
      pic: "ui:cocoon",
      ...(cocoon.area ? { before: "Your cocoon waits in", name: cocoon.area } : { name: "Your cocoon waits" }),
      money: cocoon.rosaries,
      to: cocoon.x !== undefined && cocoon.y !== undefined ? "cocoon" : undefined,
    };
  return pinned && { kind: "pin", ...about(pinned) };
}

const about = (task: Task) => ({
  pic: task.pic,
  name: task.name,
  after: task.ready ? "Ready" : progress(task)?.replace("/", " of "),
  to: { tab: "tasks" as const, id: task.id },
});
