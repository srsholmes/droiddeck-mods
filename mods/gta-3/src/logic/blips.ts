import type { Blip } from "@mods/gta-de";
import { ICONS } from "../data/icons.ts";
import { metres, type Spot } from "./geo.ts";

const CONTACT = 5;
export const isShop = (b: Blip) => !b.waypoint && !!ICONS[b.icon]?.shop;

/** During a mission the game itself hides the people who give missions. */
export const shown = (list: readonly Blip[], mission: boolean) => list.filter((b) => !(mission && b.kind === CONTACT));

/** Where to go: the player's waypoint, else the marker they tapped, else the nearest one that is not a shop. */
export function pickTarget(list: readonly Blip[], me: Spot, tapped?: number): Blip | undefined {
  const chosen = list.find((b) => b.waypoint) ?? list.find((b) => b.id === tapped);
  if (chosen) return chosen;
  return list.filter((b) => !isShop(b)).sort((a, b) => metres(me, a) - metres(me, b))[0];
}

export function nameOf(b: Blip, mission: boolean): string {
  if (b.waypoint) return "Waypoint";
  return ICONS[b.icon]?.name ?? (mission ? "Mission target" : "Marker");
}
