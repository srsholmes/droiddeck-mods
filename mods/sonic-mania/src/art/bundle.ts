import { Reader } from "./reader.ts";

export type Parts = ReadonlyMap<string, Uint8Array>;

/**
 * The files the helper copied out of Data.rsdk (game-src/game.c, bundle()), by their short names. Undefined while the file
 * is not yet the one with this number: the helper writes its first 8 bytes last.
 */
export function readBundle(data: Uint8Array, number: number): Parts | undefined {
  if (data.length < 12 || String.fromCharCode(...data.subarray(0, 4)) !== "SMDS") return undefined;
  const r = new Reader(data);
  r.bytes(4);
  if (r.u32() !== number) return undefined;
  const parts = new Map<string, Uint8Array>();
  for (let n = r.u32(); n > 0; n--) {
    const name = String.fromCharCode(...r.bytes(24)).replace(/\0.*$/s, "");
    const [from, size] = [r.u32(), r.u32()];
    if (from + size > data.length) throw new Error(`${name} ends too early`);
    parts.set(name, data.subarray(from, from + size));
  }
  return parts;
}

export function part(parts: Parts, name: string): Uint8Array {
  const found = parts.get(name);
  if (!found) throw new Error(`${name} is missing`);
  return found;
}
