import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";
import type { Mark } from "./level.ts";
import type { Spot3 } from "./place.ts";
import { baseOf, wordsOf } from "./tricks.ts";
import { plain } from "./words.ts";

type Topic = TopicData<typeof protocol, "tasks">;
export type Mission = Topic["list"][number];
type Step = Mission["steps"][number];
export interface Task {
  id: string;
  title: string;
  text?: string | undefined;
  /** Missing when it is in no certain level. */
  level?: string | undefined;
  tracked: boolean;
  steps: { text: string; done: boolean; now: boolean }[];
  /** Where to go for the step that is on, when that is in this level. */
  at?: Spot3 | undefined;
  /** The game has no place for that step: `at` is where another step of it is. */
  near?: boolean | undefined;
}
/** A mission that somebody in this level has to give. */
export interface Offer {
  id: string;
  title: string;
  text?: string | undefined;
  at: Spot3;
}

/** What a step is when the game has no words for it. */
function wordless(s: Step): string {
  if (s.giver) return "Talk to somebody";
  if (s.from) return wordsOf(baseOf(s.from));
  return s.node || s.level ? "Go to another place" : "The game gives no words for this";
}
const nowOf = (m: Mission): Step | undefined => m.steps.find((s) => s.now && !s.done) ?? m.steps.find((s) => !s.done);

const find = (marks: readonly Mark[], kind: Mark["kind"], name: string) => marks.find((k) => k.kind === kind && k.name === name)?.at[0];
function placeOfStep(m: Mission, step: Step, here: string | undefined, marks: readonly Mark[]): Spot3 | undefined {
  if ((step.level ?? m.level ?? here) !== here) return undefined;
  const { giver, from } = step;
  // whoever keeps the shop stands in it, and that is a part of the level of its own
  const keeper = giver && /shop/i.test(giver) ? marks.find((k) => k.kind === "shop")?.at[0] : undefined;
  return (giver ? find(marks, "quest", giver) : undefined) ?? (from ? find(marks, "challenge", from) : undefined) ?? keeper;
}
/** Where the step that is on takes place, or else the next one that has a place, or the last one before. */
function placeFor(m: Mission, here: string | undefined, marks: readonly Mark[]): Pick<Task, "at" | "near"> {
  const now = nowOf(m);
  if (!now) return {};
  const at = placeOfStep(m, now, here, marks);
  if (at) return { at };
  if ((now.level ?? m.level) !== here) return {};
  const i = m.steps.indexOf(now);
  for (const s of [...m.steps.slice(i + 1), ...m.steps.slice(0, i).reverse()]) {
    const other = placeOfStep(m, s, here, marks);
    if (other) return { at: other, near: true };
  }
  return {};
}

/** A mission whose words were not found goes by the name it has in the game's own lists. */
const nameless = (id: string) => wordsOf(id.replace(/^[A-Z]{2,5}_/, ""));

/** The missions in the order they are shown: the tracked one, those of this level, then the others level by level. */
export function tasksOf(list: readonly Mission[], here: string | undefined, marks: readonly Mark[] = []): Task[] {
  const levels = list.map((m) => m.level);
  const rank = (t: Task) => (t.tracked ? -1 : t.level === here && here !== undefined ? 0 : 1 + levels.indexOf(t.level));
  return list
    .map((m): Task => {
      const now = nowOf(m);
      return {
        id: m.id,
        title: plain(m.title) ?? nameless(m.id),
        text: plain(m.text),
        level: m.level,
        tracked: m.tracked ?? false,
        steps: m.steps.map((s) => ({ text: plain(s.text) ?? wordless(s), done: s.done, now: s === now })),
        ...placeFor(m, here, marks),
      };
    })
    .map((t, i) => ({ t, i }))
    .sort((a, b) => rank(a.t) - rank(b.t) || a.i - b.i)
    .map(({ t }) => t);
}
/** What can be picked up in this level, where its giver stands. */
export const offersOf = (offers: Topic["offers"], marks: readonly Mark[]): Offer[] =>
  (offers ?? []).flatMap(({ id, giver, title, text }) => {
    const at = find(marks, "quest", giver);
    return at ? [{ id, title: plain(title) ?? nameless(id), text: plain(text), at }] : [];
  });

/** With a heading wherever another level begins. */
export const inGroups = (tasks: readonly Task[]): { level: string | undefined; tasks: Task[] }[] => {
  const groups: { level: string | undefined; tasks: Task[] }[] = [];
  for (const t of tasks) {
    const last = groups.at(-1);
    if (last && last.level === t.level) last.tasks.push(t);
    else groups.push({ level: t.level, tasks: [t] });
  }
  return groups;
};
