import { crc32, type VpkEntry } from "./vpk.ts";

/** The most one file may hold unless the caller says otherwise. */
const LIMIT = 8_000_000;

/** How far into a whole archive is read before giving up. Going on would mean hundreds of megabytes for one picture. */
const DEEP = 16_000_000;
export const NO_PARTS = "only the whole archive is served, and it is too large";

/**
 * Reads one file out of a big archive. Asks for just that part; whether the answer is the part or the whole
 * archive cannot be told from the status in Android's WebView, so the checksum from the index decides.
 */
export async function readPart(url: string, entry: VpkEntry, fetcher: typeof fetch = fetch, limit = LIMIT): Promise<ArrayBuffer> {
  const { offset, length, start } = entry;
  if (start.length + length > limit) throw new Error("file too large");
  const whole = new Uint8Array(start.length + length);
  whole.set(start);
  if (!length) return checked(whole, entry);
  const res = await fetcher(url, { headers: { Range: `bytes=${offset}-${offset + length - 1}` } });
  if (!res.ok || !res.body) throw new Error(`${url}: ${res.status}`);
  const reader = res.body.getReader();
  const part = whole.slice();
  let at = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      copy(value, at, part.subarray(start.length), 0);
      copy(value, at, whole.subarray(start.length), offset);
      const before = at;
      at += value.length;
      if (before < length && at >= length && crc32(part) === entry.crc) return part.buffer;
      if (at >= offset + length) break;
      if (at > length && offset + length > DEEP) throw new Error(NO_PARTS);
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
  return checked(whole, entry);
}

function checked(bytes: Uint8Array<ArrayBuffer>, { crc }: VpkEntry): ArrayBuffer {
  if (crc32(bytes) !== crc) throw new Error("the file does not match its checksum");
  return bytes.buffer;
}

/** Copies what `chunk`, which starts at `at` in the stream, holds of the window that starts at `start`. */
function copy(chunk: Uint8Array, at: number, into: Uint8Array, start: number) {
  const from = Math.max(0, start - at);
  const to = Math.min(chunk.length, start + into.length - at);
  if (from < to) into.set(chunk.subarray(from, to), at + from - start);
}
