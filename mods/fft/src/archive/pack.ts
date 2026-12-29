import { Bytes, need } from "./bytes.ts";
import { gunpack } from "./gdeflate.ts";

/** The game's .pac archives. The layout is the one FF16Tools documents (MIT), see NOTICES.md. */
export interface Entry {
  /** Where the bytes to fetch are, and how many. */
  at: number;
  length: number;
  open(raw: Uint8Array): Uint8Array;
}
export const HEAD = 16;
const MAX_HEAD = 16 * 1024 * 1024;
const KEY = [0xe6, 0x12, 0xd6, 0x54, 0x9a, 0x8f, 0x4c, 0x53];
const ENTRY = 0x38;

/** From the first 16 bytes: how long the index is. */
export function headSize(first: Uint8Array): number {
  const b = new Bytes(first);
  need(b.u32(0) === 0x4b434150, "it is not a PACK archive");
  const n = b.u32(4);
  need(n >= 0x400 && n <= MAX_HEAD, "its index is not believable");
  return n;
}

/** The key starts again for the pieces of 4, 2 and 1 that remain after the last 8. */
function unhide(b: Uint8Array) {
  const whole = b.length & ~7;
  for (let i = 0; i < whole; i++) b[i]! ^= KEY[i & 7]!;
  let at = whole;
  for (const piece of [4, 2, 1]) if (b.length - at >= piece) for (let i = 0; i < piece; i++) b[at++]! ^= KEY[i]!;
}

/** The files `pick` wants, by their path inside the game's data. */
export function readIndex(head: Uint8Array, pick: (path: string) => boolean): Map<string, Entry> {
  need(headSize(head) === head.length, "its index is cut off");
  const b = new Bytes(head.slice());
  const files = b.u32(8);
  const hidden = b.u8(13) !== 0;
  if (hidden) unhide(b.slice(0x18, 0x100));
  const folder = b.text(0x18, 0x100);
  if (hidden) unhide(b.slice(b.u64(0x120), b.u64(0x128)));
  need(0x400 + files * ENTRY <= b.size, "its index is cut off");
  const found = new Map<string, Entry>();
  for (let i = 0; i < files; i++) {
    const e = 0x400 + i * ENTRY;
    const name = b.text(b.u64(e + 0x20));
    const path = folder ? `${folder}/${name}` : name;
    if (!pick(path)) continue;
    const [packed, size, at] = [b.u32(e), b.u64(e + 8), b.u64(e + 0x10)];
    const kind = b.u8(e + 5);
    if (!b.u8(e + 4)) found.set(path, { at, length: size, open: (raw) => raw });
    else if (kind === 1) found.set(path, { at, length: packed, open: (raw) => gunpack(raw, size) });
    else if (kind === 3) {
      /* several small files packed as one */
      const c = b.u64(e + 0x18);
      const [chunk, length, all] = [b.u64(c), b.u32(c + 8), b.u32(c + 12)];
      need(at + size <= all, "a file lies outside its chunk");
      found.set(path, { at: chunk, length, open: (raw) => gunpack(raw, all, at + size).subarray(at, at + size) });
    }
  }
  return found;
}
