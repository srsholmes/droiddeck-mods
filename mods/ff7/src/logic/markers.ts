import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";
import { itemName, type Names } from "./archive.ts";
import type { Point, Project } from "./camera.ts";
import type { FieldPlan, Thing } from "./script.ts";

export type Field = TopicData<typeof protocol, "field">;

export interface Marker {
  kind: "take" | "door" | "save";
  text: string;
  /** On the painting, in its pixels from the middle. */
  x: number;
  y: number;
}

const bitSet = (vars: Uint8Array, bit: number) => ((vars[bit >> 3] ?? 0) >> (bit & 7)) & 1;

/** Whether a thing is still there for the taking. */
export function isThere(thing: Thing, field: Field, vars: Uint8Array | undefined): boolean {
  if (thing.taken.length && vars) {
    if (thing.taken.every((bit) => bitSet(vars, bit))) return false;
  } else if (thing.model === undefined) return false; // nothing to tell us
  if (thing.model !== undefined && field.shown && !field.shown.includes(thing.model)) return false;
  if (thing.lines.length && field.linesOff && thing.lines.every((l) => field.linesOff!.includes(l))) return false;
  return true;
}

export function thingName(thing: Thing, names: Names | undefined): string {
  if (thing.kind === "gil") return `${thing.what.toLocaleString("en")} gil`;
  if (thing.kind === "materia") return names?.materia[thing.what] || "Materia";
  return itemName(names, thing.what) ?? "Item";
}

/** Fields 1 to 64 stand for spots on the world map. */
export const isWorldMap = (field: number) => field >= 1 && field <= 64;

/**
 * What to mark on the painting now. Places you have not been to are not named.
 * Without `hints` only the ways to places you have stood in: whether you saw the rest yet is not known.
 */
export function markersFor(
  plan: FieldPlan,
  project: Project,
  field: Field,
  vars: Uint8Array | undefined,
  names: Names | undefined,
  places: ReadonlyMap<number, string>,
  hints: boolean,
): Marker[] {
  const out: Marker[] = [];
  const add = (kind: Marker["kind"], text: string, at: Point) => {
    const p = project(at);
    if (p) out.push({ kind, text, ...p });
  };
  if (!hints) {
    for (const d of plan.doors) if (places.has(d.to)) add("door", places.get(d.to)!, d.at);
    return join(out);
  }
  for (const t of plan.things) if (isThere(t, field, vars)) add("take", thingName(t, names), t.at);
  for (const s of plan.saves) add("save", "Save point", s);
  for (const d of plan.doors) add("door", isWorldMap(d.to) ? "World map" : (places.get(d.to) ?? "Exit"), d.at);
  return join(out);
}

/** Markers of a kind that nearly touch become one. */
function join(markers: Marker[]): Marker[] {
  const out: (Marker & { parts: string[] })[] = [];
  for (const m of markers) {
    const same = out.find((o) => o.kind === m.kind && Math.hypot(o.x - m.x, o.y - m.y) < 30);
    if (same) same.parts.push(m.text);
    else out.push({ ...m, parts: [m.text] });
  }
  return out.map(({ parts, ...m }) => {
    const different = [...new Set(parts)];
    if (m.kind === "take" && parts.length > 1) return { ...m, text: `${parts.length} things` };
    const named = different.filter((t) => t !== "Exit");
    return { ...m, text: named[0] ?? m.text };
  });
}
