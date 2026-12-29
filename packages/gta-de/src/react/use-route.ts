import { useRef } from "react";
import type { Pose, Spot } from "../logic/geo.ts";
import { distance } from "../logic/geo.ts";
import { findRoute, follow, type Route } from "../logic/route.ts";
import { useAssets } from "./assets.tsx";

/** A goal that moved less than this is the same one: markers on people and cars wander. */
const SAME = 15;

/** The way by road from you to the goal. Searched again only when you leave it or the goal changes. */
export function useRoute(me: (Pose & { z?: number }) | undefined, goal: Spot | undefined): Route | undefined {
  const { roads } = useAssets();
  const known = useRef<{ roads: unknown; goal: Spot; me: Spot; route: Route | undefined } | undefined>(undefined);
  if (!roads || !me || !goal) {
    known.current = undefined;
    return undefined;
  }
  const k = known.current;
  const same = k && k.roads === roads && distance(k.goal, goal) < SAME;
  if (same && k.me.x === me.x && k.me.y === me.y) return k.route;
  const route = (same && k.route && follow(k.route, me, goal)) || findRoute(roads, me, goal);
  known.current = { roads, goal: same && k.route ? k.goal : goal, me: { x: me.x, y: me.y }, route };
  return route;
}
