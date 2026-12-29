import type { TopicData } from "@mods/kit";
import { kindOf, pickups, WELL } from "../data/kinds.ts";
import type { protocol } from "../protocol.ts";

type IconMessage = TopicData<typeof protocol, "icons">["areas"][number]["list"][number];
type Lit = TopicData<typeof protocol, "have">["wells"][number]["at"];

const TAKEN = 1;
const SHOWN = 2;
/** A well's icon and the well itself are at most this far apart, in game units. */
const SAME_WELL = 6;

export interface MapIcon {
  kind: number;
  x: number;
  y: number;
  /** Something to pick up. */
  pickup: boolean;
  taken: boolean;
  /** The game's own map shows it now. */
  known: boolean;
  /** A spirit well Ori has not lit. */
  dark?: boolean;
}

/** From tenths to game units; kinds we do not know are left out. */
export function readIcons(list: IconMessage[]): MapIcon[] {
  return list.flatMap(([kind, x, y, flags]) =>
    kindOf(kind) ? [{ kind, x: x / 10, y: y / 10, taken: (flags & TAKEN) > 0, known: (flags & SHOWN) > 0, pickup: pickups.some((p) => p.kind === kind) }] : [],
  );
}

/** The wells Ori has lit are always on the map; the others only when the game's map shows them, and dark. */
export function withWells(icons: MapIcon[], lit: Lit[]): MapIcon[] {
  const wells = lit.map(([x, y]): MapIcon => ({ kind: WELL, x: x / 10, y: y / 10, pickup: false, taken: false, known: true }));
  const rest = icons.flatMap((i) => {
    if (i.kind !== WELL) return [i];
    return wells.some((w) => Math.hypot(w.x - i.x, w.y - i.y) < SAME_WELL) ? [] : [{ ...i, dark: true }];
  });
  return [...rest, ...wells];
}

/** Without hints: only what the game's own map shows now. */
export const withoutHints = (icons: MapIcon[]): MapIcon[] => icons.filter((i) => i.known);

export interface Left {
  kind: number;
  many: string;
  left: number;
  /** How many of them the player's own map shows. */
  known: number;
}

/** What is still to be picked up, only the kinds with something left. */
export function leftHere(icons: MapIcon[]): Left[] {
  return pickups.flatMap(({ kind, many }) => {
    const rest = icons.filter((i) => i.kind === kind && !i.taken);
    return rest.length ? { kind, many, left: rest.length, known: rest.filter((i) => i.known).length } : [];
  });
}

/** Which icons to draw. `chosen`: the kind that was tapped. `all`: the player asked for those not on the map too. */
export function shown(icons: MapIcon[], chosen: number | undefined, all: boolean): { icon: MapIcon; lit: boolean }[] {
  return icons.flatMap((icon) => {
    if (icon.pickup && icon.taken) return [];
    const lit = icon.kind === chosen;
    return icon.known || (lit && all) ? { icon, lit } : [];
  });
}
