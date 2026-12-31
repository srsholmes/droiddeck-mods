import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";

export type Thought = TopicData<typeof protocol, "thoughts">["list"][number];

const ORDER = { ready: 0, cooking: 1, fixed: 2, known: 3 };

/** What is finishing first, then what works already, then what waits for a place. */
export const sortThoughts = (list: readonly Thought[]) =>
  [...list].sort((a, b) => ORDER[a.state] - ORDER[b.state] || (a.state === "cooking" ? (a.left ?? Infinity) - (b.left ?? Infinity) || 0 : 0));

/** How far a thought is, 0 to 1. Undefined when that is not known. */
export function progress({ state, left, total }: Thought): number | undefined {
  if (state !== "cooking" || left === undefined || !total) return undefined;
  return Math.min(1, Math.max(0, 1 - left / total));
}
