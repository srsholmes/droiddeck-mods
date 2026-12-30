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

/** Asked for first. It starts past the beginning, so an answer that is the whole file cannot pass for it. */
const PROBE = { at: 4, length: 4 };

/**
 * Parts of a large game file. Some web views cut the part out, with 206 or with 200, others send the whole file. The first
 * request finds out by the length of the answer. Without cutting, the file goes by once for each call while only the
 * wanted parts are kept.
 */
export function rangesOf(url: string, signal?: AbortSignal, get: (url: string, init?: RequestInit) => Promise<Response> = (u, i) => fetch(u, i)): Read {
  const ask = async ({ at, length }: Range) => {
    const response = await get(url, { signal, headers: { Range: `bytes=${at}-${at + length - 1}` } });
    if (!response.ok || !response.body) throw new Error(`the file could not be opened (${response.status})`);
    return response;
  };
  const probe = async () => {
    const reader = (await ask(PROBE)).body!.getReader();
    let got = 0;
    for (let r = await reader.read(); !r.done && got <= PROBE.length; r = await reader.read()) got += r.value.length;
    await reader.cancel().catch(() => undefined);
    return got === PROBE.length;
  };
  let cuts: boolean | undefined;
  return async (ranges) => {
    if (!ranges.length) return [];
    cuts ??= await probe();
    if (!cuts) return pass(await get(url, { signal }), ranges);
    const parts: Uint8Array[] = [];
    for (const range of ranges) {
      const part = new Uint8Array(await (await ask(range)).arrayBuffer());
      if (part.length !== range.length) throw new Error("a part came back with the wrong length");
      parts.push(part);
    }
    return parts;
  };
}
