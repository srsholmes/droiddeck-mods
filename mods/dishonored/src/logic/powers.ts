import type { TopicData } from "@mods/kit";
import { POWERS } from "../data/powers.ts";
import type { protocol } from "../protocol.ts";
import { powerName, powerText, type Words } from "./words.ts";

type Told = TopicData<typeof protocol, "powers">["list"][number];
export interface Power extends Told {
  name: string;
  picture: string;
}

/** The game's powers in the order of its journal. Only those the game has told about. */
export function powers(list: readonly Told[], words: Words | undefined): Power[] {
  return POWERS.flatMap((p) => {
    const told = list.find((t) => t.id === p.id);
    return told ? [{ ...told, name: powerName(words, p.id) ?? p.name, picture: p.picture }] : [];
  });
}

/** The one that shows before anything is tapped: the first that is learnt. */
export const firstPower = (all: readonly Power[]) => all.find((p) => p.level > 0) ?? all[0];

export interface Level {
  title: string;
  /** What it does, in the game's words. */
  text?: string | undefined;
  /** Runes to learn it. */
  cost?: number | undefined;
}
const ROMAN = ["", "I", "II"];
/** What the power does now, and what the next level would do. */
export function levels(p: Told, words: Words | undefined): { now?: Level; next?: Level } {
  const at = (n: number): Level => ({ title: `Level ${ROMAN[n]}`, text: powerText(words, p.id, n) });
  return { ...(p.level > 0 && { now: at(p.level) }), ...(p.level < 2 && { next: { ...at(p.level + 1), cost: p.cost } }) };
}
