// The one combo the page steers towards, and what to pick up next for it.
import type { Game, Guide } from "../game.ts";
import { reachable, type Build, type Progress, type Reachable } from "./rules.ts";
import { firstNeed, isWorthy, pull, TIERS } from "./worth.ts";
import { words } from "./words.ts";

export interface Step {
  id: string;
  status: "have" | "next" | "later";
  /** Other boons that would do instead. */
  instead: string[];
}
export interface Goal {
  id: string;
  /** What decided: the player's pin in the game, our guide for the weapon, or the boons in hand. */
  from: "pin" | "guide" | "nearest";
  met: boolean;
  missing: number;
  steps: Step[];
  /** Gods to look for now. */
  gods: string[];
  /** Slots that would help, when every useful boon has one. */
  slots: string[];
  also: string[];
  /** The boon the run is built on, when it is still missing and comes before this combo. */
  first?: string;
  why?: string;
}

/** The way to play this Aspect. Another Aspect of the same weapon can play very differently, so its guide never stands in. */
export function guideFor(game: Pick<Game, "advice">, build: Build): Guide | undefined {
  const { weapon, aspect } = build.run;
  return game.advice.guides.find((g) => g.weaponId === weapon && (aspect === undefined ? g.base : g.aspectId === aspect));
}

const unique = <T>(xs: T[]): T[] => [...new Set(xs)];

function describe(game: Pick<Game, "advice">, build: Build, id: string, from: Goal["from"], guide?: Guide): Goal | undefined {
  const p = build.progress(id);
  if (!p) return undefined;
  const wanted = guide?.want ?? [];
  const part = new Set(p.needs.flatMap((n) => n.options));
  const slotOf = (o: string) => build.rules.traits[o]?.slot;
  // A combo that is as good as there does not wait for the boon the run is built on, as at the doors.
  const near = pull(game, id, from === "pin") >= (p.met ? 0.8 : p.missing === 1 ? 1 : Infinity);
  const isFirst = near || !guide ? undefined : firstNeed(build, guide);
  const lacks = new Set(p.needs.flatMap((n) => (n.have === undefined ? n.options : [])));
  const first = isFirst && wanted.find((o) => isFirst(o) && build.isOpen(o) && build.progress(o)?.met !== false && !lacks.has(o));
  /** Last what harms this Aspect, or would take the place of the first boon. */
  const spoils = (o: string) => (guide?.avoid.includes(o) ?? false) || (first !== undefined && slotOf(o) === slotOf(first));
  // The guide's own pick first, then a god already met in this run. The picks go together: never two for one slot.
  const picks = build.fill(p, id, (o) => (spoils(o) ? -1 : wanted.includes(o) ? 2 : build.godsOf(o).some((g) => build.run.gods.includes(g)) ? 1 : 0)) ?? [];
  let empty = 0;
  const useful: string[] = [];
  const steps = p.needs
    .map((need): Step => {
      if (need.have !== undefined) return { id: need.have, status: "have", instead: [] };
      const known = need.options.filter((o) => build.isKnown(o));
      const open = known.filter((o) => build.isOpen(o));
      const fine = (open.length ? open : known).filter((o) => !spoils(o));
      const options = fine.length ? fine : open.length ? open : known;
      const best = picks[empty] ?? options[0] ?? "";
      useful.push(...new Set([best, ...options].filter((o) => o !== "")));
      const status = empty === 0 && !first ? "next" : "later";
      empty++;
      return { id: best, status, instead: options.filter((o) => o !== best) };
    })
    // One held boon can fill two places at once: it is shown once.
    .filter((s, i, all) => s.id !== "" && !(s.status === "have" && all.findIndex((o) => o.id === s.id) < i));
  return {
    id,
    from,
    met: p.met,
    missing: p.missing,
    steps,
    gods: unique((p.met ? [id] : useful).flatMap((o) => build.godsOf(o))),
    slots: useful.every((o) => slotOf(o)) ? unique(useful.map((o) => slotOf(o)!)) : [],
    also: wanted.filter((o) => o !== first && !part.has(o) && build.isOpen(o) && build.progress(o)?.met !== false),
    first,
    why: guide?.goals.includes(id) ? guide.why : undefined,
  };
}

const holdsPart = (p: Progress): boolean => p.met || p.needs.some((n) => n.have !== undefined);
/**
 * A boon that asks for only one other is nothing to work towards. Both games have such Legendary boons, and some ask for
 * nearly any boon of their god (Paid Dues of Hermes): once one is held they would always be the nearest.
 */
const isCombo = (p: Progress): boolean => p.needs.length > 1;

/**
 * The player's own pin wins. After that the boons in hand decide: the nearest Duo or Legendary boon with a piece already
 * held, if it is any good. The guide's combo for the weapon leads while nothing is collected, and as long as it is no further away than that
 * nearest one, or one boon further when a piece of it is held. `previous` keeps the choice steady when all else is equal.
 */
export function chooseGoal(game: Pick<Game, "advice">, build: Build, previous?: string): Goal | undefined {
  const guide = guideFor(game, build);
  for (const pin of build.run.pins) if (build.isPossible(pin)) return describe(game, build, pin, "pin", guide);
  const started = reachable(build).filter((r) => isCombo(r.progress) && holdsPart(r.progress) && isWorthy(game, r.id));
  const least = started[0]?.progress.missing ?? Infinity;
  // Of the guide's own goals the nearest, and of equally near ones the first.
  const wanted = (guide?.goals ?? [])
    .filter((id) => build.isPossible(id))
    .map((id) => ({ id, progress: build.progress(id)! }))
    .sort((a, b) => a.progress.missing - b.progress.missing)[0];
  if (wanted && wanted.progress.missing <= least + (holdsPart(wanted.progress) ? 1 : 0)) return describe(game, build, wanted.id, "guide", guide);
  const rank = ({ id, progress }: Reachable): number[] => [
    new Set(progress.needs.flatMap((n) => n.have ?? [])).size,
    TIERS[game.advice.ratings[id]?.tier ?? "B"],
    build.godsOf(id).filter((g) => build.run.gods.includes(g)).length,
    Number(id === previous),
  ];
  const better = (a: Reachable, b: Reachable): Reachable => {
    const [x, y] = [rank(a), rank(b)];
    const i = x.findIndex((n, at) => n !== y[at]);
    return i >= 0 && y[i]! > x[i]! ? b : a;
  };
  const nearest = started.filter((r) => r.progress.missing === least);
  // With nothing collected yet every boon is equally far: that is no reason to name one.
  return nearest.length ? describe(game, build, nearest.reduce(better).id, "nearest", guide) : undefined;
}

/** Why this combo, in plain words: a short heading, and what is there and what is missing. */
export function reason(build: Build, goal: Goal): { title: string; text?: string } {
  const have = goal.steps.filter((s) => s.status === "have").map((s) => build.name(s.id));
  const title =
    goal.from === "pin"
      ? "You pinned this"
      : goal.from === "nearest"
        ? "Closest to your boons"
        : have.length
          ? "Suits this weapon and your boons"
          : "A good start for this weapon";
  if (!have.length) return { title };
  const gods = goal.gods.map((g) => build.godName(g));
  const needs = goal.met ? "that is all it needs" : goal.missing === 1 ? `needs one from ${words(gods, "or")}` : `needs ${goal.missing} more`;
  return { title, text: `You have ${words(have, "and")}, ${needs}` };
}

export interface BuildList {
  met: string[];
  oneAway: string[];
  later: string[];
}
/** The Build screen: every Duo and Legendary boon in reach apart from the goal. */
export function buildList(build: Build, goal?: Goal): BuildList {
  const rest = reachable(build).filter((r) => r.id !== goal?.id);
  const ids = (test: (missing: number) => boolean) => rest.filter((r) => test(r.progress.missing)).map((r) => r.id);
  return { met: ids((n) => n === 0), oneAway: ids((n) => n === 1), later: ids((n) => n > 1) };
}
