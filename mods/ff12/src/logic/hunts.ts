import type { Hunt } from "../art/story.ts";
import { bit, bytes } from "./bits.ts";

export interface Quests {
  listed: string;
  first: number;
  stages: string;
}
export interface Entry {
  quest: number;
  title: string | undefined;
  /** What the journal says now. */
  page: string | undefined;
  /** The journal has nothing further to say about it. Whether the reward is paid by then differs, so it is not called done. */
  last: boolean;
}

/** Which page of the journal a stage is on. */
export const phase = (hunt: Hunt, stage: number): number => ((hunt.phases[Math.floor(stage / 5) >> 1] ?? 0) >> (4 * (Math.floor(stage / 5) & 1))) & 15;

/** The hunts the journal lists once they are accepted, which is its second page: the ones under way first. */
export function journal(hunts: readonly Hunt[], quests: Quests | undefined): Entry[] {
  if (!quests) return [];
  const [listed, stages] = [bytes(quests.listed), bytes(quests.stages)];
  const entries = hunts.flatMap((h): Entry[] => {
    const stage = stages[h.quest - quests.first];
    if (stage === undefined || !bit(listed, h.quest)) return [];
    const now = phase(h, stage);
    if (now < 2) return [];
    return [
      {
        quest: h.quest,
        title: h.title,
        // its line breaks are made for the game's wide page, here they leave lines of one word
        page: h.pages[now - 1]?.replace(/\s*\n\s*/g, " "),
        last: now >= lastPhase(h),
      },
    ];
  });
  return [...entries.filter((e) => !e.last), ...entries.filter((e) => e.last)];
}
const lastPhase = (h: Hunt): number => Math.max(...[...h.phases].flatMap((b) => [b & 15, b >> 4]));
