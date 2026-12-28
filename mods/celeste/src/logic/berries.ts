import type { Chapter, Found } from "../protocol.ts";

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
