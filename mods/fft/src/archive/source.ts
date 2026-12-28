import { need } from "./bytes.ts";

export interface Range {
  at: number;
  length: number;
}
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** Copies the wanted parts out of the file as it goes by, and stops it after the last one. */
async function pass(response: Response, ranges: readonly Range[]): Promise<Uint8Array[]> {
  need(response.ok && response.body, `it could not be opened (${response.status})`);
  const parts = ranges.map((r) => new Uint8Array(r.length));
  const end = Math.max(...ranges.map((r) => r.at + r.length));
  const reader = response.body.getReader();
  let at = 0;
  while (at < end) {
    const { value, done } = await reader.read();
    need(!done, "it ends too early");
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
 * Parts of one of the game's files. DroidDeck hands files over as a whole; whether the web view cuts a
 * part out when asked is not documented, so the first request finds out. If it does not, the file goes by
 * once and only the wanted parts are kept: nothing of 152 MB stays in memory.
 */
export async function open(url: string, fetch: Fetch = (u, i) => window.fetch(u, i)) {
  const PROBE = { at: 4, length: 4 };
  const ask = ({ at, length }: Range) => fetch(url, { headers: { Range: `bytes=${at}-${at + length - 1}` } });
  const first = await ask(PROBE);
  need(first.ok && first.body, `it could not be opened (${first.status})`);
  const reader = first.body.getReader();
  let got = 0;
  for (let r = await reader.read(); !r.done && got <= PROBE.length; r = await reader.read()) got += r.value.length;
  await reader.cancel().catch(() => undefined);
  const cuts = got === PROBE.length;
  return {
    /** True when parts are cheap to ask for one by one. */
    cuts,
    async read(ranges: readonly Range[]): Promise<Uint8Array[]> {
      if (!ranges.length) return [];
      if (!cuts) return pass(await fetch(url), ranges);
      const parts: Uint8Array[] = [];
      for (const r of ranges) {
        const part = new Uint8Array(await (await ask(r)).arrayBuffer());
        need(part.length === r.length, "a part of it came back with the wrong length");
        parts.push(part);
      }
      return parts;
    },
  };
}
export type Source = Awaited<ReturnType<typeof open>>;
