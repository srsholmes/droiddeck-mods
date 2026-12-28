import type { Status } from "../protocol.ts";

export const dollars = (n: number) => `${n < 0 ? "-" : ""}$${Math.abs(n).toLocaleString("en-US")}`;

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const time = ({ h, m }: NonNullable<Status["clock"]>) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
export const day = (c: NonNullable<Status["clock"]>) => (c.day === undefined ? undefined : DAYS[c.day - 1]);

/** "17 / 103": what is in the clip and what comes after it. Undefined for a weapon without bullets. */
export function bullets(w: { clip?: number; total?: number }): { clip: number; rest: number } | undefined {
  if (!w.total) return undefined;
  const clip = Math.min(w.clip ?? 0, w.total);
  return { clip, rest: w.total - clip };
}
