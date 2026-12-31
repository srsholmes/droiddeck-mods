/** A file as it lies in the archive. */
export interface Packed {
  /** 0 as it is, 8 deflated. */
  method: number;
  bytes: Uint8Array;
}
type Next = () => Promise<Uint8Array | undefined>;

const HEAD = 30;
const LOCAL_FILE = 0x04034b50;

/**
 * Takes some files out of a zip as it goes by from its start, and stops after the last one of them. The game's data.zip has
 * 61 MB, nearly all of it music, but its pictures come first: about 200 KB have to pass. `next` gives the archive piece by
 * piece. A file that is not in it is missing from the answer.
 */
export async function takeFiles(next: Next, wanted: readonly string[]): Promise<Map<string, Packed>> {
  const found = new Map<string, Packed>();
  let have: Uint8Array = new Uint8Array(0);
  /** The next `n` bytes; undefined when the archive ends before. */
  const take = async (n: number): Promise<Uint8Array | undefined> => {
    const parts = [have];
    let length = have.length;
    while (length < n) {
      const piece = await next();
      if (!piece) return undefined;
      parts.push(piece);
      length += piece.length;
    }
    if (parts.length > 1) {
      have = new Uint8Array(length);
      let at = 0;
      for (const p of parts) (have.set(p, at), (at += p.length));
    }
    const out = have.subarray(0, n);
    have = have.subarray(n);
    return out;
  };
  /** Lets `n` bytes go by without keeping them. */
  const skip = async (n: number): Promise<boolean> => {
    while (n > have.length) {
      n -= have.length;
      const piece = await next();
      if (!piece) return false;
      have = piece;
    }
    have = have.subarray(n);
    return true;
  };
  while (found.size < wanted.length) {
    const head = await take(HEAD);
    if (!head) break;
    const view = new DataView(head.buffer, head.byteOffset, HEAD);
    if (view.getUint32(0, true) !== LOCAL_FILE) break; // the list at the end: no more files
    const [flags, method, size] = [view.getUint16(6, true), view.getUint16(8, true), view.getUint32(18, true)];
    const [nameLength, extra] = [view.getUint16(26, true), view.getUint16(28, true)];
    if (flags & 8) throw new Error("data.zip is packed in a way this page cannot read");
    const nameBytes = await take(nameLength);
    if (!nameBytes) break;
    const name = new TextDecoder().decode(nameBytes);
    if (!(await skip(extra))) break;
    if (!wanted.includes(name)) {
      if (!(await skip(size))) break;
      continue;
    }
    const bytes = await take(size);
    if (!bytes) break;
    found.set(name, { method, bytes: bytes.slice() });
  }
  return found;
}
