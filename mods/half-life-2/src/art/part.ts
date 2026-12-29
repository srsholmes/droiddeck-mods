import { crc32, type VpkEntry } from "./vpk.ts";

/**
 * Reads one file out of a big archive. Asks for just that part; whether the answer is the part or the whole
 * archive cannot be told from the status in Android's WebView, so the checksum from the index decides.
 */
export async function readPart(url: string, entry: VpkEntry, fetcher: typeof fetch = fetch): Promise<ArrayBuffer> {
  const { offset, length } = entry;
  if (length > 8_000_000) throw new Error("picture too large");
  const res = await fetcher(url, { headers: { Range: `bytes=${offset}-${offset + length - 1}` } });
  if (!res.ok || !res.body) throw new Error(`${url}: ${res.status}`);
  const reader = res.body.getReader();
  const part = new Uint8Array(length);
  const whole = new Uint8Array(length);
  let at = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      copy(value, at, part, 0);
      copy(value, at, whole, offset);
      const before = at;
      at += value.length;
      if (before < length && at >= length && crc32(part) === entry.crc) return part.buffer;
      if (at >= offset + length) {
        if (crc32(whole) === entry.crc) return whole.buffer;
        break;
      }
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
  throw new Error("picture does not match its checksum");
}

/** Copies what `chunk`, which starts at `at` in the stream, holds of the window that starts at `start`. */
function copy(chunk: Uint8Array, at: number, into: Uint8Array, start: number) {
  const from = Math.max(0, start - at);
  const to = Math.min(chunk.length, start + into.length - at);
  if (from < to) into.set(chunk.subarray(from, to), at + from - start);
}
