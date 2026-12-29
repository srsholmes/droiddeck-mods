import type { Status, Unit } from "../protocol.ts";

/** One thing about to happen: a unit's turn or a spell landing. `ticks` from now; 0 is now. */
export type Coming = { kind: "turn"; slot: number; ticks: number } | { kind: "spell"; slot: number; ticks: number };

const FULL = 100;
const HIGHEST = 254;
/** The clock stands still for these. */
const FROZEN: readonly Status[] = ["crystal", "chest", "stone", "stop", "sleep", "jumping"];

export const has = (unit: Pick<Unit, "status">, ...any: Status[]) => any.some((s) => unit.status.includes(s));
export const standing = (unit: Unit) => unit.hp > 0 && !has(unit, "ko", "crystal", "chest", "stone");

/** What a unit's clock gains in one tick. */
export function gain(unit: Unit): number {
  if (has(unit, "slow")) return Math.floor(unit.speed / 2);
  if (has(unit, "haste")) return unit.speed + Math.floor(unit.speed / 2);
  return unit.speed;
}

/**
 * The next `count` things to happen, by the game's own clock (FFT_enhanced.exe 1.5.2, routine at +0x30F030):
 * a tick first counts spells down, then adds speed to every clock, then whoever has the most, 100 or more, acts,
 * the lower place first when equal. A unit the game marked acts before anyone. A forecast: it takes everyone to move and act, which leaves the clock's rest, 60 at most.
 */
export function coming(units: readonly Unit[], acting: number | undefined, count: number): Coming[] {
  const list: Coming[] = [];
  const clocks = units.filter((u) => u.hp > 0 && !has(u, "ko", ...FROZEN)).map((u) => ({ slot: u.slot, ct: u.ct, gain: gain(u), next: u.next === true }));
  const spells = units.filter((u) => u.casting && u.hp > 0 && !has(u, "ko", "stop", "stone", "sleep")).map((u) => ({ slot: u.slot, left: u.casting!.ticks }));
  if (acting !== undefined && units.some((u) => u.slot === acting)) list.push({ kind: "turn", slot: acting, ticks: 0 });

  for (let ticks = 0; ticks <= 200 && list.length < count; ticks++) {
    if (ticks > 0) {
      for (const s of [...spells].sort((a, b) => a.slot - b.slot)) if (--s.left === 0) list.push({ kind: "spell", slot: s.slot, ticks });
      for (const c of clocks) c.ct = Math.min(HIGHEST, c.ct + c.gain);
    }
    for (;;) {
      const next = clocks
        .filter((c) => (c.ct >= FULL || c.next) && !(ticks === 0 && c.slot === acting))
        .sort((a, b) => Number(b.next) - Number(a.next) || b.ct - a.ct || a.slot - b.slot)[0];
      if (!next) break;
      list.push({ kind: "turn", slot: next.slot, ticks });
      next.ct = Math.max(0, Math.min(60, next.ct - FULL));
      next.next = false;
    }
  }
  return list.slice(0, count);
}
