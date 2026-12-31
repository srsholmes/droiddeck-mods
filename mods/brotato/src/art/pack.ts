import { partReader } from "./part.ts";

/**
 * Reads single pictures out of Brotato.pck, the archive (Godot 3, format 1) that holds nearly all of the game. It is
 * 280 MB, so only its list and the pictures on screen are read. Where parts of a file cannot be had there are no pictures.
 */
interface Place {
  at: number;
  length: number;
}
type Get = (url: string, init: RequestInit) => Promise<Response>;

const LONGEST_LIST = 16 << 20;
const LARGEST_PICTURE = 8 << 20;
const text = new TextDecoder();

function body(answer: Response): ReadableStreamDefaultReader<Uint8Array> {
  if (answer.ok && answer.body) return answer.body.getReader();
  void answer.body?.cancel().catch(() => {}); // or the request stays open
  throw new Error(`the archive could not be opened (${answer.status})`);
}

/** The list at the start of the archive, read until it ends. Only the pictures and the notes that lead to them are kept. */
async function readList(answer: Response): Promise<Map<string, Place>> {
  const reader = body(answer);
  const list = new Map<string, Place>();
  let bytes = new Uint8Array(2 << 20);
  let size = 0;
  let at = 88;
  let read = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) throw new Error("the list of the archive is cut short");
      if (size + value.length > bytes.length) {
        const larger = new Uint8Array(Math.max(bytes.length * 2, size + value.length));
        larger.set(bytes.subarray(0, size));
        bytes = larger;
      }
      bytes.set(value, size);
      size += value.length;
      if (size < 88) continue;
      const view = new DataView(bytes.buffer, 0, size);
      if (view.getUint32(0, true) !== 0x43504447 || view.getUint32(4, true) !== 1) throw new Error("this is not an archive that can be read here");
      const count = view.getUint32(84, true);
      while (read < count && at + 4 <= size) {
        const length = view.getUint32(at, true);
        if (length > 4096) throw new Error("the list of the archive makes no sense");
        if (at + 4 + length + 32 > size) break;
        const path = text.decode(bytes.subarray(at + 4, at + 4 + length)).replace(/\0+$/, "");
        const [start, long] = [view.getBigUint64(at + 4 + length, true), view.getBigUint64(at + 12 + length, true)];
        if (/\.(stex|png\.import)$/.test(path)) list.set(path.replace("res://", ""), { at: Number(start), length: Number(long) });
        at += 4 + length + 32;
        read++;
      }
      if (read === count) return list;
      if (size > LONGEST_LIST) throw new Error("the list of the archive is too long");
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
}

/** The WebP inside one of Godot's texture files. */
export function webp(bytes: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const word = (at: number) => text.decode(bytes.subarray(at, at + 4));
  if (bytes.length < 40 || word(0) !== "GDST" || word(28) !== "WEBP" || word(32) !== "RIFF" || 28 + view.getUint32(24, true) !== bytes.length)
    throw new Error("not a picture that can be read here");
  return bytes.subarray(32);
}

export class Pack {
  private list: Promise<Map<string, Place>> | undefined;
  /** The made files by the name of their source, "armor.png". A few names occur more than once. */
  private made = new Map<string, string[]>();
  private readonly readPart: ReturnType<typeof partReader>;

  constructor(
    private readonly url: string,
    private readonly get: Get = (u, i) => fetch(u, i),
  ) {
    this.readPart = partReader(get);
  }

  /** The picture made from this source file, "items/stats/armor.png". Undefined when the game has none. */
  async picture(path: string): Promise<Uint8Array<ArrayBuffer> | undefined> {
    const list = await (this.list ??= this.open().catch((why) => {
      this.list = undefined; // the next one tries again
      throw why;
    }));
    const made = this.made.get(path.slice(path.lastIndexOf("/") + 1)) ?? [];
    let place = made.length === 1 ? list.get(made[0]!) : undefined;
    const note = made.length > 1 && list.get(`${path}.import`);
    if (note) {
      const target = /path="res:\/\/(\.import\/[^"]+\.stex)"/.exec(text.decode(await this.read(note)))?.[1];
      place = target === undefined ? undefined : list.get(target);
    }
    return place && webp(await this.read(place));
  }

  private async open() {
    const list = await readList(await this.get(this.url, {}));
    for (const path of list.keys()) {
      const name = /^\.import\/(.+)-[0-9a-f]{32}\.stex$/.exec(path)?.[1];
      if (name) this.made.set(name, [...(this.made.get(name) ?? []), path]);
    }
    return list;
  }

  private read({ at, length }: Place): Promise<Uint8Array<ArrayBuffer>> {
    if (length > LARGEST_PICTURE) return Promise.reject(new Error("the picture is too large"));
    return this.readPart(this.url, at, length);
  }
}
