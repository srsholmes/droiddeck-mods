import type { Blip, Find, Target } from "@mods/gta-de";
import { ICONS, picture } from "../data/blips.ts";
import { KINDS } from "../data/hunt.ts";

const GOLD = "#e0a934";
const RED = "#a33a2a";
const BLUE = "#4f8b96";

/** A plain dot: gold for a place, blue for a person, red for a vehicle or a thing. */
const dot = (kind: number) => (kind === 2 ? BLUE : kind === 1 || kind === 3 ? RED : GOLD);

export const marker = (b: Blip) => ({
  x: b.x,
  y: b.y,
  icon: ICONS[b.icon]?.art && picture(ICONS[b.icon]!.art!),
  letter: ICONS[b.icon]?.art && ICONS[b.icon]!.name[0],
  colour: dot(b.kind),
});
export const findMarker = (f: Pick<Find, "x" | "y" | "kind">) => ({ x: f.x, y: f.y, small: true, colour: KINDS[f.kind]?.colour ?? GOLD });
export const targetColour = (t: Target) => (t.why === "spray" ? "#7fc4cc" : GOLD);
export const targetName = (t: Target) => (t.why === "waypoint" ? "Your waypoint" : t.why === "spray" ? "Nearest Pay 'n' Spray" : "Marked place");
