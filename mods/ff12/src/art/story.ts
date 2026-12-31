import { Bytes, count } from "./bytes.ts";
import { decode, type Letters } from "./text.ts";

/** The game's own words on where to go, and the hunt journal. After Cybranfox's ObjectivesStep.java (MIT). */

/** Rows of story numbers; see passed() in logic/gates.ts. */
export type Gates = readonly (readonly number[] | undefined)[];

export function readGates(data: Uint8Array): Gates {
  const d = new Bytes(data).need("FLAGROM1");
  return Array.from({ length: count(d.u16(8), 4096, "gates") }, (_, i) => {
    let at = d.u16(10 + 2 * i);
    if (at === 0) return undefined;
    const row: number[] = [];
    do {
      row.push(d.u16(at));
      at += 2;
    } while (!(row.at(-1)! & 0x8000) && row.length < 64);
    if (!(row.at(-1)! & 0x8000)) throw new Error("a gate without an end");
    return row;
  });
}

export interface Direction {
  /** From this point of the story on ... */
  from: number;
  /** ... when this gate is open. */
  gate: number;
  text: string | undefined;
}
/** The line at the bottom of the game's map: "cmap" says when, "gmap" has the texts. Only the main one of the guides is read; the game uses no other. */
export function readDirections(when: Uint8Array, texts: Uint8Array, letters: Letters): Direction[] {
  const d = new Bytes(when).need("cmap");
  const tail = d.u16(10);
  const at = (tail + 2 + 2 * count(d.u16(tail), 8192, "rows") + 3) & ~3;
  const guide = readGuide(texts);
  return Array.from({ length: count(d.u32(at), 4096, "directions") }, (_, i) => {
    const row = at + 4 + 8 * i;
    const raw = d.u8(row + 4) === 0 ? guide[d.u16(row + 6)] : undefined;
    return {
      from: d.u16(row),
      gate: d.u16(row + 2),
      text: raw?.length ? decode(raw, letters) : undefined,
    };
  });
}
function readGuide(data: Uint8Array): (Uint8Array | undefined)[] {
  const d = new Bytes(data).need("gmap");
  const base = d.u16(8);
  return Array.from({ length: count(d.u16(14), 4096, "texts") }, (_, i) => {
    const at = d.u16(16 + 8 * i + 4);
    return at === 0xffff ? undefined : d.text(base + at);
  });
}

export interface Hunt {
  quest: number;
  title: string | undefined;
  /** Half a byte for every five stages: which page of the journal it is at. */
  phases: Uint8Array;
  /** What the journal says at each. Undefined where the text has something in it we can't show. */
  pages: (string | undefined)[];
}
/** "qstd" lists the quests, the second file has the journal of the hunts among them in the same order. */
export function readHunts(
  list: Uint8Array,
  journal: Uint8Array,
  titles: ReadonlyMap<number, Uint8Array>,
  letters: Letters,
  people: ReadonlyMap<number, string>,
): Hunt[] {
  const d = new Bytes(list).need("qstd");
  const j = new Bytes(journal);
  const [texts, phases, rows] = [j.u16(4), j.u16(10), j.u16(14)];
  const hunts: Hunt[] = [];
  for (let i = 0; i < count(d.u16(10), 256, "quests"); i++) {
    const [title, kind] = [d.u32(12 + 8 * i), d.u32(16 + 8 * i)];
    if ((kind & 0xff) !== 1) continue;
    const n = hunts.length;
    if (n >= rows) throw new Error("the journal has fewer hunts than the list");
    const at = j.u16(16 + 20 * n + 4);
    const pages: (string | undefined)[] = [];
    if (texts !== 0xffff && at !== 0xffff) {
      let page: number[] = [];
      const close = () => {
        pages.push(decode(Uint8Array.from(page), letters, people));
        page = [];
      };
      for (const b of j.text(texts + at)) if (b === 3) close(); else page.push(b); // prettier-ignore
      close();
    }
    const raw = titles.get(title);
    hunts.push({
      quest: (kind >>> 8) & 1023,
      title: raw && decode(raw, letters),
      phases: j.cut(phases + 28 * n, phases + 28 * (n + 1)).data,
      pages,
    });
  }
  return hunts;
}
