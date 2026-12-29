import type { Score, Table } from "../protocol.ts";
import { number } from "./number.ts";

export interface Verdict {
  /** beats: the blind is won for certain. chance: only with luck. short: not even then. */
  kind: "beats" | "chance" | "short";
  text: string;
  /** Share of the blind's score: now, and after this hand without and with luck. 0 to 1. */
  now: number;
  low: number;
  high: number;
}

/** What the hand means for the blind you play. Undefined when either side is unknown. */
export function verdict(score: Pick<Score, "have" | "low" | "high" | "endless" | "hook" | "unseen">, table: Pick<Table, "have" | "need">): Verdict | undefined {
  const need = table.need;
  const have = score.have ?? table.have ?? 0;
  const high = score.endless ? Infinity : score.high;
  const low = score.low ?? (score.endless ? Infinity : undefined);
  if (!need || low === undefined || high === undefined) return undefined;
  const share = (x: number) => Math.min(1, Math.max(0, x / need));
  const shares = { now: share(have), low: share(have + low), high: share(have + high) };
  // The count is no promise while cards may still change it, see `caution`.
  const sure = !score.hook && !score.unseen;
  if (have + low >= need)
    return { kind: sure ? "beats" : "chance", text: `${sure ? "Beats the blind" : "Beats it as counted"}, ${number(have + low - need)} over`, ...shares };
  if (have + high >= need) return { kind: "chance", text: `Wins with luck, ${number(need - have - low)} short without`, ...shares };
  return { kind: "short", text: `${number(need - have - high)} short of the blind`, ...shares };
}

/** What the number leaves out, in one line. */
export function caution(score: Pick<Score, "hook" | "unseen" | "low" | "high">): string | undefined {
  if (score.hook) return "The Hook throws away 2 cards you hold first. If they count, it is less.";
  if (score.unseen) return "Face-down cards you hold are not counted.";
  if (score.low !== score.high) return "Lowest to highest, by luck.";
  return undefined;
}
