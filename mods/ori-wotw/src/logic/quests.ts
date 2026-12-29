import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";

export type Quest = TopicData<typeof protocol, "quests">["list"][number];

/** The followed one first, then the main story, side quests and rumours. */
export const inOrder = (list: Quest[]): Quest[] => [...list].sort((a, b) => Number(b.followed ?? false) - Number(a.followed ?? false) || a.kind - b.kind);

export const kindWord = (q: Quest) => (q.followed ? "Following" : (["Main quest", "Side quest", "Rumour"] as const)[q.kind]);
