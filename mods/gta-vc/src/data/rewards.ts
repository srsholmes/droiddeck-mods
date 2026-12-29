/**
 * What ten more hidden packages bring, in our words. From public guides that agree with each other (gtabase.com,
 * igrandtheftauto.com, wikigta.org), not yet seen in the game.
 */
const REWARDS: readonly [at: number, what: string, where: string][] = [
  [10, "Body armour", "at your safehouses"],
  [20, "Chainsaw", "at your safehouses"],
  [30, "Python revolver", "at your safehouses"],
  [40, "Flamethrower", "at your safehouses"],
  [50, "Sniper rifle", "at your safehouses"],
  [60, "Minigun", "at your safehouses"],
  [70, "Rocket launcher", "at your safehouses"],
  [80, "Sea Sparrow", "on Starfish Island"],
  [90, "Rhino tank", "at Fort Baxter"],
  [100, "Hunter helicopter", "at Fort Baxter"],
];
export interface Reward {
  what: string;
  where: string;
  toGo: number;
}
/** The next one to come; undefined when all were found. */
export function nextReward(found: number): Reward | undefined {
  const next = REWARDS.find(([at]) => at > found);
  return next && { what: next[1], where: next[2], toGo: next[0] - found };
}
