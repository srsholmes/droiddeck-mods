type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface Source {
  /** `length` bytes from `at` on, fewer only at the end of the file. */
  read(at: number, length: number): Promise<Uint8Array>;
  close(): void;
}

const WINDOW = 1 << 15;
/** Rather than letting this much go by, the file is asked for anew from where it goes on. */
const LEAP = 1 << 20;

/**
 * Parts of one of the game's files, best asked for from front to back. What the web view does when asked for a part is not
 * documented, so the first requests find out: just the part, everything from the part's start on (the Thor's), or the whole
 * file. In the last two the file goes by and only what was asked for is kept: nothing of 76 MB stays in memory.
 */
export async function openSource(url: string, fetch: Fetch = (u, i) => window.fetch(u, i)): Promise<Source> {
  const opened = (r: Response) => {
    if (!r.ok || !r.body) throw new Error(`the file can't be opened (${r.status})`);
    return r.body.getReader();
  };
  const ask = (at: number, length: number) => fetch(url, { headers: { Range: `bytes=${at}-${at + length - 1}` } });

  // the status is no help: a whole file may come as "206", a part as "200"
  const beginning = async (r: Response) => {
    const from = opened(r);
    const bytes: number[] = [];
    for (let r = await from.read(); !r.done; r = await from.read()) {
      bytes.push(...r.value.subarray(0, 16));
      if (bytes.length > 4) break;
    }
    await from.cancel().catch(() => undefined);
    return bytes;
  };
  const probe = await beginning(await ask(4, 4));

  if (probe.length === 4) {
    let kept = new Uint8Array(0);
    let from = 0;
    return {
      async read(at, length) {
        if (at < from || at + length > from + kept.length) {
          const wanted = Math.max(length, WINDOW);
          const r = await ask(at, wanted);
          if (r.status === 416) return new Uint8Array(0); // after the end
          if (!r.ok) throw new Error(`the file can't be read (${r.status})`);
          const part = new Uint8Array(await r.arrayBuffer());
          if (part.length > wanted) throw new Error("a part of the file came back too long");
          if (length > WINDOW) return part;
          [kept, from] = [part, at];
        }
        return kept.slice(at - from, at - from + length);
      },
      close: () => void (kept = new Uint8Array(0)),
    };
  }

  const front = await beginning(await fetch(url));
  /** Does an answer start where it was asked to, and not at the start of the file? */
  const starts = [0, 1, 2, 3].some((i) => probe[i] !== front[i]);

  let stream: ReadableStreamDefaultReader<Uint8Array> | undefined;
  let chunk = new Uint8Array(0);
  let start = 0; // where `chunk` begins in the file
  const close = () => {
    void stream?.cancel().catch(() => undefined);
    stream = undefined;
  };
  return {
    close,
    async read(at, length) {
      if (!stream || at < start || (starts && at > start + chunk.length + LEAP)) {
        close();
        const r = await (starts && at ? ask(at, length) : fetch(url));
        if (r.status === 416) return new Uint8Array(0); // after the end
        stream = opened(r);
        [chunk, start] = [new Uint8Array(0), starts ? at : 0];
      }
      const out = new Uint8Array(length);
      let have = 0;
      while (have < length) {
        const now = at + have - start;
        if (now < chunk.length) {
          const piece = chunk.subarray(now, now + length - have);
          out.set(piece, have);
          have += piece.length;
          continue;
        }
        const { value, done } = await stream.read().catch((e: unknown) => {
          close(); // the next one asks for the file anew
          throw e;
        });
        if (done) return out.slice(0, have);
        start += chunk.length;
        chunk = new Uint8Array(value);
      }
      return out;
    },
  };
}
