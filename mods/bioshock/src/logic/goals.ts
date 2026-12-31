import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";

type Goal = TopicData<typeof protocol, "place">["goals"][number];

/** The goal to name when there is room for one: the one the game follows, or a part of it that it follows. */
export const nowOf = (goals: readonly Goal[]): Goal | undefined => goals.find((g) => g.active) ?? (goals.length === 1 ? goals[0] : undefined);

/** "2 of 5", for goals that count. */
export const countOf = ({ done, of }: Goal): string | undefined => (of !== undefined && of > 1 ? `${done ?? 0} of ${of}` : undefined);
