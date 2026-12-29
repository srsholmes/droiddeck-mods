import { type Blip, distance, type Group, type Spot } from "@mods/gta-de";
import { ICONS } from "../data/icons.ts";

const CONTACT = 5;
export const isShop = (b: Blip) => !b.waypoint && !!ICONS[b.icon]?.shop;

/** During a mission the game itself hides the people who give missions. */
export const shown = (list: readonly Blip[], mission: boolean) => list.filter((b) => !(mission && b.kind === CONTACT));

/** The collectibles to draw: those asked for. During a mission the game hides the rampages, though they stay in its list. */
export const drawn = (groups: readonly Group[], asked: { packages: boolean; rampages: boolean }, mission: boolean) =>
  groups.filter((g) => (g.kind === "packages" && asked.packages) || (g.kind === "rampages" && asked.rampages && !mission));

/** The marker the player tapped. The game gives a freed id to the next marker, so its looks are kept too. */
export interface Tapped {
  id: number;
  icon: number;
  kind: number;
  mission: boolean;
}
/** A tap picks a marker, a second one lets it go. */
export const tap = (before: Tapped | undefined, { id, icon, kind }: Blip, mission: boolean): Tapped | undefined =>
  before?.id === id ? undefined : { id, icon, kind, mission };

/** The tap as long as it still means something: not when its marker is gone, or a mission began or ended. */
export const stillTapped = (t: Tapped | undefined, list: readonly Blip[], mission: boolean): Tapped | undefined =>
  t && t.mission === mission && list.some((b) => b.id === t.id && b.icon === t.icon && b.kind === t.kind) ? t : undefined;

/** Where to go: the player's waypoint, else the marker they tapped, else the nearest one that is not a shop. */
export function pickTarget(list: readonly Blip[], me: Spot, tapped?: number): Blip | undefined {
  const chosen = list.find((b) => b.waypoint) ?? list.find((b) => b.id === tapped);
  if (chosen) return chosen;
  return list.filter((b) => !isShop(b)).sort((a, b) => distance(me, a) - distance(me, b))[0];
}

export function nameOf(b: Blip, mission: boolean): string {
  if (b.waypoint) return "Waypoint";
  return ICONS[b.icon]?.name ?? (mission ? "Mission target" : "Marker");
}
