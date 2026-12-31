import { AWAY_WORDS, BAD_TASKS, TASK_WORDS, TROUBLE_WORDS } from "../data/words.ts";
import { TROUBLES, type Follower, type Trouble } from "../protocol.ts";

/** Troubles the player can do something about now. The others wait until the follower's own sleep or bed. */
const PRESSING: ReadonlySet<Trouble> = new Set(TROUBLES.slice(0, TROUBLES.indexOf("tired")));

export const isPressing = (t: Trouble): boolean => PRESSING.has(t);

const rank = (f: Follower) => (f.troubles.length ? Math.min(...f.troubles.map((t) => TROUBLES.indexOf(t))) : TROUBLES.length);

/** Followers in trouble first, the worst on top; everyone else by name, and last who is away. */
export const byNeed = (list: readonly Follower[]): Follower[] =>
  [...list].sort(
    (a, b) =>
      Number(pressing(b)) - Number(pressing(a)) || Number(!!a.away) - Number(!!b.away) || rank(a) - rank(b) || a.name.localeCompare(b.name) || a.id - b.id,
  );

/** Troubles within the player's reach. Nobody helps those who are out of the cult; a prisoner may preach as they like. */
export const reachable = (f: Follower): Trouble[] =>
  f.away === undefined ? f.troubles : f.away === "prison" ? f.troubles.filter((t) => t !== "dissenting") : [];

const pressing = (f: Follower): boolean =>
  reachable(f).some(isPressing) || ((f.away === undefined || f.away === "prison") && f.task !== undefined && f.task in BAD_TASKS);

/** Who needs the player now. */
export const inNeed = (list: readonly Follower[]): Follower[] => byNeed(list).filter(pressing);

/** How many have each trouble, the worst first, without those nobody has. */
export function counts(list: readonly Follower[]): { trouble: Trouble; many: number }[] {
  return TROUBLES.map((trouble) => ({ trouble, many: list.filter((f) => reachable(f).includes(trouble)).length })).filter((c) => c.many > 0);
}

/** One line under a name: the worst trouble, or else where they are, or what they do. */
export function lineOf(f: Follower): { text: string; bad: boolean } {
  const bad = pressing(f);
  if (f.away && !bad) return { text: AWAY_WORDS[f.away], bad };
  const [worst] = [...reachable(f)].sort((a, b) => TROUBLES.indexOf(a) - TROUBLES.indexOf(b));
  if (bad && !(worst && isPressing(worst))) return { text: BAD_TASKS[f.task!]!, bad };
  return { text: worst ? TROUBLE_WORDS[worst] : (doing(f) ?? "Well"), bad };
}

/** What they do right now. Undefined when the game does not say. */
export const doing = (f: Follower): string | undefined =>
  f.task === undefined || f.task === "None" ? undefined : (BAD_TASKS[f.task] ?? TASK_WORDS[f.task] ?? "Busy");
