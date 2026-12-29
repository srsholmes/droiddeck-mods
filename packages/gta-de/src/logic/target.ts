import type { Blip } from "../protocol.ts";
import { distance, type Spot } from "./geo.ts";

export interface Target extends Spot {
  why: "waypoint" | "spray" | "mission";
  blip: Blip;
}

/**
 * The one place the page points to: your waypoint, else the nearest of the game's plain dots, which it uses for the
 * next step of a mission. toSpray: with the police after you, the nearest spray shop comes first. That is advice, so
 * only when the player asked for it.
 */
export function target(blips: readonly Blip[], me: Spot, wanted: number | undefined, sprayIcon: number, toSpray = false): Target | undefined {
  const nearest = (why: Target["why"], fits: (b: Blip) => boolean) => {
    const blip = blips.filter(fits).sort((a, b) => distance(me, a) - distance(me, b))[0];
    return blip && { why, blip, x: blip.x, y: blip.y };
  };
  return (
    (toSpray && (wanted ?? 0) > 0 ? nearest("spray", (b) => b.icon === sprayIcon && !b.waypoint) : undefined) ??
    nearest("waypoint", (b) => !!b.waypoint) ??
    nearest("mission", (b) => b.icon === 0 && !b.waypoint)
  );
}
