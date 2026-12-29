import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";

export interface Slot {
  type: number;
  level: number;
}

/** One entry per shard slot, empty ones last; undefined when nothing is known about shards. */
export function slotsOf(ori: TopicData<typeof protocol, "ori">): (Slot | undefined)[] | undefined {
  if (!ori.shards && ori.slots === undefined) return undefined;
  const worn = (ori.shards ?? []).map(([type, level]) => ({ type, level }));
  return Array.from({ length: Math.max(worn.length, ori.slots ?? 0) }, (_, i) => worn[i]);
}
