// What each open door can do for the build. It only uses what the game shows on the door.
import type { Doors, Exit } from "../protocol.ts";
import type { Goal } from "./combos.ts";
import type { Tone } from "./offer.ts";
import { reachable, type Build } from "./rules.ts";

export interface DoorVerdict {
  id: string;
  god?: string;
  /** The big word on the panel. */
  title: string;
  text?: string;
  tone: Tone;
  best: boolean;
}

/** Rewards by the game's own ids. A name sent by the game wins, because it is in the player's language. */
const REWARDS: Record<string, { title: string; text?: string } | undefined> = {
  WeaponUpgrade: { title: "Hammer", text: "Changes your weapon" },
  StackUpgrade: { title: "Pom", text: "Levels up a boon" },
  StackUpgradeTriple: { title: "Pom", text: "Levels up boons" },
  Shop: { title: "Shop" },
  MaxHealthDrop: { title: "Max health" },
  RoomRewardMaxHealthDrop: { title: "Max health" },
  MaxManaDrop: { title: "Max magick" },
  RoomMoneyDrop: { title: "Gold" },
  RoomRewardMoneyDrop: { title: "Obols" },
  SpellDrop: { title: "Selene", text: "A Hex" },
  TalentDrop: { title: "Hex upgrade" },
  MinorTalentDrop: { title: "Hex upgrade" },
  HermesUpgrade: { title: "Hermes", text: "Speed boons" },
  TrialUpgrade: { title: "Chaos", text: "A curse first, then a blessing" },
};
const KINDS: Record<string, string | undefined> = {
  boss: "Boss",
  miniboss: "Tough fight",
  shop: "Shop",
  story: "Someone to meet",
  rest: "Rest",
  challenge: "Challenge",
  chaos: "Chaos",
};

/** What one god can add: the most useful thing first. */
function godScore(build: Build, goal: Goal | undefined, god: string): { score: number; tone: Tone; text?: string } {
  const gives = (id: string) => build.godsOf(id).includes(god);
  const fits = (options: string[]) => options.some((o) => gives(o) && build.isOpen(o));
  if (goal) {
    const name = build.name(goal.id);
    if (goal.met && gives(goal.id)) return { score: 90, tone: "good", text: `Can offer ${name}` };
    const fills = build.progress(goal.id)!.needs.some((n) => n.have === undefined && fits(n.options));
    if (fills) return { score: goal.missing === 1 ? 80 : 60, tone: "good", text: goal.missing === 1 ? `Can finish ${name}` : `Toward ${name}` };
  }
  for (const r of reachable(build)) {
    if (r.id === goal?.id) continue;
    if (r.progress.met && gives(r.id)) return { score: 40, tone: "plain", text: `Can offer ${build.name(r.id)}` };
    if (r.progress.missing === 1 && r.progress.needs.some((n) => n.have === undefined && fits(n.options)))
      return { score: 30, tone: "plain", text: `Can finish ${build.name(r.id)}` };
  }
  return { score: 0, tone: "plain" };
}

function judge(build: Build, goal: Goal | undefined, exit: Exit): DoorVerdict & { score: number } {
  const plain = { id: exit.id, tone: "plain" as Tone, best: false, score: 0 };
  if (exit.hidden) return { ...plain, title: "Unknown" };
  const gods = [exit.god, ...exit.also.map((r) => r.god)].filter((g): g is string => g !== undefined);
  if (gods.length) {
    const judged = gods.map((god) => ({ god, ...godScore(build, goal, god) })).sort((a, b) => b.score - a.score);
    const top = judged[0]!;
    const known = exit.reward ? REWARDS[exit.reward] : undefined;
    return {
      ...plain,
      god: exit.god ?? top.god,
      title: gods.map((g) => build.godName(g)).join(" and "),
      text: top.text ?? known?.text,
      tone: top.tone,
      score: top.score,
    };
  }
  const known = exit.reward ? REWARDS[exit.reward] : undefined;
  const title = known?.title ?? exit.name ?? (exit.kind && KINDS[exit.kind]) ?? "Reward";
  return { ...plain, title, text: known?.text ?? (exit.kind && KINDS[exit.kind] !== title ? KINDS[exit.kind] : undefined) };
}

export function judgeDoors(build: Build, goal: Goal | undefined, doors: Doors): DoorVerdict[] {
  const all = doors.exits.map((e) => judge(build, goal, e));
  const top = Math.max(0, ...all.map((d) => d.score));
  // Marked only when it moves the combo on, and never when there is nothing to choose between.
  const winner = all.length > 1 && top >= 60 ? all.findIndex((d) => d.score === top) : -1;
  return all.map(({ score: _, ...d }, i) => ({ ...d, best: i === winner }));
}
