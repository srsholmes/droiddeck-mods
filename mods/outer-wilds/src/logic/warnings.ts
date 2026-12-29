import type { Ship, Suit } from "../protocol.ts";

export interface Warning {
  text: string;
  /** Pulses. Only for what kills within a minute. */
  urgent: boolean;
}

// The game's own limits for its helmet warnings: oxygen 180 and 60 seconds, health 40 and 15 of 100, jetpack fuel 15 of 100.
const LOW_OXYGEN = 180;
const LAST_OXYGEN = 60;
const LOW_HEALTH = 0.4;
const LOW_FUEL = 0.15;
const LOW_SHIP = 0.15;

/** The one thing to know now, the most dangerous first. */
export function warning(suit: Suit | undefined, ship: Ship | undefined): Warning | undefined {
  const say = (text: string, urgent = false): Warning => ({ text, urgent });
  const left = suit?.wearing && !suit.refilling ? suit.oxygenSeconds : undefined;
  if (left !== undefined && left < LAST_OXYGEN) return say("Oxygen!", true);
  if (ship?.reactor && ship.state === "ok") return say("Reactor failing", ship.aboard);
  if (suit?.wearing && suit.leak) return say("Suit leaking", true);
  if (left !== undefined && left < LOW_OXYGEN) return say("Oxygen low");
  if (suit?.health !== undefined && suit.health < LOW_HEALTH) return say("Health low");
  if (suit?.wearing && !suit.refilling && suit.fuel !== undefined && suit.fuel < LOW_FUEL) return say("Jet fuel low");
  if (ship?.state === "lost") return say("Ship lost");
  if (ship && ship.damaged.length > 0) return say("Ship damaged");
  if (ship && ((ship.fuel ?? 1) < LOW_SHIP || (ship.oxygen ?? 1) < LOW_SHIP)) return say("Ship tanks low");
  return undefined;
}

/** 312 to "5:12", 3700 to "1:01:40". */
export function clock(seconds: number): string {
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, Math.floor(seconds) % 60];
  const two = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}
