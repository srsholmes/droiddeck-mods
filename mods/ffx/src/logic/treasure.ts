import type { TopicData } from "@mods/kit";
import type { Tables } from "../art/tables.ts";
import type { protocol } from "../protocol.ts";

type Chests = TopicData<typeof protocol, "chests">["list"];

export interface Treasure {
  x: number;
  z: number;
  text: string;
  icon?: number;
  got: boolean;
  /** Something was taken here, and the script knows of more: it may be other contents of the same chest, or another go. */
  some?: true;
  /** Somebody gives it to you; it does not lie in a chest. */
  person: boolean;
}

/** What may be told without hints: what you took, and nothing of what may be left. */
export const taken = (treasures: Treasure[]): Treasure[] => treasures.filter((t) => t.got).map(({ some: _, ...t }) => t);

/** What to draw for the area's treasures: those still there first, the ones in the dark not at all. */
export function listTreasures(chests: Chests, tables: Tables | undefined, shown: (p: { x: number; z: number }) => boolean): Treasure[] {
  return chests
    .filter(shown)
    .map(({ x, z, kind, holds }) => {
      const open = holds.filter((h) => h.got);
      const prizes = (open.length ? open : holds).map((h) => (h.oneOf ? undefined : tables?.prize(h.id)));
      const first = prizes[0];
      /* which of several it will be depends on the story, so none is promised */
      const unsure = !open.length && holds.length > 1;
      return {
        x,
        z,
        text: (!unsure && first?.text) || (kind === "person" ? "A gift" : "Treasure"),
        ...(!unsure && first?.icon !== undefined && { icon: first.icon }),
        got: open.length > 0,
        ...(open.length > 0 && open.length < holds.length && { some: true as const }),
        person: kind === "person",
      };
    })
    .sort((a, b) => Number(a.got) - Number(b.got));
}
