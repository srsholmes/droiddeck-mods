import data from "../data/missables.json";
import { bit, rule, type Flags } from "./flags.ts";

/** A place or a chance that is open now, is about to close for good, and still has something in it. */
export interface Closing {
  /** Unopened chests we know about there. Hidden items are counted apart, so the page does not give them away. */
  chests: number;
  hidden: number;
  /** One-time things to do there. */
  events: string[];
}

export function closing(area: number, flags: Flags): Closing | undefined {
  // Nothing at all set: the title screen, not a player who missed everything.
  if (!/[1-9a-f]/.test(flags.story)) return undefined;
  const now = (e: { area: number; opens: string; soon: string; closes: string }) =>
    e.area === area && e.soon !== "" && rule(e.opens, flags) === true && rule(e.soon, flags) === true && rule(e.closes, flags) === false;
  const left = (list: number[]) => list.filter((f) => bit(flags.treasure, f) === false);
  const places = data.places.filter(now);
  const chests = new Set(places.flatMap((p) => left(p.chests)));
  const hidden = new Set(places.flatMap((p) => left(p.hidden)));
  const events = data.events.filter((e) => now(e) && rule(e.done, flags) === false).map((e) => e.how);
  return chests.size || hidden.size || events.length ? { chests: chests.size, hidden: hidden.size, events } : undefined;
}
