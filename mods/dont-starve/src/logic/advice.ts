import type { Item, Me, Recipe, Time } from "../protocol.ts";
import { howLong, minutes, untilNight } from "./clock.ts";
import { lightCheck, type Choice } from "./craft.ts";
import { bestFor, goodToEat, spoilingFirst } from "./food.ts";
import { seasonView } from "./season.ts";

export interface Advice {
  tone: "danger" | "warn" | "calm";
  title: string;
  text: string;
  /** A thing to show next to it. */
  item?: { id: string; image?: string };
}

const called = (i: { id: string; name?: string }) => i.name ?? i.id;
const share = (value: number | undefined, max: number | undefined) => (value === undefined || !max ? undefined : value / max);
/** Measured against the whole bar, lost hearts included: those are gone, so what is left is less than it looks. */
export const lowHealth = (me: Me) => (share(me.health, me.fullHealth ?? me.maxHealth) ?? 1) <= 0.3;
/** Seconds before night in which a light is worth a warning. */
const DARK_SOON = 150;

const shortOf = (c: Choice) => c.missing.map((m) => `${m.short} ${m.name ?? m.id}`).join(", ");

function lightAdvice(me: Me, time: Time, items: readonly Item[], recipes: readonly Recipe[]): Advice | undefined {
  const light = lightCheck(items, recipes);
  const under = time.place === "caves" || time.place === "ruins";
  const left = untilNight(time);
  const dark = time.phase === "night" || under;
  // Under a full moon nothing hunts you in the dark. At night the game says so itself: lightning can end it.
  if (!under && (dark ? time.moonlit : time.moon === "full")) return undefined;
  if (!dark && (left === undefined || left > DARK_SOON)) return undefined;
  if (light.inUse) {
    const low = light.have?.uses !== undefined && light.have.uses < 0.25;
    return low
      ? { tone: "warn", title: "Light running out", text: `${called(light.have!)}: ${Math.round(light.have!.uses! * 100)}% left.`, item: light.have }
      : undefined;
  }
  // Beside a fire or a lamp the dark is no danger, so hunger and the rest come first.
  if (dark && me.lit) return undefined;
  const title = dark ? "Stay in the light" : `Dark in ${minutes(left!)}`;
  if (light.have) return { tone: dark ? "danger" : "warn", title, text: `You carry a light: ${called(light.have)}.`, item: light.have };
  const make = light.make;
  if (!make) return { tone: "danger", title, text: "You carry no light." };
  const name = called(make.recipe);
  return {
    tone: "danger",
    title,
    text: make.missing.length ? `No light. ${name} needs ${shortOf(make)}.` : `No light yet, but you can make: ${name}.`,
    item: { id: make.recipe.id, image: make.recipe.image },
  };
}

/** Without hints: how you are, as the game itself shows or tells it, and never what to do about it. */
export function plainState(me: Me, time: Time, items: readonly Item[]): Advice {
  if (me.dead) return { tone: "danger", title: "You are dead", text: `You made it to day ${time.day ?? "?"}.` };
  const worn = items.filter((i) => i.where === "worn");
  const text = worn.length
    ? `On you: ${worn.map((i) => called(i) + (i.uses === undefined ? "" : ` ${Math.round(i.uses * 100)}%`)).join(", ")}.`
    : "Nothing held or worn.";
  const item = worn[0];
  if (me.warmth !== undefined && me.warmth < 0) return { tone: "danger", title: "You are freezing", text, item };
  if (me.hunger === 0) return { tone: "danger", title: "You are starving", text, item };
  if (me.hounds) return { tone: "warn", title: "Something growls", text, item };
  if (me.insane) return { tone: "warn", title: "You are insane", text, item };
  const under = { caves: "In the caves", ruins: "In the ruins", surface: undefined }[time.place ?? "surface"];
  return { tone: "calm", title: under ?? (time.phase ? { day: "Daylight", dusk: "Dusk", night: "Night" }[time.phase] : "In the wild"), text, item };
}

/** Only with hints. The one thing to deal with next. The order is our advice; the numbers are the game's. */
export function nextThing(me: Me, time: Time, items: readonly Item[], recipes: readonly Recipe[], dlc = false): Advice {
  if (me.dead) return { tone: "danger", title: "You are dead", text: `You made it to day ${time.day ?? "?"}.` };
  const light = lightAdvice(me, time, items, recipes);
  if (light?.tone === "danger" && time.phase === "night") return light;

  if (lowHealth(me)) {
    const food = bestFor(items, "health");
    return {
      tone: "danger",
      title: "Low health",
      text: food ? `Eat ${called(food)}: +${food.health} health.` : "Nothing healing in your bags. Keep away from fights.",
      item: food,
    };
  }
  if (me.warmth !== undefined && me.warmth < 0) return { tone: "danger", title: "You are freezing", text: "Get to a fire now." };
  const hunger = share(me.hunger, me.maxHunger);
  if (hunger !== undefined && hunger <= 0.2) {
    const food = bestFor(items, "hunger");
    return {
      tone: "danger",
      title: me.hunger === 0 ? "You are starving" : "Starving soon",
      text: food ? `Eat ${called(food)}: +${food.hunger} hunger.` : "No food in your bags. Find some first.",
      item: food,
    };
  }
  if (light?.tone === "danger") return light;
  if (me.hounds) return { tone: "danger", title: "Hounds are coming", text: "Weapon in hand, armour on, back to a clear spot." };
  if (light) return light;
  if (me.warmth !== undefined && me.warmth <= 5) return { tone: "warn", title: "Getting cold", text: "Warm up before it reaches zero." };
  const sanity = share(me.sanity, me.fullSanity ?? me.maxSanity);
  if (sanity !== undefined && sanity <= 0.25) {
    const food = bestFor(items, "sanity");
    return { tone: "warn", title: "Losing your mind", text: food ? `Eat ${called(food)}: +${food.sanity} sanity.` : "Sleep or pick flowers.", item: food };
  }
  const first = spoilingFirst(items).find(goodToEat);
  if (first && first.rots! < 480)
    return { tone: "warn", title: `Eat the ${called(first)}`, text: `${first.first} of them, rotten in ${howLong(first.rots!)}.`, item: first };
  if (hunger !== undefined && hunger <= 0.4) {
    const food = bestFor(items, "hunger");
    if (food) return { tone: "warn", title: "Time to eat", text: `${called(food)}: +${food.hunger} hunger.`, item: food };
  }
  const season = seasonView(time, dlc);
  if (season?.left !== undefined && season.left <= 5 && season.next) {
    const name = season.nextSeen ? season.next[0]!.toUpperCase() + season.next.slice(1) : "A new season";
    return { tone: "warn", title: `${name} in ${season.left} ${season.left === 1 ? "day" : "days"}`, text: "Tap the season below to prepare." };
  }
  return { tone: "calm", title: "All is well", text: "Good time to gather and build." };
}
