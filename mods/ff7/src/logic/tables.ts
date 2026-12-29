import { Bytes, fromBase64 } from "./bytes.ts";

export interface Attack {
  mp: number;
  power: number;
  /** Bit per element. */
  elements: number;
  /** Aimed at the enemy, not at a friend. */
  hurts: boolean;
}
export interface Materia {
  /** AP needed for level 2, 3, ... */
  levels: number[];
  kind: "magic" | "all magic" | "summon" | "enemy skill" | "other";
  /** Attack number taught at each level; nothing where a level teaches none. */
  teaches: (number | undefined)[];
}
/** By the materia's type in kernel.bin. */
const KINDS: Record<number, Materia["kind"]> = { 7: "enemy skill", 9: "magic", 10: "all magic", 11: "summon" };
export interface Tables {
  attacks: Attack[];
  materia: Materia[];
}

const records = (b: Bytes, size: number) => Array.from({ length: Math.floor(b.length / size) }, (_, i) => b.slice(i * size, size));

/** Attack and materia tables from kernel.bin, as the game has them in memory. */
export function readTables(kernel: { attacks?: string; materia?: string }): Tables | undefined {
  if (!kernel.attacks || !kernel.materia) return undefined;
  const attacks = records(new Bytes(fromBase64(kernel.attacks)), 28).map((r) => ({
    mp: r.u16(4),
    power: r.u8(0x0f),
    elements: r.u16(0x18) === 0xffff ? 0 : r.u16(0x18),
    // 0x0C: who it may aim at. Bit 2 starts on the enemies.
    hurts: (r.u8(0x0c) & 2) !== 0,
  }));
  const materia = records(new Bytes(fromBase64(kernel.materia)), 20).map((r) => {
    const type = r.u8(0x0d) & 15;
    return {
      levels: [0, 2, 4, 6]
        .map((o) => r.u16(o))
        .filter((v) => v !== 0xffff)
        .map((v) => v * 100),
      kind: KINDS[type] ?? "other",
      teaches: [0, 1, 2, 3, 4, 5].map((k) => (r.u8(0x0e + k) === 0xff ? undefined : r.u8(0x0e + k))),
    };
  });
  return { attacks, materia };
}

const MASTERED = 0xffffff;
/** Attacks below this number are the spells of magic materia; summons follow. */
const SPELLS = 54;
/** The first of the 24 Enemy Skills. Their materia keeps no AP there but a bit for each one learned (0x5CDA4D). */
const ENEMY_SKILLS = 72;

/** Attack numbers a materia gives at this AP. */
export function learned(tables: Tables, materia: number, ap: number): number[] {
  const m = tables.materia[materia];
  if (!m || m.kind === "other") return [];
  if (m.kind === "all magic") return Array.from({ length: SPELLS }, (_, i) => i);
  if (m.kind === "enemy skill")
    return Array.from({ length: 24 }, (_, i) => i)
      .filter((i) => (ap >> i) & 1)
      .map((i) => ENEMY_SKILLS + i);
  if (m.kind === "summon") return m.teaches[0] === undefined ? [] : [m.teaches[0]];
  const level = ap === MASTERED ? 6 : 1 + m.levels.filter((need) => ap >= need).length;
  return m.teaches.slice(0, level).filter((a) => a !== undefined);
}
