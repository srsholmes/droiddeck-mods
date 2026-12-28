import type { Bag, Slot } from "../protocol.ts";

/** Our idea of "running low". */
const LOW_AMMO = 50;
const LOW_HEALS = 3;

/** Life a potion gives back at least, to count: mushrooms do not win a fight. */
const REAL_HEAL = 50;

/** Healing worth the name, strongest first. */
export const healing = (bag: Bag): Slot[] =>
  bag.slots.filter((s) => s.k === "heal" && (s.gives ?? 0) >= REAL_HEAL).sort((a, b) => (b.gives ?? 0) - (a.gives ?? 0));

export interface Note {
  /** Item whose picture stands for it, when there is one. */
  item?: { id: number; f?: number | undefined; n?: string | undefined };
  text: string;
  tone: "bad" | "low" | "fine";
}

/** What is worth knowing without searching the bag, most urgent first. */
export function bagNotes(bag: Bag): Note[] {
  const notes: Note[] = [];
  const seen = new Set<string>();
  // Only weapons on the hotbar: a spare bow deep in the bag is no reason to worry.
  for (const slot of bag.slots) {
    if (slot.s > 9 || !slot.ammo) continue;
    const { c, id, f, n } = slot.ammo;
    const key = n ?? slot.n;
    if (seen.has(key)) continue;
    seen.add(key);
    if (c === 0) notes.push({ item: slot, text: "no ammo", tone: "bad" });
    else notes.push({ item: id ? { id, f, n } : slot, text: `${c}${c < LOW_AMMO ? " left" : ""}`, tone: c < LOW_AMMO ? "low" : "fine" });
  }
  const heals = healing(bag);
  const count = heals.reduce((sum, s) => sum + s.c, 0);
  if (count === 0) notes.push({ item: { id: 28, n: "Healing" }, text: "no healing", tone: "bad" });
  else {
    const wait = bag.potionWait ? `, ready in ${bag.potionWait}s` : "";
    notes.push({ item: heals[0]!, text: `${count}${wait}`, tone: count < LOW_HEALS ? "low" : "fine" });
  }
  if (bag.free <= 3) notes.push({ item: { id: 48, n: "Bag" }, text: bag.free === 0 ? "bag full" : `${bag.free} free`, tone: bag.free === 0 ? "bad" : "low" });
  else notes.push({ item: { id: 48, n: "Bag" }, text: `${bag.free} free`, tone: "fine" });
  const order = { bad: 0, low: 1, fine: 2 };
  return notes.sort((a, b) => order[a.tone] - order[b.tone]);
}

/** Number in the corner of a slot: a weapon shows its ammunition, as in the game. */
export function cornerCount(slot: Slot): number | undefined {
  if (slot.ammo) return slot.ammo.c;
  return slot.c > 1 ? slot.c : undefined;
}

/** What lies in the four ammo slots. */
export const ammoSlots = (bag: Bag): Slot[] => bag.slots.filter((s) => s.s >= 54);

/** Copper to the two largest coins, with the game's coin items: 1,234,567 is 1 platinum 23 gold. */
export function coins(copper: number): { id: number; n: string; c: number }[] {
  const all = [74, 73, 72, 71].map((id, i) => ({
    id,
    n: ["Platinum", "Gold", "Silver", "Copper"][i]!,
    c: i === 0 ? Math.floor(copper / 1e6) : Math.floor(copper / 100 ** (3 - i)) % 100,
  }));
  const some = all.filter((coin) => coin.c > 0).slice(0, 2);
  return some.length ? some : [{ id: 71, n: "Copper", c: 0 }];
}
