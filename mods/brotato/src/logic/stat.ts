import type { Stats } from "./offer.ts";

export type Stat = Stats["primary"][number];

/** Evolution has two sides and the game writes both without a sign: above 0 is meca, below is mutant. */
export function shown({ key, value }: Pick<Stat, "key" | "value">): { text: string; colour: string | undefined } {
  if (value === undefined) return { text: "?", colour: "rgb(var(--muted))" };
  if (key === "stat_evolution" && value !== 0) return { text: String(Math.abs(value)), colour: value > 0 ? "#93a4ff" : "#8fdc4e" };
  if (key === "stat_curse" && value > 0) return { text: String(value), colour: "#d98bff" };
  return { text: String(value), colour: value === 0 ? undefined : value > 0 ? "rgb(var(--good))" : "rgb(var(--danger))" };
}

/** Of the long list, only what is not as it was at the start of a run. */
export const changed = (list: Stats["secondary"]) => list.filter((stat) => stat.value !== 0);
