export type TabKey = "cult" | "flock" | "crusade" | "setup";

export interface Choice {
  tab: TabKey;
  /** The tab at home, to go back to after a crusade. */
  home: "cult" | "flock";
  crusading: boolean;
}

export const START: Choice = { tab: "cult", home: "cult", crusading: false };

/** The player tapped a tab. */
export const tapped = (now: Choice, tab: TabKey): Choice => ({ ...now, tab, home: tab === "cult" || tab === "flock" ? tab : now.home });

/**
 * A crusade began or ended. The page turns to it once, and back once; in between the player's taps count. Whoever reads
 * Setup is left alone, and so is whoever switched `follow` off.
 */
export function moved(now: Choice, crusading: boolean, follow = true): Choice {
  if (now.crusading === crusading) return now;
  const tab = !follow || now.tab === "setup" ? now.tab : crusading ? "crusade" : now.tab === "crusade" ? now.home : now.tab;
  return { ...now, tab, crusading };
}
