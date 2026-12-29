import type { Closing } from "./missables.ts";

export interface Line {
  /** What is about to be lost. */
  alarm?: string;
  /** What to do now. */
  gold?: string;
  quiet?: string;
}

const chests = (n: number) => (n === 1 ? "1 chest" : `${n} chests`);

/** Whether a place has chests at all: `inRoom` of this room, `inPlace` of all its rooms. undefined while those are not counted and this room has none. */
export const anyChests = (inRoom: number, inPlace?: number): boolean | undefined => (inPlace !== undefined ? inPlace > 0 : inRoom > 0 || undefined);

/** The words under the map: what is lost soon comes first, then what is left. Counts are missing when the game did not say; `any` is false where there never were chests. */
export function mapLine(s: { closing?: Closing; here?: number; place?: number; any?: boolean }): Line {
  const c = s.closing;
  if (c) {
    const parts = [c.chests ? `${chests(c.chests)} still shut.` : "", c.hidden ? `${c.hidden} hidden ${c.hidden === 1 ? "item" : "items"} still here.` : ""]
      .filter(Boolean)
      .join(" ");
    return {
      alarm: "This place closes for good soon.",
      gold: c.events[0] ?? parts,
      quiet: c.events.length ? parts || undefined : "Take them before you go on with the story.",
    };
  }
  if (s.any === false) return { quiet: "No chests in this place." };
  if (s.here === undefined) return { quiet: "The game has not said which chests are open." };
  if (s.here > 0)
    return {
      gold: `${chests(s.here)} left in this room.`,
      quiet: s.place && s.place > s.here ? `${s.place - s.here} more in other rooms here.` : "The light shows where.",
    };
  if (s.place) return { quiet: `Nothing left in this room. ${chests(s.place)} in other rooms here.` };
  return { quiet: s.place === 0 ? "Every chest here is open." : "Nothing left in this room." };
}
