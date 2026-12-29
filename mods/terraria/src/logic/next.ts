import { BOSSES, BRAIN, type Boss } from "../data/bosses.ts";
import type { Bag, Bosses, Me } from "../protocol.ts";
import { healing } from "./bag.ts";

export interface BossView {
  boss: Boss;
  state: "beaten" | "met" | "ahead";
  /** False: nothing about it may be shown but the numbers. */
  known: boolean;
}

/** Every boss in order, with what may be shown of it. */
export function bossList(bosses: Bosses, showAhead: boolean): BossView[] {
  return BOSSES.map((boss) => {
    const state = bosses.beaten.includes(boss.id) ? "beaten" : bosses.met.includes(boss.id) ? "met" : "ahead";
    return { boss: boss.id === "evil" && bosses.crimson ? BRAIN : boss, state, known: state !== "ahead" || showAhead };
  });
}

/** The first one not beaten that this world allows. Undefined: all of them are done. */
export function nextBoss(list: readonly BossView[], hard: boolean): BossView | undefined {
  return list.find((b) => b.state !== "beaten" && (hard || !b.boss.hard));
}

export interface Check {
  label: string;
  have: number;
  want: number;
  ok: boolean;
}
const HEALS = 5;
const AMMO = 200;

/** The player's numbers against ours. A number the game has not sent is left out. */
export function readiness(boss: Boss, me: Me | undefined, bag: Bag | undefined): Check[] {
  const checks: Check[] = [];
  const add = (label: string, have: number, want: number) => checks.push({ label, have, want, ok: have >= want });
  if (me) {
    add("Most life", me.lifeMax, boss.life);
    add("Defence", me.defense, boss.defense);
  }
  if (bag) {
    add(
      "Healing",
      healing(bag).reduce((sum, s) => sum + s.c, 0),
      HEALS,
    );
    const shooters = bag.slots.filter((s) => s.s <= 9 && s.ammo);
    if (shooters.length) add("Ammo", Math.max(...shooters.map((s) => s.ammo!.c)), AMMO);
  }
  return checks;
}
