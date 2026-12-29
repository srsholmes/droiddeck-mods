// What each choice on an offer does for the build, and which one to take.
import type { Game } from "../game.ts";
import type { Offer, Option } from "../protocol.ts";
import type { Goal } from "./combos.ts";
import { reachable, type Build } from "./rules.ts";

export type Tone = "good" | "plain" | "bad";
export interface Verdict {
  id: string;
  tone: Tone;
  /** The reason, one short line. */
  text: string;
  /** A second fact that must not be hidden, such as what is given up. */
  note?: string;
  best: boolean;
}

export const slotName = (game: Pick<Game, "slots">, slot: string | undefined): string | undefined => (slot ? game.slots[slot] : undefined);

const RARITY: Record<string, number | undefined> = { Common: 0, Rare: 1, Epic: 2, Heroic: 3, Legendary: 4, Duo: 4 };
/** Below this there is no real reason to prefer one choice, so none is marked. */
const WORTH_NAMING = 30;

interface Scored extends Verdict {
  score: number;
}

function judgeBoon(game: Pick<Game, "slots">, build: Build, goal: Goal | undefined, o: Option): Scored {
  const slot = o.slot ?? build.rules.traits[o.id]?.slot;
  const out = (score: number, tone: Tone, text: string, note?: string): Scored => ({ id: o.id, score, tone, text, note, best: false });
  if (o.blocked) return out(-1000, "plain", "Cannot be chosen");

  const after = new Set(build.held);
  if (o.replaces) after.delete(o.replaces);
  after.add(o.id);
  const swaps = o.replaces ? `Replaces ${build.name(o.replaces)}` : undefined;
  const before = goal && build.progress(goal.id),
    then = goal && build.progress(goal.id, after);

  if (o.replaces) {
    const lost = o.replaces;
    const breaksGoal = before && then && then.missing > before.missing;
    const breaksMet = reachable(build).some((r) => r.progress.met && r.progress.needs.some((n) => n.have === lost) && !build.progress(r.id, after)!.met);
    if (breaksGoal || breaksMet) return out(breaksGoal ? -100 : -50, "bad", `Avoid: replaces ${build.name(lost)}`);
  }

  const rarity = RARITY[o.rarity ?? ""] ?? 0;
  const cost = o.replaces ? 15 : 0;
  if (goal && o.id === goal.id) return out(100, "good", "Completes your combo", swaps);
  if (goal && before && then && then.missing < before.missing) {
    const name = build.name(goal.id);
    if (then.met) return out(90 + rarity - cost, "good", `Unlocks ${name}`, swaps);
    // The guide's own choice for this place beats another boon that also fits.
    const named = goal.steps.some((s) => s.id === o.id) ? 5 : 0;
    return out(70 + named + rarity - cost, "good", `Toward ${name}`, swaps);
  }
  const kind = build.rules.traits[o.id]?.kind;
  if (kind === "duo" || kind === "legendary")
    return out(60 - cost, "good", kind === "duo" ? "A Duo boon: rare to be offered" : "A Legendary boon: rare to be offered", swaps);
  if (goal?.also.includes(o.id)) return out(50 + rarity - cost, "good", `Goes well with ${build.name(goal.id)}`, swaps);

  // Something else this one choice would open.
  const opens = Object.keys(build.rules.req).filter((id) => {
    const k = build.rules.traits[id]?.kind;
    return (
      (k === "duo" || k === "legendary") &&
      !build.held.has(id) &&
      build.isKnown(id) &&
      build.run.eligible[id] !== false &&
      build.godsOf(id).every((g) => build.canMeet(g)) &&
      !build.progress(id)!.met &&
      build.progress(id, after)!.met
    );
  });
  if (opens.length)
    return out(
      40 + Math.min(opens.length, 3) + rarity - cost,
      "good",
      opens.length === 1 ? `Unlocks ${build.name(opens[0]!)}` : `Unlocks ${opens.length} Duo or Legendary boons`,
      swaps,
    );
  const label = slotName(game, slot);
  if (label && slot && build.slots[slot] === undefined) return out(30 + rarity, "plain", `Fills your empty ${label}`);
  return out(rarity - cost, "plain", swaps ?? (goal ? "Not part of your combo" : "No Duo link yet"));
}

function judgePom(game: Pick<Game, "slots">, build: Build, goal: Goal | undefined, o: Option): Scored {
  const note = o.oldLevel !== undefined && o.level !== undefined ? `Level ${o.oldLevel} to ${o.level}` : undefined;
  const slot = o.slot ?? build.rules.traits[o.id]?.slot;
  const out = (score: number, tone: Tone, text: string): Scored => ({ id: o.id, score, tone, text, note, best: false });
  if (o.blocked) return out(-1000, "plain", "Cannot be chosen");
  if (goal && (o.id === goal.id || goal.steps.some((s) => s.status === "have" && s.id === o.id))) return out(60, "good", `Part of ${build.name(goal.id)}`);
  if (slot === "Melee" || slot === "Secondary") return out(slot === "Melee" ? 31 : 30, "plain", `Stronger ${slotName(game, slot)}`);
  return out(0, "plain", "Stronger boon");
}

/** What the game itself says of a choice: what it takes the place of, the level after a Pom, the curse of Chaos. */
function plainOption(build: Build, offer: Offer, o: Option): Verdict {
  const curse = offer.kind === "chaos" ? (o.curseText ?? o.curseName) : undefined;
  const levels = offer.kind === "pom" && o.oldLevel !== undefined && o.level !== undefined ? `Level ${o.oldLevel} to ${o.level}` : undefined;
  const swaps = o.replaces ? `Replaces ${build.name(o.replaces)}` : undefined;
  return { id: o.id, tone: "plain", text: o.blocked ? "Cannot be chosen" : (swaps ?? levels ?? (curse ? `First: ${curse}` : "")), best: false };
}

/** One verdict per choice, in the order of the screen. Without `hints` no reason and no pick. */
export function judgeOffer(game: Pick<Game, "slots">, build: Build, goal: Goal | undefined, offer: Offer, hints = true): Verdict[] {
  if (!hints) return offer.options.map((o) => plainOption(build, offer, o));
  const scored = offer.options.map((o): Scored => {
    if (offer.kind === "pom") return judgePom(game, build, goal, o);
    if (offer.kind === "chaos")
      return {
        id: o.id,
        score: 0,
        tone: "plain",
        text: (o.curseText ?? o.curseName) ? `First: ${o.curseText ?? o.curseName}` : "A curse comes first",
        best: false,
      };
    // Hammers and hexes have no rules we can read, so the page says nothing it cannot back up.
    if (!build.rules.traits[o.id])
      return { id: o.id, score: 0, tone: "plain", text: o.blocked ? "Cannot be chosen" : o.replaces ? `Replaces ${build.name(o.replaces)}` : "", best: false };
    return judgeBoon(game, build, goal, o);
  });
  const top = Math.max(...scored.map((s) => s.score));
  // Two equally good choices are a matter of taste: then none is marked.
  const winner = top >= WORTH_NAMING && scored.filter((s) => s.score === top).length === 1 ? scored.findIndex((s) => s.score === top) : -1;
  return scored.map(({ score: _, ...v }, i) => ({ ...v, best: i === winner }));
}
