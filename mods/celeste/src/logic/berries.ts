import type { Chapter, Found, Journal } from "../protocol.ts";

export type Berry = Chapter["sections"][number]["berries"][number];
export interface SectionView {
  name: string;
  berries: { berry: Berry; found: boolean }[];
  found: number;
  /** You have been in this section, so its name is no secret. */
  known: boolean;
}

export function sections(chapter: Chapter, found: Found | undefined, seen: ReadonlySet<string>, all: boolean): SectionView[] {
  const have = new Set(found?.berries);
  return chapter.sections
    .map((s, i) => {
      const berries = s.berries.map((berry) => ({ berry, found: have.has(berry.id) }));
      return {
        name: s.name ?? (i === 0 ? "Start" : `Part ${i + 1}`),
        berries,
        found: berries.filter((b) => b.found).length,
        known: all || i === 0 || (s.room !== undefined && seen.has(s.room)) || berries.some((b) => b.found),
      };
    })
    .filter((s) => s.berries.length > 0);
}

export function count(chapter: Chapter, found: Found | undefined) {
  const have = new Set(found?.berries);
  const all = chapter.sections.flatMap((s) => s.berries);
  return { found: all.filter((b) => have.has(b.id)).length, total: all.length };
}

/** What you found, by the sections you have been in. A section without any berry is there too: its absence would tell. */
export function mine(chapter: Chapter, found: Found | undefined, seen: ReadonlySet<string>) {
  const have = new Set(found?.berries);
  return chapter.sections.flatMap((s, i) => {
    const berries = s.berries.filter((b) => have.has(b.id));
    const been = i === 0 || (s.room !== undefined && seen.has(s.room)) || berries.length > 0;
    return been ? [{ name: s.name ?? (i === 0 ? "Start" : `Part ${i + 1}`), berries }] : [];
  });
}

/** The game itself tells a chapter's total, in its journal and on its chapter card, once the A-side is finished. */
export const totalKnown = (journal: Journal | undefined, chapter: Pick<Chapter, "id" | "side">) =>
  chapter.side === 0 && journal?.chapters.find((c) => c.id === chapter.id)?.done[0] === true;
