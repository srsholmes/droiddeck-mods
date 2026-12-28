export type Tab = "map" | "magic" | "battle" | "setup";

/** What decides whether a tapped tab still holds. */
export interface Moment {
  fighting: boolean;
}

export interface Tap {
  tab: Tab;
  at: Moment;
}

/** The tap while it still counts. Keep only what this returns: a tap that is over must not come back with the next fight. */
export const stillHolds = (now: Moment, tapped?: Tap): Tap | undefined => (tapped?.at.fighting === now.fighting ? tapped : undefined);

/** A fight brings up its own screen and takes it away again. A tapped tab holds until a fight starts or ends; Magic stays open from room to room. */
export function pickTab(now: Moment, tapped?: Tap): Tab {
  return stillHolds(now, tapped)?.tab ?? (now.fighting ? "battle" : "map");
}
