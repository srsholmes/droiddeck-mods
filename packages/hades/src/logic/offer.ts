// What each choice on an offer does for the build, and which one to take.
import type { Game, Guide, Tier } from "../game.ts";
import type { Offer, Option } from "../protocol.ts";
import { guideFor, type Goal } from "./combos.ts";
import { reachable, type Build } from "./rules.ts";
import { isWorthy, needs, pull, rarityWorth, TIERS, worth, type Worth } from "./worth.ts";

export type Tone = "good" | "plain" | "bad";
export interface Verdict {
  id: string;
  tone: Tone;
  /** The reason, one short line. */
  text: string;
  /** A second fact that must not be hidden, such as what is given up. */
  note?: string;
  /** Chaos: what stays when the curse is over. */
  then?: string;
  best: boolean;
}

export const slotName = (game: Pick<Game, "slots">, slot: string | undefined): string | undefined => (slot ? game.slots[slot] : undefined);

/** Below this nothing on the offer is worth recommending: a boon most players call weak, without a use in this run. */
const WORTH_NAMING = 20;
/** The best must lead by two steps of rarity. Closer than that is a matter of taste, and then none is marked. */
const LEAD = 6;

/** A combo of tier A or better. */
const STRONG = 0.8;

interface Scored extends Verdict {
  score: number;
  /** Nobody rated it and it does nothing for the combo: it can be worth taking, but we cannot say so. */
  unsure?: boolean;
}
type Judge = Pick<Game, "slots" | "advice">;
const toneOf = (w: Worth): Tone => (w.avoid || w.tier === "D" ? "bad" : w.fits || w.tier === "S" || w.tier === "A" ? "good" : "plain");

/** Taking `o` for the boon it replaces: what the run gains, not how good `o` is alone. */
const lostBy = (game: Judge, build: Build, guide: Guide | undefined, o: Option): number =>
  o.replaces ? Math.max(0, worth(game, build, guide, o.replaces).points + rarityWorth(build.run.traits.find((t) => t.id === o.replaces)?.rarity)) : 0;

/** A trade is judged by what it adds, whatever is said of the new boon alone. */
function asTrade(s: Scored, o: Option): Scored {
  if (!o.replaces || s.tone === "bad" || s.unsure || s.score >= 0) return s;
  return s.score <= -TRADE_DOWN ? { ...s, tone: "bad", text: "Weaker than what it replaces" } : { ...s, tone: "plain" };
}
/** One tier. */
const TRADE_DOWN = 10;

function judgeBoon(game: Judge, build: Build, goal: Goal | undefined, guide: Guide | undefined, o: Option): Scored {
  const slot = o.slot ?? build.rules.traits[o.id]?.slot;
  const value = worth(game, build, guide, o.id);
  const out = (more: number, tone: Tone, text: string, note?: string): Scored => ({
    id: o.id,
    score: value.points + rarityWorth(o.rarity) + needs(build, guide, o.id) + more - lostBy(game, build, guide, o),
    tone,
    text,
    note,
    best: false,
  });
  if (o.blocked) return { ...out(0, "plain", "Cannot be chosen"), score: -1000 };

  const after = new Set(build.held);
  if (o.replaces) after.delete(o.replaces);
  after.add(o.id);
  const swaps = o.replaces ? `Replaces ${build.name(o.replaces)}` : undefined;
  const before = goal && build.progress(goal.id),
    then = goal && build.progress(goal.id, after);

  // Something else this one choice would open, if that is worth having.
  const opens = Object.keys(build.rules.req).filter((id) => {
    const k = build.rules.traits[id]?.kind;
    return (
      (k === "duo" || k === "legendary") &&
      isWorthy(game, id) &&
      !build.held.has(id) &&
      build.isKnown(id) &&
      build.run.eligible[id] !== false &&
      build.godsOf(id).every((g) => build.canMeet(g)) &&
      !build.progress(id)!.met &&
      build.progress(id, after)!.met
    );
  });
  const goalPull = goal ? pull(game, goal.id, goal.from === "pin") : 0;

  // The best combo this trade gives up: a strong one that is ready, or the one the player or the guide goes for.
  // A boon of the guide may set back a combo that is not ready, but never the player's pin.
  const improves = guide?.want.includes(o.id) && !guide.want.includes(o.replaces ?? "");
  if (o.replaces) {
    const strength = (id: string) => (id === goal?.id ? goalPull : pull(game, id, false));
    const gone = reachable(build)
      .filter((r) => r.progress.met && !build.progress(r.id, after)!.met && (strength(r.id) >= STRONG || guide?.goals.includes(r.id)))
      .map((r) => r.id);
    if (goal && before && then && then.missing > before.missing && (!improves || goal.from === "pin") && (goal.from !== "nearest" || goalPull >= STRONG))
      gone.push(goal.id);
    const lost = gone.reduce<string | undefined>((a, b) => (a === undefined || strength(b) > strength(a) ? b : a), undefined);
    if (lost && !opens.some((id) => strength(id) >= strength(lost))) return out(-60, "bad", `Avoid: loses ${build.name(lost)}`, swaps);
  }
  if (value.avoid) return out(0, "bad", value.why ? `Avoid here: ${value.why}` : "Avoid with this Aspect", swaps);

  // Only a pin can be a weak combo, and then what speaks against it is said.
  if (goal && o.id === goal.id) return out(40 * goalPull, "good", "Completes your combo", isWorthy(game, o.id) ? swaps : value.why);
  if (goal && before && then && then.missing < before.missing) {
    const name = build.name(goal.id);
    return then.met ? out(25 * goalPull, "good", `Unlocks ${name}`, swaps) : out(12 * goalPull, "good", `Toward ${name}`, swaps);
  }

  const more = Math.min(opens.length * 3, 6);
  const unlocks = opens.length === 1 ? `Unlocks ${build.name(opens[0]!)}` : `Unlocks ${opens.length} Duo or Legendary boons`;
  if (value.tier || value.fits) return out(more, toneOf(value), value.why ?? "Suits this Aspect", swaps ?? (opens.length ? unlocks : undefined));
  // A boon nobody rated, such as one from a later version of the game: only what the rules say of it.
  if (opens.length) return out(more, "good", unlocks, swaps);
  const label = slotName(game, slot);
  if (label && slot && build.slots[slot] === undefined) return { ...out(0, "plain", `Fills your empty ${label}`), unsure: true };
  return { ...out(0, "plain", swaps ?? ""), unsure: true };
}

function judgePom(game: Judge, build: Build, guide: Guide | undefined, o: Option): Scored {
  const note = o.oldLevel !== undefined && o.level !== undefined ? `Level ${o.oldLevel} to ${o.level}` : undefined;
  const slot = o.slot ?? build.rules.traits[o.id]?.slot;
  const out = (score: number, tone: Tone, text: string): Scored => ({ id: o.id, score, tone, text, note, best: false });
  if (o.blocked) return out(-1000, "plain", "Cannot be chosen");
  // The guide names them in no order: between two of them there is no pick.
  if (guide?.poms.includes(o.id)) return out(70, "good", "Gains the most from levels");
  const wanted = guide?.want.indexOf(o.id) ?? -1;
  if (wanted >= 0) return out(45 - wanted * 3, "good", "Suits this Aspect");
  // What a boon gains from a level is not known for the others, so none of them is ever the pick.
  return out(0, "plain", slot === "Melee" || slot === "Secondary" ? `Stronger ${slotName(game, slot)}` : "Stronger boon");
}

/** Said with and without hints: it is on the game's own card. */
const blessingOf = (offer: Offer, o: Option): string | undefined =>
  offer.kind === "chaos" && o.blessingText && !o.blocked ? `Then: ${o.blessingText}` : undefined;

/** What the game itself says of a choice: what it takes the place of, the level after a Pom, the curse of Chaos. */
function plainOption(build: Build, offer: Offer, o: Option): Verdict {
  const curse = offer.kind === "chaos" ? (o.curseText ?? o.curseName) : undefined;
  const levels = offer.kind === "pom" && o.oldLevel !== undefined && o.level !== undefined ? `Level ${o.oldLevel} to ${o.level}` : undefined;
  const swaps = o.replaces ? `Replaces ${build.name(o.replaces)}` : undefined;
  return {
    id: o.id,
    tone: "plain",
    text: o.blocked ? "Cannot be chosen" : (swaps ?? levels ?? (curse ? `First: ${curse}` : "")),
    then: blessingOf(offer, o),
    best: false,
  };
}

/** Hammers, Hexes and gifts have no rules we can read, so only what players say of them. */
function judgeOther(game: Judge, build: Build, guide: Guide | undefined, o: Option): Scored {
  const value = worth(game, build, guide, o.id);
  const swaps = o.replaces ? `Replaces ${build.name(o.replaces)}` : undefined;
  const out = (score: number, tone: Tone, text: string, note?: string): Scored => ({ id: o.id, score, tone, text, note, best: false });
  if (o.blocked) return out(-1000, "plain", "Cannot be chosen");
  if (!value.tier && !value.fits && !value.avoid) return { ...out(TIERS.B * 10, "plain", swaps ?? ""), unsure: true };
  const text = value.why ?? (value.fits ? "Suits this Aspect" : "");
  return out(
    value.points + rarityWorth(o.rarity) - lostBy(game, build, guide, o),
    toneOf(value),
    value.avoid ? (text ? `Avoid here: ${text}` : "Avoid with this Aspect") : text,
    swaps,
  );
}

/** The curse fills the line, so the blessing gets two words. */
const BLESSING: Record<Tier, string> = { S: "Superb blessing", A: "Strong blessing", B: "Fair blessing", C: "Weak blessing", D: "Poor blessing" };
/** The blessing decides; the curse passes, but it is said first. */
function judgeChaos(game: Judge, build: Build, guide: Guide | undefined, o: Option): Scored {
  const curse = o.curseText ?? o.curseName;
  const blessing = judgeOther(game, build, guide, o);
  const { tier } = worth(game, build, guide, o.id);
  // Some curses cost more than any blessing gives back.
  const harsh = o.curse !== undefined && (game.advice.harsh?.includes(o.curse) ?? false);
  return {
    ...blessing,
    score: blessing.score - (harsh ? 40 : 0),
    unsure: blessing.unsure || harsh,
    tone: "plain",
    text: curse ? `First: ${curse}` : "A curse comes first",
    note: tier && BLESSING[tier],
  };
}

/** One verdict per choice, in the order of the screen. Without `hints` no reason and no pick. */
export function judgeOffer(game: Judge, build: Build, goal: Goal | undefined, offer: Offer, hints = true): Verdict[] {
  if (!hints) return offer.options.map((o) => plainOption(build, offer, o));
  const guide = guideFor(game, build);
  const scored = offer.options.map((o): Scored => {
    if (offer.kind === "pom") return judgePom(game, build, guide, o);
    if (offer.kind === "chaos") return { ...judgeChaos(game, build, guide, o), then: blessingOf(offer, o) };
    return asTrade(build.rules.traits[o.id] ? judgeBoon(game, build, goal, guide, o) : judgeOther(game, build, guide, o), o);
  });
  const [first, second] = scored
    .filter((_, i) => !offer.options[i]!.blocked)
    .map((s) => s.score)
    .sort((a, b) => b - a);
  // Of a single choice there is nothing to pick, also when it is the only one that can be chosen.
  const clear = first !== undefined && second !== undefined && first >= WORTH_NAMING && first - second >= LEAD;
  const winner = clear ? scored.findIndex((s) => s.score === first) : -1;
  return scored.map(({ score: _, unsure, ...v }, i) => ({ ...v, best: i === winner && !unsure && v.tone !== "bad" }));
}
