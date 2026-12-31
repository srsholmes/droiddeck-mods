import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";
import { lines } from "./words.ts";

export type Offers = TopicData<typeof protocol, "offers">;
export type Slot = Offers["list"][number];
export type Offer = Exclude<Slot, { gone: true }>;
export type Change = Offer["changes"][number];
export type Run = Extract<TopicData<typeof protocol, "run">, { active: true }>;
export type Stats = TopicData<typeof protocol, "stats">;
export type Build = TopicData<typeof protocol, "build">;

const ROMAN = ["", "II", "III", "IV"];
/** Weapons and level-ups carry their tier as a number, as in the game. The first has none. */
export const roman = (tier: number | undefined): string => ROMAN[tier ?? 0] ?? "";

/** "Whisk III". Items have no number: their tier is only a colour. */
export const title = (thing: { name: string; tier?: number }, numbered: boolean): string =>
  [thing.name, numbered ? roman(thing.tier) : ""].filter(Boolean).join(" ");

/** What a DLC did to it. */
export const twist = (thing: { cursed?: boolean; meca?: boolean; mutant?: boolean }): string =>
  thing.cursed ? "Cursed" : thing.meca ? "Meca" : thing.mutant ? "Mutant" : "";

/** A name of its own for each thing in a list, that stays when others come and go. Equal ones are counted. */
export function keys(things: readonly { name: string; tier?: number; cursed?: boolean; meca?: boolean; mutant?: boolean }[]): string[] {
  const seen = new Map<string, number>();
  return things.map((thing) => {
    const key = [thing.name, thing.tier, twist(thing)].join(" ");
    const nth = (seen.get(key) ?? 0) + 1;
    seen.set(key, nth);
    return `${key} ${nth}`;
  });
}

/** Lettering for a narrow place: smaller and narrower the longer the longest word or the whole name is, so that two lines mostly do. */
export function lettering(name: string): string {
  const longest = Math.max(...name.split(/[\s-]+/).map((word) => word.length));
  return longest > 12 ? "text-[14px] [font-stretch:52%]" : longest > 9 || name.length > 14 ? "text-[15px] [font-stretch:62%]" : "text-[16px]";
}

export const isGood = ({ now, after, less }: Change): boolean => after > now !== (less ?? false);

export const signed = (n: number): string => (n > 0 ? `+${n}` : String(n));

/** What the player can spend: materials, or max HP for a character that pays with it. Undefined when unknown. */
export const purse = (offers: Offers, run: Run): number | undefined => (offers.paysHp ? run.maxHp : run.materials);

/** Only a certain "no" counts. */
export const tooDear = (offer: Offer, money: number | undefined): boolean => offer.price !== undefined && money !== undefined && offer.price > money;

/** One short remark that decides whether to take it. The most urgent one. */
export function remark(offer: Offer): { text: string; tone: "good" | "bad" } | undefined {
  if (offer.room === "none") return { text: "No free slot", tone: "bad" };
  if (offer.room === "combines") return { text: "Combines", tone: "good" };
  if (offer.pair) return { text: "Makes a pair", tone: "good" };
  if (offer.copies) return { text: `You get ${offer.copies}`, tone: "good" };
  if (offer.most !== undefined && offer.owned !== undefined && offer.owned + 1 === offer.most && offer.most > 1) return { text: "The last one", tone: "bad" };
  return undefined;
}

/**
 * How a card fills its few lines: sets first, then the changes, then the words, and how much did not fit. `spare` lines
 * are left for the words.
 */
export function fit(offer: Offer, room: number): { sets: NonNullable<Offer["sets"]>; changes: Change[]; words: string; spare: number; more: number } {
  const words = offer.text ?? "";
  const all = offer.sets ?? [];
  const wanted = offer.changes.length + all.length;
  // Words need two lines to say anything. "and 1 more" takes one itself.
  if (wanted + (words ? 2 : 0) <= room) {
    // A weapon's own numbers only where there is room to spare: what it does to the player comes first.
    const numbers = offer.stats && !words && room - wanted >= 2 ? offer.stats : "";
    return { sets: all, changes: offer.changes, words: words || numbers, spare: room - wanted, more: 0 };
  }
  // Changes count more than a third set, which few weapons have.
  const sets = all.slice(0, Math.min(2, Math.max(0, room - 2)));
  const changes = offer.changes.slice(0, Math.max(0, room - sets.length - 1));
  return { sets, changes, words: "", spare: 0, more: wanted - sets.length - changes.length + lines(words).length };
}
