export type Tab = "map" | "magic" | "battle";

/** What decides whether a tapped tab still holds: the fight or the room it was tapped in. */
export interface Moment {
  fighting: boolean;
  map?: number;
}

/** A fight brings up its own screen and takes it away again. A tapped tab holds until the next fight or room. */
export function pickTab(now: Moment, tapped?: { tab: Tab; at: Moment }): Tab {
  if (tapped && tapped.at.fighting === now.fighting && (now.fighting || tapped.tab === "magic" || tapped.at.map === now.map))
    return tapped.tab === "battle" && !now.fighting ? "map" : tapped.tab;
  return now.fighting ? "battle" : "map";
}
