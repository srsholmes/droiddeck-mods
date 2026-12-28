import type { TopicData } from "@mods/kit";
import { kindOf, pickups } from "../data/kinds.ts";
import type { protocol } from "../protocol.ts";
import { inside, type Shape } from "./geometry.ts";

type IconMessage = TopicData<typeof protocol, "icons">["list"][number];

const TAKEN = 1;
const SECRET = 2;
const REVEALED = 4;
const HAS_STATE = 8;
const HAS_CONDITION = 16;

export interface MapIcon {
  kind: number;
  x: number;
  y: number;
  taken: boolean;
  /** Something to pick up that the game keeps track of. */
  pickup: boolean;
  /** The game's own map shows it now. */
  known: boolean;
  /** A secret, and nothing says that it is out. */
  secret: boolean;
}

/** Kinds that the game's map already shows in rooms the player has only seen from next door. */
const EARLY = new Set([0, 2, 4, 8, 9, 10, 13, 15, 40, 41, 42, 43, 60]);

/**
 * The game's own rule for its map, read from its code: an icon is there when it was revealed, or its room was visited
 * and it is not a secret (or the secret is out), or it is of an early kind and its room is discovered. What hangs on a
 * condition we do not read, and what lies outside every room, stays hidden: the page may show less than the game's map,
 * never more.
 */
export function readIcons(list: IconMessage[], rooms: Shape[], seen: string): MapIcon[] {
  return list.flatMap(([kind, x, y, flags]) => {
    if (!kindOf(kind)) return [];
    const taken = (flags & TAKEN) > 0;
    const room = rooms.findIndex((shape) => inside(shape, x, y));
    const state = room < 0 ? "0" : (seen[room] ?? "0");
    const open = !(flags & HAS_CONDITION) && (!(flags & SECRET) || taken || !(flags & HAS_STATE));
    const known = (flags & REVEALED) > 0 || (open && (state === "2" || (state === "1" && EARLY.has(kind) && !(flags & SECRET))));
    const secret = (flags & SECRET) > 0 && !(flags & (TAKEN | REVEALED));
    return { kind, x, y, taken, known, secret, pickup: (flags & HAS_STATE) > 0 && pickups.some((p) => p.kinds.includes(kind)) };
  });
}

/** Without hints: only what the game's own map shows for certain. */
export const withoutHints = (icons: MapIcon[]): MapIcon[] => icons.filter((i) => i.known && !i.secret);

export interface Left {
  /** Place in `pickups`. */
  row: number;
  left: number;
  /** How many of them the player's own map shows. */
  known: number;
}

/** What is still to be picked up here, only the rows with something left. */
export function leftHere(icons: MapIcon[]): Left[] {
  return pickups.flatMap((p, row) => {
    const rest = icons.filter((i) => i.pickup && !i.taken && p.kinds.includes(i.kind));
    return rest.length ? { row, left: rest.length, known: rest.filter((i) => i.known).length } : [];
  });
}

/** Which icons to draw. `row`: the kind that was tapped. `all`: the player asked for those not on the map too. */
export function shown(icons: MapIcon[], row: number | undefined, all: boolean): { icon: MapIcon; lit: boolean }[] {
  const kinds = row === undefined ? [] : pickups[row]!.kinds;
  return icons.flatMap((icon) => {
    const lit = kinds.includes(icon.kind) && icon.pickup && !icon.taken;
    if (icon.pickup && icon.taken) return [];
    return icon.known || (lit && all) ? { icon, lit } : [];
  });
}
