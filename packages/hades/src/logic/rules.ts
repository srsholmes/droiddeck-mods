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
const MAX_GODS = 4; // both games' own default; Hades II trials set a lower one and send it

/** Everything about the current run that the advice needs, worked out once per change. */
export class Build {
  readonly held: ReadonlySet<string>;
  /** Slot to held boon. */
  readonly slots: ById<string>;
  private readonly runGods: ReadonlySet<string>;
  private readonly godsFull: boolean;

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
    const counted = run.gods.filter((g) => !OUTSIDE_THE_LIMIT.has(g) && rules.gods[g]);
    this.godsFull = counted.length >= (run.maxGods ?? MAX_GODS);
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
    return this.rules.gods[god]?.met !== false && (this.runGods.has(god) || OUTSIDE_THE_LIMIT.has(god) || !this.godsFull);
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

  /** Every place that is still empty can be filled, and the gods of the boon itself can appear. */
  isPossible(goal: string): boolean {
    const p = this.progress(goal);
    if (!p || this.held.has(goal) || !this.isKnown(goal) || !this.godsOf(goal).every((g) => this.canMeet(g))) return false;
    if (p.met) return this.run.eligible[goal] !== false;
    return p.needs.every((n) => n.have !== undefined || n.options.some((id) => this.isOpen(id)));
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
