import type { Status } from "@mods/gta-de";
import { WEAPONS } from "../data/weapons.ts";

/** A car burns below 250 and is new at 1000, so 250 is empty. */
export const carPercent = (health: number) => Math.round(Math.max(0, Math.min(1, (health - 250) / 750)) * 100);

export interface Held {
  name: string;
  file: string;
  /** "27 | 183", "12", or nothing for fists. */
  ammo?: string;
}
/** The weapon in the hand. Unknown numbers give nothing rather than a guess. */
export function held(s: Status): Held | undefined {
  if (s.slot === undefined) return undefined;
  const w = s.weapons?.find((w) => w.slot === s.slot);
  const known = WEAPONS[w?.type ?? -1];
  if (!w || !known) return undefined;
  const { name, file, ammo } = known;
  if (!ammo || w.total === undefined) return { name, file };
  const said = (n: number) => (ammo === "tenths" ? Math.floor(n / 10) : n);
  if (ammo === "count" || w.clip === undefined || w.clip > w.total) return { name, file, ammo: `${said(w.total)}` };
  return { name, file, ammo: `${said(w.clip)} | ${said(w.total - w.clip)}` };
}
