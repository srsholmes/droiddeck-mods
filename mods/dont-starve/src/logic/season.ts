import type { Item, Recipe, Time } from "../protocol.ts";
import { daysOfFood } from "./food.ts";
import { countOf, missingFor, type Missing } from "./craft.ts";

export type SeasonName = "summer" | "winter";
const isKnown = (name: string | undefined): name is SeasonName => name === "summer" || name === "winter";

export interface SeasonView {
  now: string;
  /** Days left, rounded up: "6 days left" means six more sunrises at most. */
  left?: number;
  next?: SeasonName;
  /** This world has already had the coming season, so naming it spoils nothing. */
  nextSeen: boolean;
}

/**
 * The base game has two seasons that take turns. An expansion puts others in between (winter, then spring).
 * There, and for any other season, the name is shown and nothing is promised.
 */
export function seasonView(time: Time, dlc = false): SeasonView | undefined {
  if (!time.season || (time.place && time.place !== "surface")) return undefined;
  const now = time.season[0]!.toUpperCase() + time.season.slice(1);
  if (time.seasonLeft === undefined || time.seasonFixed || dlc || !isKnown(time.season)) return { now, nextSeen: false };
  const lived = (time.day ?? 1) - 1 - (time.seasonDay ?? 0);
  return { now, left: Math.max(1, Math.ceil(time.seasonLeft)), next: time.season === "summer" ? "winter" : "summer", nextSeen: lived >= 1 };
}

export interface Prep {
  id: string;
  what: string;
  why: string;
  have: number;
  want: number;
  /** Not there yet, but the recipe is known: what it still takes. Empty means it can be made now. */
  make?: Missing[];
}

const WARM_HATS = ["beefalohat", "winterhat", "earmuffshat"];
const WARM_CLOTHES = ["trunkvest_winter", "trunkvest_summer", "sweatervest"];

/** Our packing list for winter: opinion, not a rule of the game. The effects named are the game's. */
export function winterList(items: readonly Item[], recipes: readonly Recipe[], hungerPerDay: number | undefined): Prep[] {
  const all = (id: string) => countOf(items, id, true);
  const best = (ids: string[]) => ids.find((id) => all(id) > 0) ?? ids.find((id) => recipes.some((r) => r.id === id)) ?? ids[0]!;
  const nameOf = (id: string, fallback: string) => items.find((i) => i.id === id)?.name ?? recipes.find((r) => r.id === id)?.name ?? fallback;
  const hat = best(WARM_HATS);
  const vest = best(WARM_CLOTHES);
  const make = (id: string) => {
    const recipe = recipes.find((r) => r.id === id);
    return recipe && all(id) === 0 ? missingFor(recipe, items) : undefined;
  };
  const food = daysOfFood(items, hungerPerDay);
  return [
    {
      id: "heatrock",
      what: nameOf("heatrock", "Thermal Stone"),
      why: "Heat it at a fire, carry the warmth",
      have: all("heatrock"),
      want: 1,
      make: make("heatrock"),
    },
    { id: hat, what: nameOf(hat, "A warm hat"), why: "Slows the cold down", have: all(hat), want: 1, make: make(hat) },
    { id: vest, what: nameOf(vest, "A warm vest"), why: "Slows the cold down", have: all(vest), want: 1, make: make(vest) },
    { id: "log", what: nameOf("log", "Logs"), why: "Nights are long, fires eat wood", have: all("log"), want: 20 },
    { id: "meat_dried", what: "Days of food", why: "Bushes and crops stop growing", have: Math.floor(food ?? 0), want: 5 },
  ];
}
