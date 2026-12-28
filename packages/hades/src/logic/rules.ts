// Which boons a requirement still needs. The lists are tested the way the game's HasTraitRequirements does it.
import type { ById, Requirement, Rules, Run } from "../protocol.ts";

export interface Need {
  /** Boons that would fill this place. */
  options: string[];
  /** The held boon that fills it. */
  have?: string;
}
export interface Progress {
  met: boolean;
  missing: number;
  needs: Need[];
}

const progressOf = (needs: Need[]): Progress => {
  const missing = needs.filter((n) => n.have === undefined).length;
  return { met: missing === 0, missing, needs };
};

/** When a boon has several kinds of list, any one of them is enough: the nearest one counts. */
export function progress(req: Requirement, held: ReadonlySet<string>): Progress {
  const ways: Progress[] = [];
  const pick = (options: string[]): Need => ({ options, have: options.find((id) => held.has(id)) });
  if (req.OneOf) ways.push(progressOf([pick(req.OneOf)]));
  if (req.TwoOf) {
    const have = req.TwoOf.filter((id) => held.has(id)),
      rest = req.TwoOf.filter((id) => !held.has(id));
    ways.push(progressOf([0, 1].map((i) => ({ options: i < have.length ? req.TwoOf! : rest, have: have[i] }))));
  }
  if (req.OneFromEachSet) ways.push(progressOf(req.OneFromEachSet.map(pick)));
  return ways.reduce((a, b) => (b.missing < a.missing ? b : a), ways[0] ?? { met: false, missing: Infinity, needs: [] });
}

/** These never use up one of the gods a run may have. */
const OUTSIDE_THE_LIMIT = new Set(["Hermes", "Chaos", "Selene"]);
const MAX_GODS = 4; // both games' own default; Chaos Trials of Hades II have a lower one, sent as maxGods

/** Everything about the current run that the advice needs, worked out once per change. */
export class Build {
  readonly held: ReadonlySet<string>;
  /** Slot to held boon. */
  readonly slots: ById<string>;
  private readonly runGods: ReadonlySet<string>;
  /** How many more gods the run may still bring. */
  private readonly godsLeft: number;

  constructor(
    readonly rules: Rules,
    readonly run: Run,
  ) {
    this.held = new Set(run.traits.map((t) => t.id));
    this.slots = Object.create(null);
    for (const t of run.traits) {
      const slot = t.slot ?? rules.traits[t.id]?.slot;
      if (slot) this.slots[slot] = t.id;
    }
    this.runGods = new Set(run.gods);
    this.godsLeft = (run.maxGods ?? MAX_GODS) - run.gods.filter((g) => this.isLimited(g)).length;
  }

  private isLimited(god: string): boolean {
    return !OUTSIDE_THE_LIMIT.has(god) && this.rules.gods[god] !== undefined;
  }

  name(id: string): string {
    return this.rules.traits[id]?.name ?? this.run.traits.find((t) => t.id === id)?.name ?? "Unknown boon";
  }

  godsOf(id: string): string[] {
    const t = this.rules.traits[id];
    return t?.gods ?? (t?.god ? [t.god] : []);
  }

  godName(god: string): string {
    return this.rules.gods[god]?.name ?? god;
  }

  /** False only when the game says the player has not met one of its gods: such boons are never named. */
  isKnown(id: string): boolean {
    return this.godsOf(id).every((g) => this.rules.gods[g]?.met !== false);
  }

  canMeet(god: string): boolean {
    return this.rules.gods[god]?.met !== false && (this.runGods.has(god) || OUTSIDE_THE_LIMIT.has(god) || this.godsLeft > 0);
  }

  /** Could still be picked up without giving up a boon in the same slot. */
  isOpen(id: string): boolean {
    const t = this.rules.traits[id];
    if (!t || this.held.has(id) || !this.godsOf(id).every((g) => this.canMeet(g))) return false;
    return !t.slot || this.slots[t.slot] === undefined;
  }

  progress(goal: string, held: ReadonlySet<string> = this.held): Progress | undefined {
    const req = this.rules.req[goal];
    return req && progress(req, held);
  }

  /** All places that are still empty can be filled in the same run, and the gods of the boon itself can appear. */
  isPossible(goal: string): boolean {
    const p = this.progress(goal);
    if (!p || this.held.has(goal) || !this.isKnown(goal) || !this.godsOf(goal).every((g) => this.canMeet(g))) return false;
    if (p.met) return this.run.eligible[goal] !== false;
    return this.fill(p, goal) !== undefined;
  }

  /** What to pick up for the places of a goal that are still empty, all in one run. Of several ways, the one with the most `liked` boons first. */
  fill(p: Progress, goal: string, liked: (id: string) => number = () => 0): string[] | undefined {
    const places = p.needs.filter((n) => n.have === undefined).map((n) => n.options.filter((id) => this.isOpen(id)).sort((a, b) => liked(b) - liked(a)));
    return this.fillPlaces(places, [], this.godsOf(goal));
  }

  /** One boon for each place, with no boon or slot used twice and no more new gods than the run allows. */
  private fillPlaces(places: string[][], taken: string[], gods: string[]): string[] | undefined {
    if (new Set(gods.filter((g) => this.isLimited(g) && !this.runGods.has(g))).size > this.godsLeft) return undefined;
    const [place, ...rest] = places;
    if (!place) return taken;
    const slot = (id: string) => this.rules.traits[id]?.slot;
    for (const id of place) {
      if (taken.some((t) => t === id || (slot(t) !== undefined && slot(t) === slot(id)))) continue;
      const all = this.fillPlaces(rest, [...taken, id], [...gods, ...this.godsOf(id)]);
      if (all) return all;
    }
    return undefined;
  }
}

export interface Reachable {
  id: string;
  progress: Progress;
}
const isGoal = (rules: Rules, id: string): boolean => {
  const kind = rules.traits[id]?.kind;
  return kind === "duo" || kind === "legendary";
};
/** Duo and Legendary boons the run could still get, nearest first. */
export function reachable(build: Build): Reachable[] {
  return Object.keys(build.rules.req)
    .filter((id) => isGoal(build.rules, id) && build.isPossible(id))
    .map((id) => ({ id, progress: build.progress(id)! }))
    .sort((a, b) => a.progress.missing - b.progress.missing || build.name(a.id).localeCompare(build.name(b.id)));
}
