import type { Range, Read } from "../logic/archive.ts";

/** Keeps the wanted parts of a file as it goes by, and stops it after the last one. */
async function pass(response: Response, ranges: readonly Range[]): Promise<Uint8Array[]> {
  if (!response.ok || !response.body) throw new Error(`the file could not be opened (${response.status})`);
  const parts = ranges.map((r) => new Uint8Array(r.length));
  const end = Math.max(...ranges.map((r) => r.at + r.length));
  const reader = response.body.getReader();
  for (let at = 0; at < end;) {
    const { value, done } = await reader.read();
    if (done) throw new Error("the file ends too early");
    ranges.forEach((r, i) => {
      const [from, to] = [Math.max(r.at, at), Math.min(r.at + r.length, at + value.length)];
      if (from < to) parts[i]!.set(value.subarray(from - at, to - at), from - r.at);
    });
    at += value.length;
  }
  await reader.cancel().catch(() => undefined);
  return parts;
}

/**
 * Parts of a large game file. A web view that knows ranges answers 206 with just the part; one that does not sends the
 * whole file, which then goes by once while only the wanted parts are kept.
 */
export function rangesOf(url: string, get: (url: string, init?: RequestInit) => Promise<Response> = (u, i) => fetch(u, i)): Read {
  let cuts = true;
  return async (ranges) => {
    if (!ranges.length) return [];
    if (!cuts) return pass(await get(url), ranges);
    const parts: Uint8Array[] = [];
    for (const { at, length } of ranges) {
      const response = await get(url, { headers: { Range: `bytes=${at}-${at + length - 1}` } });
      if (response.status !== 206) {
        cuts = false;
        return pass(response, ranges);
      }
      const part = new Uint8Array(await response.arrayBuffer());
      if (part.length !== length) throw new Error("a part came back with the wrong length");
      parts.push(part);
    }
    return parts;
  };
}
