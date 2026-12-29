// What each open door can do for the build. It only uses what the game shows on the door.
import type { Doors, Exit } from "../protocol.ts";
import type { Goal } from "./combos.ts";
import type { Tone } from "./offer.ts";
import { reachable, type Build } from "./rules.ts";
import { words } from "./words.ts";

export interface DoorVerdict {
  id: string;
  god?: string;
  /** The big word on the panel. */
  title: string;
  text?: string;
  tone: Tone;
  best: boolean;
  /** How much it does for the build; only for sorting. */
  score: number;
}

const ELEMENT = "For boons that count elements";
/** Plain words for rewards, by the game's own ids. Any other reward keeps the name the game sends. */
const REWARDS: Record<string, { title?: string; text?: string } | undefined> = {
  WeaponUpgrade: { title: "Hammer", text: "Changes your weapon" },
  StackUpgrade: { title: "Pom", text: "Levels up a boon" },
  StackUpgradeTriple: { title: "Pom", text: "Levels up boons" },
  Shop: { title: "Shop", text: "Spend your money" },
  MaxHealthDrop: { title: "Max health", text: "For this run" },
  RoomRewardMaxHealthDrop: { title: "Max health", text: "For this run" },
  MaxHealthDropBig: { title: "Max health", text: "A big one" },
  MaxHealthDropSmall: { title: "Max health", text: "A little" },
  EmptyMaxHealthSmallDrop: { title: "Max health", text: "A little, without healing" },
  MaxManaDrop: { title: "Max magick", text: "For this run" },
  MaxManaDropBig: { title: "Max magick", text: "A big one" },
  MaxManaDropSmall: { title: "Max magick", text: "A little" },
  ArmorBoost: { title: "Armor", text: "Takes hits before your health" },
  RoomRewardHealDrop: { title: "Food", text: "Heals you" },
  RoomMoneyTinyDrop: { title: "Gold", text: "A little" },
  RoomMoneyDrop: { title: "Gold", text: "For Charon's shop" },
  RoomMoneyBigDrop: { title: "Gold", text: "A lot of it" },
  RoomMoneyTripleDrop: { title: "Gold", text: "A lot of it" },
  RoomRewardMoneyDrop: { title: "Obols", text: "For Charon's shop" },
  SpellDrop: { title: "Selene", text: "A Hex" },
  TalentDrop: { title: "Hex upgrade", text: "Several for your Hex" },
  MinorTalentDrop: { title: "Hex upgrade", text: "A small one" },
  TalentBigDrop: { title: "Hex upgrade", text: "A big one" },
  StoreRewardRandomStack: { title: "Pom slice", text: "Levels up a random boon" },
  AirBoost: { title: "Air", text: ELEMENT },
  EarthBoost: { title: "Earth", text: ELEMENT },
  FireBoost: { title: "Fire", text: ELEMENT },
  WaterBoost: { title: "Water", text: ELEMENT },
  ElementalBoost: { title: "Elements", text: ELEMENT },
  MetaCurrencyDrop: { title: "Bones", text: "To trade for resources" },
  MetaCurrencyBigDrop: { title: "Bones", text: "A lot, to trade for resources" },
  MetaCardPointsCommonDrop: { title: "Ashes", text: "For new Arcana Cards" },
  MetaCardPointsCommonBigDrop: { title: "Ashes", text: "A lot, for new Arcana Cards" },
  MemPointsCommonDrop: { title: "Psyche", text: "To use more Arcana Cards" },
  ...Object.fromEntries(
    [0, 1, 2, 3, 4, 5, 6].map((n) => [`ClockworkCountdown${n}`, { title: "Toward the boss", text: n > 1 ? `${n} to go` : "The last one" }]),
  ),
  HermesUpgrade: { title: "Hermes", text: "Speed boons" },
  TrialUpgrade: { title: "Chaos", text: "Costs health. A curse first, then a boon" },
  Devotion: { text: "Pick one, the other attacks" },
  // What you keep after the run. The better kinds of Hades also give something for this run.
  RoomRewardMetaPointDrop: { text: "For the Mirror of Night" },
  RoomRewardMetaPointDropRunProgress: { text: "For the Mirror, and a little max health" },
  GemDrop: { text: "For the House Contractor" },
  GemDropRunProgress: { text: "For the House Contractor, and a few Obols" },
  SuperGemDrop: { text: "For the House Contractor's best work" },
  LockKeyDrop: { text: "Opens weapons and Mirror talents" },
  LockKeyDropRunProgress: { text: "For weapons and the Mirror, and a reroll" },
  SuperLockKeyDrop: { text: "For weapon Aspects" },
  GiftDrop: { text: "A gift for a friend" },
  GiftDropRunProgress: { text: "A gift for a friend, and a boon level" },
  SuperGiftDrop: { text: "A gift for a close friend" },
};
/** The number on the door, without what it counts to. */
const COUNTDOWN: Record<string, { title: string; text: string } | undefined> = Object.fromEntries(
  [0, 1, 2, 3, 4, 5, 6].map((n) => [`ClockworkCountdown${n}`, { title: "Clock", text: String(n) }]),
);
/** For a door that shows no reward. */
const ABOUT_KIND: Record<string, string | undefined> = {
  story: "They may have something for you",
  rest: "A quiet room before the next region",
};
const KINDS: Record<string, string | undefined> = {
  boss: "Boss",
  miniboss: "Tough fight",
  shop: "Shop",
  story: "Someone to meet",
  rest: "Rest",
  challenge: "Challenge",
  chaos: "Chaos",
  exit: "Way on",
  back: "Way back",
  city: "Back to the city",
  side: "Side room",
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

function judge(build: Build, goal: Goal | undefined, exit: Exit, hints: boolean): DoorVerdict {
  const plain = { id: exit.id, tone: "plain" as Tone, best: false, score: 0 };
  if (exit.hidden) return { ...plain, title: "Unknown" };
  const kind = exit.kind ? KINDS[exit.kind] : undefined;
  const rewards = [exit, ...exit.also].filter((r) => r.god ?? r.reward ?? r.name);
  const titles = rewards.map((r) => (r.god ? build.godName(r.god) : ((r.reward ? REWARDS[r.reward]?.title : undefined) ?? r.name ?? "Reward")));
  const title = titles.length ? words([...new Set(titles)], "and") : (kind ?? "Reward");
  if (!hints)
    return {
      ...plain,
      god: rewards.find((r) => r.god)?.god,
      title: COUNTDOWN[exit.reward ?? ""]?.title ?? title,
      text: COUNTDOWN[exit.reward ?? ""]?.text ?? (kind !== title ? kind : undefined),
    };
  const judged = rewards.flatMap((r) => (r.god ? [{ god: r.god, ...godScore(build, goal, r.god) }] : [])).sort((a, b) => b.score - a.score);
  const top = judged[0];
  // With several rewards on one door, a word about one of them would seem to be about all.
  const alone = rewards.length === 1 || exit.reward === "Devotion";
  const about = alone && exit.reward ? REWARDS[exit.reward]?.text : undefined;
  const harder = exit.kind === "miniboss" || exit.kind === "challenge";
  return {
    ...plain,
    god: exit.god ?? top?.god,
    title,
    text: top?.text ?? (harder && titles.length ? kind : about) ?? (kind !== title ? kind : ABOUT_KIND[exit.kind ?? ""]),
    tone: top?.tone ?? "plain",
    score: top?.score ?? 0,
  };
}

const WAYS = new Set(["exit", "back", "city", "side"]);
/** Whether a door says anything to choose by. A question mark and a plain way on do not. */
export const isChoice = (e: Exit): boolean => !e.hidden && !(WAYS.has(e.kind ?? "") && (e.god ?? e.reward ?? e.name) === undefined && e.also.length === 0);

/** One verdict per door, in the order they were sent. Without `hints` only what is on the door: no reason, no rank, no pick. */
export function judgeDoors(build: Build, goal: Goal | undefined, doors: Doors, hints = true): DoorVerdict[] {
  const all = doors.exits.map((e) => judge(build, goal, e, hints));
  const top = Math.max(0, ...all.map((d) => d.score));
  // Marked only when it moves the combo on, and only when no other door does as much.
  const winner = all.length > 1 && top >= 60 && all.filter((d) => d.score === top).length === 1 ? all.findIndex((d) => d.score === top) : -1;
  return all.map((d, i) => ({ ...d, best: i === winner }));
}

/** For a place with many doors, such as the city of Ephyra: the most useful first, then the other gods, then the rest. */
export const mostUsefulFirst = <T extends { verdict: DoorVerdict }>(doors: T[]): T[] =>
  [...doors].sort((a, b) => b.verdict.score - a.verdict.score || Number(b.verdict.god !== undefined) - Number(a.verdict.god !== undefined));
