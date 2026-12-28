import type { Time } from "../protocol.ts";

/** Seconds of one of the clock's 16 parts, and of a whole day. */
export const SEGMENT = 30;
export const DAY = 480;

/** 70 -> "1:10" */
export function minutes(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** 576 -> "1.2 days", 200 -> "3 min" */
export function howLong(seconds: number): string {
  if (seconds < DAY) return `${Math.max(1, Math.round(seconds / 60))} min`;
  const days = seconds / DAY;
  return `${days < 10 ? days.toFixed(1).replace(/\.0$/, "") : Math.round(days)} ${days.toFixed(1) === "1.0" ? "day" : "days"}`;
}

/** What comes next and when. Under the ground there is no dawn to wait for, so nothing is promised. */
export function nextUp(time: Time): { label: string; seconds: number } | undefined {
  if (time.left === undefined || (time.place && time.place !== "surface")) return undefined;
  // With all 16 parts the same, the count runs out and the same phase starts again.
  if ({ day: time.daySegs, dusk: time.duskSegs, night: time.nightSegs }[time.phase ?? "day"] === 16) return undefined;
  if (time.phase === "day") return time.duskSegs === 0 ? { label: "Night in", seconds: time.left } : { label: "Dusk in", seconds: time.left };
  if (time.phase === "dusk") return time.nightSegs === 0 ? undefined : { label: "Night in", seconds: time.left };
  if (time.phase === "night") return { label: "Dawn in", seconds: time.left };
  return undefined;
}

/** Seconds of light left before full night. Undefined at night, under the ground, or when unknown. */
export function untilNight(time: Time): number | undefined {
  if (time.left === undefined || time.nightSegs === 0 || (time.place && time.place !== "surface")) return undefined;
  if (time.phase === "day") return time.duskSegs === undefined ? undefined : time.left + time.duskSegs * SEGMENT;
  return time.phase === "dusk" ? time.left : undefined;
}

/** The colour of each of the 16 parts, or undefined when the clock is not known. */
export function segments(time: Time): ("day" | "dusk" | "night")[] | undefined {
  const { daySegs, duskSegs, nightSegs } = time;
  if (daySegs === undefined || duskSegs === undefined || nightSegs === undefined || daySegs + duskSegs + nightSegs !== 16) return undefined;
  return [...Array(daySegs).fill("day"), ...Array(duskSegs).fill("dusk"), ...Array(nightSegs).fill("night")];
}

const MOON: Record<string, string> = { new: "New moon", quarter: "Quarter moon", half: "Half moon", threequarter: "Three-quarter moon", full: "Full moon" };
export const moonName = (moon: string | undefined) => (moon ? MOON[moon] : undefined);
