// The one combo the page steers towards, and what to pick up next for it.
import type { Combo, Game } from "../game.ts";
import { reachable, type Build } from "./rules.ts";

export interface Step {
  id: string;
  status: "have" | "next" | "later";
  /** Other boons that would do instead. */
  instead: string[];
}
export interface Goal {
  id: string;
  /** Who chose it: the player's pin in the game, our guide, or the nearest one. */
  from: "pin" | "guide" | "nearest";
  met: boolean;
  missing: number;
  steps: Step[];
  /** Gods to look for now. */
  gods: string[];
  /** Slots that would help, when every useful boon has one. */
  slots: string[];
  also: string[];
  why?: string;
}

function guideFor(game: Pick<Game, "combos">, build: Build): Combo | undefined {
  const mine = game.combos.filter((c) => c.weaponId === build.run.weapon);
  return mine.find((c) => c.aspectId !== null && c.aspectId === build.run.aspect) ?? mine[0];
}

const unique = <T>(xs: T[]): T[] => [...new Set(xs)];

function describe(build: Build, id: string, from: Goal["from"], combo?: Combo): Goal | undefined {
  const p = build.progress(id);
  if (!p) return undefined;
  const wanted = combo?.goal === id ? combo.get : [];
  let next = true;
  const useful: string[] = [];
  const steps = p.needs
    .map((need): Step => {
      if (need.have !== undefined) return { id: need.have, status: "have", instead: [] };
      const known = need.options.filter((o) => build.isKnown(o));
      const open = known.filter((o) => build.isOpen(o));
      const options = open.length ? open : known;
      // The guide's own pick first, then a god already met in this run.
      const best = options.find((o) => wanted.includes(o)) ?? options.find((o) => build.godsOf(o).some((g) => build.run.gods.includes(g))) ?? options[0] ?? "";
      useful.push(...options);
      const status = next ? "next" : "later";
      next = false;
      return { id: best, status, instead: options.filter((o) => o !== best) };
    })
    .filter((s) => s.id !== "");
  const slotOf = (o: string) => build.rules.traits[o]?.slot;
  return {
    id,
    from,
    met: p.met,
    missing: p.missing,
    steps,
    gods: unique((p.met ? [id] : useful).flatMap((o) => build.godsOf(o))),
    slots: useful.every((o) => slotOf(o)) ? unique(useful.map((o) => slotOf(o)!)) : [],
    also: (combo?.goal === id ? combo.also : []).filter((o) => build.isOpen(o)),
    why: combo?.goal === id ? combo.why : undefined,
  };
}

/**
 * The player's own pin wins, then the guide's combo for this weapon for as long as it can still be made, then the nearest
 * Duo or Legendary boon. `previous` keeps the choice steady when two are equally near.
 */
export function chooseGoal(game: Pick<Game, "combos">, build: Build, previous?: string): Goal | undefined {
  for (const pin of build.run.pins) if (build.isPossible(pin)) return describe(build, pin, "pin");
  const combo = guideFor(game, build);
  if (combo && build.isPossible(combo.goal)) return describe(build, combo.goal, "guide", combo);
  const all = reachable(build);
  const least = all[0]?.progress.missing;
  const nearest = all.filter((r) => r.progress.missing === least);
  const pick = nearest.find((r) => r.id === previous) ?? nearest[0];
  // With nothing collected yet every boon is equally far: that is no reason to name one.
  if (!pick || !(pick.progress.met || pick.progress.needs.some((n) => n.have !== undefined))) return undefined;
  return describe(build, pick.id, "nearest");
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
