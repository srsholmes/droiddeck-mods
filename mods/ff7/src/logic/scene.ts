import { Bytes, fromBase64 } from "./bytes.ts";

export interface ScenePart {
  rev: number;
  id: number;
  total: number;
  sections: [number, number][];
  data: string;
}

/** A field file as the game has it in memory: section number to its bytes. */
export interface Scene {
  rev: number;
  id: number;
  sections: Map<number, Bytes>;
}

/** Joins the two halves. Nothing when they are from different scenes or a half is missing. */
export function joinScene(a: ScenePart | undefined, b: ScenePart | undefined): Scene | undefined {
  if (!a || !b || a.rev !== b.rev || a.id !== b.id || a.total !== b.total) return undefined;
  const one = fromBase64(a.data);
  const two = fromBase64(b.data);
  if (one.length + two.length !== a.total) return undefined;
  const all = new Uint8Array(a.total);
  all.set(one);
  all.set(two, one.length);
  const whole = new Bytes(all);
  const sections = new Map<number, Bytes>();
  let at = 0;
  for (const [number, length] of a.sections) {
    if (at + length > a.total) return undefined;
    sections.set(number, whole.slice(at, length));
    at += length;
  }
  return { rev: a.rev, id: a.id, sections };
}
