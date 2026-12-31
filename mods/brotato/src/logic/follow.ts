export type Tab = "shop" | "stats" | "build" | "setup";
export type Phase = "wave" | "choice" | "shop";
/** What the player picked by hand, and in which part of the run. */
export interface Picked {
  tab: Tab;
  phase: Phase | undefined;
}

/** A tab picked by hand stays until the run moves on, and is forgotten then. Setup stays until the player leaves it. */
export const still = (phase: Phase | undefined, picked: Picked | undefined): Picked | undefined =>
  picked && (picked.tab === "setup" || picked.phase === phase) ? picked : undefined;

/** Without a pick the page follows the game: the shop when there is something to choose, the stats while fighting. */
export const tabFor = (phase: Phase | undefined, picked: Picked | undefined): Tab => picked?.tab ?? (phase === "wave" ? "stats" : "shop");
