// Which boss guide to show, before the fight and during it.
import type { BossGuide, Game, Move, Phase } from "../game.ts";
import type { Boss, BossState, Run } from "../protocol.ts";

export const guideById = (game: Pick<Game, "bosses">, id: string): BossGuide | undefined => game.bosses.find((b) => b.id === id);

/** The boss at the end of this region. Only the game's own word: it knows whom the player has met, and no other is named. */
export function nextBoss(game: Pick<Game, "bosses">, run: Run): BossGuide | undefined {
  return run.nextBoss ? guideById(game, run.nextBoss) : undefined;
}

export interface GuideRow extends Phase {
  /** Whole percent of health at which it starts. */
  from: number;
}
export function guideRows(guide: BossGuide): GuideRow[] {
  return guide.phases.map((p, i) => ({ ...p, from: Math.round((i === 0 ? 1 : guide.marks[i - 1]!) * 100) }));
}

export interface FightView {
  boss: BossState;
  others: BossState[];
  name: string;
  moves: Move[];
  /** What happens at the next mark. */
  next?: { at: number; text?: string };
}
/** The fight changes when health falls to a mark, so exactly on it counts as past it. */
export const phaseIndex = (b: BossState): number => b.marks.filter((m) => b.frac <= m).length;

/** Without `hints`: no moves and nothing about what comes next. */
export function fightView(game: Pick<Game, "bosses">, msg: Boss, hints = true): FightView | undefined {
  const boss = msg.list[0];
  if (!boss) return undefined;
  const guide = guideById(game, boss.id);
  const at = phaseIndex(boss);
  // Tips are written for a known number of stretches. With other marks (a second health bar, a harder version) they would be wrong.
  const fits = hints && guide !== undefined && guide.phases.length === boss.marks.length + 1;
  const mark = boss.marks[at];
  return {
    boss,
    others: msg.list.slice(1),
    name: boss.short ?? guide?.name ?? boss.name ?? "Boss",
    moves: fits ? (guide.phases[at]?.moves ?? []) : [],
    next: !hints || mark === undefined ? undefined : { at: Math.round(mark * 100), text: fits ? guide.phases[at + 1]?.title : undefined },
  };
}
