import type { Group } from "@mods/gta-de";

/** How many of a kind were found; undefined when the game's counter is not known. */
export const foundOf = (groups: readonly Group[] | undefined, kind: string): { found: number; total: number } | undefined => {
  const g = groups?.find((g) => g.kind === kind);
  return g?.found === undefined ? undefined : { found: g.found, total: g.total };
};
