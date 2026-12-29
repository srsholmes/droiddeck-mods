import { AMMO, type Ammo } from "../protocol.ts";
import { AMMO_INFO } from "../data/ammo.ts";

/** One pass of our loop in the game: everything printed between "ddc_begin" or "ddc_here" and "ddc_end". */
export interface Reading {
  /** The cheap pass, "ddc_here": only map and position were asked for, so nothing else is missing. */
  here?: true;
  map?: string;
  at?: [number, number, number];
  health?: number;
  suit?: boolean;
  clip?: number;
  type?: Ammo;
  altType?: Ammo;
  reloading?: boolean;
  stock: Partial<Record<Ammo, number>>;
}

const SECTIONS = new Set(["(localplayer)", "(localteam)", "(playerresource)", "(localplayerweapon)"]);
const FIELD = /^([\w.]+)(?:\[(\d+)\])? (integer|float|bool|vector|short) \(([^)]*)\)$/;
const byIndex = new Map(AMMO.map((a) => [AMMO_INFO[a].index, a]));

/**
 * Reads console.log piece by piece. Only the fields below are kept: "status" also prints the player's name
 * and Steam id, and those lines are dropped here, unread.
 */
export class ConsoleReader {
  private rest = "";
  private current: Reading | null = null;
  private section = "";
  /** The game printed a reading of ours at least once. */
  loop = false;

  constructor(private readonly onReading: (r: Reading) => void) {}

  push(text: string) {
    const lines = (this.rest + text).split("\n");
    this.rest = (lines.pop() ?? "").slice(-4096);
    for (const line of lines) this.line(line.trim());
  }

  private line(line: string) {
    const here = line.startsWith("ddc_here");
    if (here || line.startsWith("ddc_begin")) {
      this.loop = true;
      this.current = here ? { here, stock: {} } : { stock: {} };
      this.section = "";
      return;
    }
    const r = this.current;
    if (!r) return;
    if (line.startsWith("ddc_end")) {
      this.current = null;
      this.onReading(r);
    } else if (SECTIONS.has(line)) this.section = line;
    else if (line.startsWith("map ")) {
      const [, map, ...at] = /^map\s*:\s*(\S+)(?:\s+at:\s*(-?\d+) x, (-?\d+) y, (-?\d+) z)?/.exec(line) ?? [];
      if (map) r.map = map.toLowerCase();
      if (at.every(Boolean) && at.length === 3) r.at = at.map(Number) as Reading["at"];
    } else this.field(r, line);
  }

  private field(r: Reading, line: string) {
    const m = FIELD.exec(line);
    if (!m) return;
    const [, name = "", index, type, value = ""] = m;
    const n = Number(value);
    const whole = type === "integer" || type === "short" ? n : Number.NaN;
    if (this.section === "(localplayer)") {
      if (name === "m_iHealth" && whole >= 0) r.health = whole;
      else if (name === "m_iHealth" && whole < 0) r.health = 0;
      else if (name === "m_Local.m_bWearingSuit") r.suit = value === "true";
      else if (name === "m_iAmmo" && whole >= 0) {
        const ammo = byIndex.get(Number(index));
        if (ammo) r.stock[ammo] = whole;
      }
    } else if (this.section === "(localplayerweapon)") {
      if (name === "m_iClip1" && whole >= 0) r.clip = whole;
      else if (name === "m_iPrimaryAmmoType") r.type = byIndex.get(whole);
      else if (name === "m_iSecondaryAmmoType") r.altType = byIndex.get(whole);
      else if (name === "m_bInReload") r.reloading = value === "true";
    }
  }
}
