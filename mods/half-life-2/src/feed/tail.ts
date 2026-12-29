/** Reads what was added to a growing file, through DroidDeck's /game/ address. */
export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export type TailResult =
  | { kind: "missing" }
  /** First look: whatever is in the file belongs to the past. */
  | { kind: "opened" }
  | { kind: "same" }
  | { kind: "more"; text: string }
  /** The file was emptied, so the game started again. text is its new beginning. */
  | { kind: "restarted"; text: string };

const OVERLAP = 64;

/**
 * Asks for the end of the file with a Range header, starting a little early. The early bytes must be the ones
 * seen last time. If they are not, the answer was the whole file, or a new one, and the bytes are counted off instead:
 * Android's WebView answers 200 either way, so the status says nothing.
 */
export class Tail {
  private offset = 0;
  private seen = new Uint8Array(0);
  private state: "new" | "missing" | "open" = "new";
  private decoder = new TextDecoder();

  constructor(
    private readonly url: string,
    private readonly fetcher: Fetch = (u, i) => fetch(u, i),
  ) {}

  async poll(): Promise<TailResult> {
    if (this.state === "open" && this.seen.length === OVERLAP) {
      const from = this.offset - OVERLAP;
      const res = await this.fetcher(this.url, { headers: { Range: `bytes=${from}-` }, cache: "no-store" }).catch(() => null);
      if (res?.status === 404) return this.lost();
      if (res?.ok && res.body) {
        const got = await this.read(res.body, from);
        if (got) return got;
      }
      // Refused: the file is shorter than that now. Read it plainly.
    }
    const res = await this.fetcher(this.url, { cache: "no-store" });
    if (res.status === 404) return this.lost();
    if (!res.ok || !res.body) throw new Error(`console.log: ${res.status}`);
    return this.whole(res.body);
  }

  private lost(): TailResult {
    this.state = "missing";
    this.offset = 0;
    this.seen = new Uint8Array(0);
    return { kind: "missing" };
  }

  /** An answer to a Range request. Null when it stopped before the known place. */
  private async read(body: ReadableStream<Uint8Array>, from: number): Promise<TailResult | null> {
    const reader = body.getReader();
    let head = new Uint8Array(0);
    while (head.length < OVERLAP) {
      const { done, value } = await reader.read();
      if (done) return null;
      head = join(head, value);
    }
    if (equal(head.subarray(0, OVERLAP), this.seen)) return this.take(await rest(reader, head.subarray(OVERLAP)));
    // The whole file: count to the known place without keeping anything.
    let at = 0;
    let chunk: Uint8Array = head;
    while (at + chunk.length < from) {
      at += chunk.length;
      const { done, value } = await reader.read();
      if (done) return null;
      chunk = value;
    }
    const tail = await rest(reader, chunk.subarray(from - at));
    return equal(tail.subarray(0, OVERLAP), this.seen) ? this.take(tail.subarray(OVERLAP)) : null;
  }

  private async whole(body: ReadableStream<Uint8Array>): Promise<TailResult> {
    if (this.state === "new") {
      const reader = body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        this.remember(value);
      }
      this.state = "open";
      return { kind: "opened" };
    }
    const bytes = await rest(body.getReader(), new Uint8Array(0));
    const known = this.offset;
    if (this.state === "open" && bytes.length >= known && equal(bytes.subarray(known - this.seen.length, known), this.seen)) {
      return this.take(bytes.subarray(known));
    }
    this.state = "open";
    this.offset = 0;
    this.seen = new Uint8Array(0);
    this.decoder = new TextDecoder();
    this.remember(bytes);
    return { kind: "restarted", text: this.decoder.decode(bytes, { stream: true }) };
  }

  private take(bytes: Uint8Array): TailResult {
    if (!bytes.length) return { kind: "same" };
    this.remember(bytes);
    return { kind: "more", text: this.decoder.decode(bytes, { stream: true }) };
  }

  private remember(bytes: Uint8Array) {
    this.offset += bytes.length;
    this.seen = bytes.length >= OVERLAP ? bytes.slice(-OVERLAP) : join(this.seen, bytes).slice(-OVERLAP);
  }
}

async function rest(reader: ReadableStreamDefaultReader<Uint8Array>, first: Uint8Array): Promise<Uint8Array> {
  const parts = [first];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
  }
  return parts.length === 1 ? first : join(...parts);
}

function join(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

const equal = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);
