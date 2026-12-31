type Get = (url: string, init: RequestInit) => Promise<Response>;

/** Two pieces at the start of a file, to see from which byte an answer starts. Unity's archives differ there. */
const PROBE = 16;

/**
 * Reads parts of the game's files. What the web view does with a request for a part was never promised, and the
 * status does not say. Three answers are known: just the part, everything from the part's start on (the Thor's), and
 * the whole file. The first request for the middle of a file finds out from which byte the answers start.
 */
export function partReader(get: Get = (u, i) => fetch(u, i)) {
  let skips: Promise<boolean> | undefined;

  /** Does an answer start where we asked, and not at the start of the file? */
  async function startsThere(url: string) {
    const start = await take(await get(url, {}), 0, PROBE * 2);
    const answer = await take(await get(url, range(PROBE, PROBE)), 0, PROBE);
    const same = (from: number) => answer.every((byte, i) => byte === start[from + i]);
    if (same(0) === same(PROBE)) throw new Error("cannot tell which part of the file came");
    return same(PROBE);
  }

  return async function readPart(url: string, at: number, length: number): Promise<Uint8Array> {
    if (!(at >= 0 && length > 0 && length <= 16_000_000)) throw new Error("not a part of a file");
    if (at) {
      skips ??= startsThere(url);
      skips.catch(() => (skips = undefined));
    }
    const there = at ? await skips : true;
    return take(await get(url, range(at, length)), there ? 0 : at, length);
  };
}

const range = (at: number, length: number): RequestInit => ({ headers: { Range: `bytes=${at}-${at + length - 1}` } });

/** `length` bytes of an answer from its byte `from` on; the rest is not waited for. */
async function take(answer: Response, from: number, length: number): Promise<Uint8Array> {
  if (!answer.ok || !answer.body) throw new Error(`the file could not be opened (${answer.status})`);
  const reader = answer.body.getReader();
  const part = new Uint8Array(length);
  try {
    for (let seen = 0; seen < from + length;) {
      const { value, done } = await reader.read();
      if (done) throw new Error("the file is shorter than expected");
      const [first, last] = [Math.max(from, seen), Math.min(from + length, seen + value.length)];
      if (first < last) part.set(value.subarray(first - seen, last - seen), first - from);
      seen += value.length;
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
  return part;
}
