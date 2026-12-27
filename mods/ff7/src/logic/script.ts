// What a field's scripts hold: doors, things to take, save points.
// The opcode lengths and the walk are translated from ff7-recomp-android's areamap.cpp (GPL-3.0), which has the lengths
// from Makou Reactor. Changed: only what the map needs, in TypeScript.
import type { Bytes } from "./bytes.ts";
import type { Point } from "./camera.ts";
import type { Scene } from "./scene.ts";

export interface Thing {
  kind: "item" | "materia" | "gil";
  /** Item or materia number, or the amount of gil. */
  what: number;
  at: Point;
  /** Switches in the save (byte * 8 + bit) that are all set once it is taken. Empty when the game keeps none. */
  taken: number[];
  /** Its field model, when it has one. */
  model?: number;
  /** The script entities whose lines on the floor hand it over. */
  lines: number[];
}
export interface Door {
  /** Field number it leads to. */
  to: number;
  at: Point;
}
export interface FieldPlan {
  things: Thing[];
  doors: Door[];
  saves: Point[];
}

// prettier-ignore
const LENGTH = [
  1,3,3,3,3,3,3,2,2,15,6,6,1,1,2,2,    2,3,2,3,6,7,8,9,8,9,10,3,6,1,1,1,
  11,2,5,3,3,9,2,2,2,1,2,2,5,7,2,10,   4,4,4,2,2,4,5,8,6,6,6,4,1,1,1,1,
  3,5,6,2,1,5,1,5,7,4,2,2,1,5,1,5,     10,6,4,2,2,3,7,7,5,5,5,7,8,10,8,1,
  10,2,5,6,6,1,9,1,9,2,7,9,1,4,3,6,    4,2,3,4,4,8,4,5,4,5,3,3,3,3,2,3,
  4,5,4,4,4,4,5,4,5,4,5,4,5,4,5,4,     5,4,5,4,5,3,3,3,3,3,4,5,6,7,7,11,
  2,2,3,3,2,11,9,9,6,6,2,4,1,6,3,3,    5,5,4,3,6,6,2,4,5,4,3,5,5,4,1,2,
  11,8,15,12,1,3,3,2,2,2,4,3,3,3,2,2,  13,2,2,16,10,10,4,4,3,1,15,2,4,1,1,11,
  4,4,3,3,3,5,5,5,7,10,10,5,5,8,8,11,  2,5,14,2,2,2,2,4,2,1,3,2,2,8,3,1,
];

function opLength(b: Bytes, p: number, end: number): number {
  const op = b.u8(p);
  if (op === 0x0f) {
    if (p + 1 >= end) return 1;
    const sub = b.u8(p + 1);
    return sub === 0xf8 || sub === 0xfd ? 4 : [0xf5, 0xf6, 0xf7, 0xfb, 0xfc].includes(sub) ? 3 : 2;
  }
  if (op === 0x28) return p + 1 < end && b.u8(p + 1) >= 3 ? b.u8(p + 1) : 3;
  return LENGTH[op]!;
}

/** Which 256 bytes of the save a script variable is in; nothing for the ones forgotten on leaving. */
const PAGE: Record<number, number> = { 1: 0, 2: 0, 3: 1, 4: 1, 11: 2, 12: 2, 13: 3, 14: 3, 15: 4, 7: 4 };

/** The save's switch an instruction sets, or nothing. */
function setsBit(b: Bytes, p: number): number | undefined {
  const op = b.u8(p);
  const bank = b.u8(p + 1);
  const value = b.u8(p + 3);
  let bit: number;
  if (op === 0x82 && !(bank & 15) && value < 8) bit = value;
  else if (op === 0x91 && !(bank & 15) && value && !(value & (value - 1))) bit = Math.log2(value);
  else return undefined;
  const page = PAGE[bank >> 4];
  return page === undefined ? undefined : (page * 256 + b.u8(p + 2)) * 8 + bit;
}

interface Loot {
  count: number;
  kind: Thing["kind"];
  what: number;
  bits: number[];
  /** Every one of them has a switch. */
  all: boolean;
}

export function readPlan(scene: Scene): FieldPlan {
  const plan: FieldPlan = { things: [], doors: [], saves: [] };
  readGateways(scene.sections.get(7), plan);
  const b = scene.sections.get(0);
  if (!b || b.length < 32) return plan;
  const entities = b.u8(2);
  const text = b.u16(4);
  const table = 32 + 8 * entities + 4 * b.u16(6);
  if (table + 64 * entities > b.length || text > b.length) return plan;

  const start = (e: number, k: number) => b.u16(table + 64 * e + 2 * k);
  const range = (e: number): [number, number] => {
    const from = start(e, 0);
    const to = e + 1 < entities ? start(e + 1, 0) : text;
    return from > to || to > b.length ? [from, from] : [from, to];
  };
  const script = (e: number, k: number): [number, number] => {
    const [, end] = range(e);
    const from = start(e, k);
    if (from >= end) return [0, 0];
    let to = end;
    for (let i = 0; i < 32; i++) if (start(e, i) > from && start(e, i) < to) to = start(e, i);
    return [from, to];
  };
  function* walk([from, to]: [number, number]): Generator<number> {
    for (let p = from; p < to; ) {
      const n = opLength(b!, p, to);
      if (p + n > to) return;
      yield p;
      p += n;
    }
  }

  const collect = (where: [number, number], loot: Loot) => {
    const gives: number[] = [];
    const sets: [number, number][] = [];
    for (const p of walk(where)) {
      const op = b.u8(p);
      if ((op === 0x58 && !b.u8(p + 1)) || (op === 0x5b && !b.u8(p + 1) && !b.u8(p + 2)) || (op === 0x39 && !b.u8(p + 1))) gives.push(p);
      else if (op === 0x82 || op === 0x91) {
        const bit = setsBit(b, p);
        if (bit !== undefined) sets.push([p, bit]);
      }
    }
    for (const p of gives) {
      if (!loot.count++) {
        const op = b.u8(p);
        if (op === 0x58) [loot.kind, loot.what] = ["item", b.u16(p + 2)];
        else if (op === 0x5b) [loot.kind, loot.what] = ["materia", b.u8(p + 3)];
        else [loot.kind, loot.what] = ["gil", b.u32(p + 2)];
      }
      // its switch is the one set nearest to it
      let best: number | undefined;
      let gap = Infinity;
      for (const [at, bit] of sets) if (Math.abs(at - p) < gap) [gap, best] = [Math.abs(at - p), bit];
      if (best === undefined) loot.all = false;
      else if (!loot.bits.includes(best)) loot.bits.push(best);
    }
  };
  const empty = (): Loot => ({ count: 0, kind: "item", what: 0, bits: [], all: true });
  /** Scripts of other entities that this stretch asks for. */
  const asks = (where: [number, number], self: number) => {
    const out: [number, number][] = [];
    for (const p of walk(where)) if (b.u8(p) >= 1 && b.u8(p) <= 3 && b.u8(p + 1) < entities && b.u8(p + 1) !== self) out.push([b.u8(p + 1), b.u8(p + 2) & 31]);
    return out;
  };

  const lineOnly: { e: number; at: Point }[] = [];
  for (let e = 0; e < entities && e < 64; e++) {
    let person = false;
    let model: number | undefined;
    let stands: Point | undefined;
    let line: Point | undefined;
    let jump: number | undefined;
    for (const p of walk(range(e))) {
      const op = b.u8(p);
      if (op === 0xa0) person = true;
      else if (op === 0xa1) model ??= b.u8(p + 1);
      else if (op === 0xa5 && !b.u8(p + 1) && !b.u8(p + 2)) stands ??= [b.s16(p + 3), b.s16(p + 5), b.s16(p + 7)];
      else if (op === 0xd0) line ??= [(b.s16(p + 1) + b.s16(p + 7)) / 2, (b.s16(p + 3) + b.s16(p + 9)) / 2, (b.s16(p + 5) + b.s16(p + 11)) / 2];
      else if (op === 0x60) jump ??= b.u16(p + 1);
    }
    const at = stands ?? line;
    if (!at) continue;
    const name = b.ascii(32 + 8 * e, 8).toLowerCase();
    if (name.startsWith("save") || name.startsWith("mk_save")) {
      if (!plan.saves.some((s) => near(s, at, 150))) plan.saves.push(at);
      continue;
    }
    if (line && jump !== undefined) addDoor(plan, jump, line);
    if (person) continue; // a party member's own gifts are story, not pickups
    if (stands) {
      const loot = empty();
      const seen = new Set<number>();
      for (let k = 0; k < 32; k++) {
        const where = script(e, k);
        if (where[0] >= where[1] || seen.has(where[0])) continue;
        seen.add(where[0]);
        collect(where, loot);
      }
      // or handed over by another entity that [OK] asks; more than three things is a shop
      if (!loot.count) for (const [other, k] of asks(script(e, 1), e)) collect(script(other, k), loot);
      if (loot.count && loot.count <= 3) plan.things.push({ kind: loot.kind, what: loot.what, at, taken: loot.all ? loot.bits : [], model, lines: [] });
    } else if (model === undefined && jump === undefined) lineOnly.push({ e, at });
  }

  // Finds without a model: a line on the floor where you press [OK].
  for (const { e, at } of lineOnly) {
    const loot = empty();
    const seen = new Set<number>();
    for (let k = 1; k < 32; k++) {
      const where = script(e, k);
      if (where[0] >= where[1] || seen.has(where[0])) continue;
      seen.add(where[0]);
      let key = false;
      for (const p of walk(where)) if (b.u8(p) >= 0x30 && b.u8(p) <= 0x32) key = true;
      if (k !== 1 && !key) continue;
      collect(where, loot);
      for (const [other, n] of asks(where, e)) collect(script(other, n), loot);
    }
    if (!loot.count || loot.count > 3 || !loot.all) continue;
    const same = plan.things.find((t) => t.taken.length > 0 && t.taken.join() === loot.bits.join());
    if (same) same.lines.length && same.lines.push(e);
    else plan.things.push({ kind: loot.kind, what: loot.what, at, taken: loot.bits, lines: [e] });
  }
  return plan;
}

const near = (a: Point, b: Point, d: number) => Math.abs(a[0] - b[0]) < d && Math.abs(a[1] - b[1]) < d && Math.abs(a[2] - b[2]) < d;

function addDoor(plan: FieldPlan, to: number, at: Point) {
  if (to <= 0 || to >= 1200) return;
  if (!plan.doors.some((d) => d.to === to && near(d.at, at, 200))) plan.doors.push({ to, at });
}

/** The twelve doorways in the field's trigger section. */
function readGateways(b: Bytes | undefined, plan: FieldPlan) {
  if (!b || b.length < 0x38 + 24 * 12) return;
  for (let i = 0; i < 12; i++) {
    const g = 0x38 + 24 * i;
    const to = b.u16(g + 18);
    if (to !== 0x7fff) addDoor(plan, to, [(b.s16(g) + b.s16(g + 6)) / 2, (b.s16(g + 2) + b.s16(g + 8)) / 2, (b.s16(g + 4) + b.s16(g + 10)) / 2]);
  }
}

/** The floor as triangles, for scenes whose painting cannot be read. */
export function readFloor(b: Bytes | undefined): [Point, Point, Point][] {
  if (!b || b.length < 4) return [];
  const count = b.u32(0);
  if (count > 4096 || 4 + 24 * count > b.length) return [];
  const corner = (at: number): Point => [b.s16(at), b.s16(at + 2), b.s16(at + 4)];
  return Array.from({ length: count }, (_, i) => [corner(4 + 24 * i), corner(12 + 24 * i), corner(20 + 24 * i)]);
}
