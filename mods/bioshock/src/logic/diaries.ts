import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";

export type Diary = TopicData<typeof protocol, "diaries">["list"][number];

/** What was found last comes first, each only once. */
export const shelfOf = (list: readonly Diary[], kind: Diary["kind"]): Diary[] =>
  list.filter((d, i) => d.kind === kind && list.findIndex((e) => e.id === d.id) === i).reverse();

/** The game keeps a diary in pieces, one for each time its text changes on the screen. Told apart by U+2029. */
export const paragraphs = (text: string): string[] =>
  text
    .split("\u2029")
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);
