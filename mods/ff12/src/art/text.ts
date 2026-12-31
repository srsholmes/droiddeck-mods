import { Bytes, count } from "./bytes.ts";

/**
 * The letters of the English game: a byte each, in an order of its own. Those that every text uses are known; the others
 * are in the game's own font table, which gives each byte its letter. After Cybranfox's ObjectivesStep.java (MIT).
 */
export type Letters = ReadonlyMap<number, string>;

/** Enough for nearly every text. */
export const KNOWN: Letters = new Map([
  ...Array.from({ length: 26 }, (_, i) => [0x20 + i, String.fromCharCode(65 + i)] as const),
  ...Array.from({ length: 26 }, (_, i) => [0x3a + i, String.fromCharCode(97 + i)] as const),
  ...Array.from({ length: 10 }, (_, i) => [0x85 + i, String(i)] as const),
  ...([
    [0x04, " "],
    [0x81, "ú"],
    [0x9e, "%"],
    [0xa0, "&"],
    [0xa3, "-"],
    [0xa4, "+"],
    [0xa5, "-"],
    [0xa6, "="],
    [0xa7, ","],
    [0xa8, "."],
    [0xaa, ":"],
    [0xac, "'"],
    [0xb2, "<"],
    [0xc4, "≥"],
  ] as const),
]);

/** font00.dat: 36 bytes a letter from byte 32 on; its UTF-8 is at 4. */
export function readLetters(data: Uint8Array): Letters {
  const d = new Bytes(data);
  const n = count(d.u32(4), 16384, "letters");
  if (d.u32(0) !== 1 || d.u32(36) !== 36 || d.length !== 40 + 36 * n) throw new Error("not the font table we know");
  const letters = new Map<number, string>();
  for (let b = 32; b < Math.min(256, 32 + n); b++) {
    const at = 40 + 36 * (b - 32);
    if (d.u32(at) !== b - 32) throw new Error("the font table is out of order");
    const s = new TextDecoder().decode(data.subarray(at + 4, at + 8)).replace(/\0+$/, "");
    if ([...s].length === 1 && !/[\p{C}\uFFFD]/u.test(s)) letters.set(b, s);
  }
  for (const [b, s] of KNOWN) letters.set(b, s);
  return letters;
}

/**
 * A text of the game, or undefined when it has something in it we can't show, such as a number the game fills in.
 * `people` gives the names that hunts insert.
 */
export function decode(raw: Uint8Array, letters: Letters = KNOWN, people?: ReadonlyMap<number, string>): string | undefined {
  let out = "";
  for (let i = 0; i < raw.length;) {
    if (raw[i] === 15 && raw[i + 1] === 0x20 && raw[i + 2] === 0x81 && i + 4 <= raw.length) {
      i += 4; // a colour
      continue;
    }
    if (people && raw[i] === 15 && raw[i + 1] === 0x38) {
      if (i + 5 > raw.length || (raw[i + 2]! & 7) === 0) return undefined;
      const [a, b, c] = [raw[i + 2]!, raw[i + 3]!, raw[i + 4]!];
      const name = people.get((((b & 0x7f) << 8) | (c & 0x7f) | ((((a & 0xc0) << 7) | (a & 0x20)) << 2)) & 0xbfff);
      if (name === undefined) return undefined;
      out += name;
      i += 5;
      continue;
    }
    const byte = raw[i++]!;
    const letter = byte === 2 ? "\n" : letters.get(byte);
    if (letter === undefined) return undefined;
    out += letter;
  }
  return out.trim();
}

/** "st2e": numbered texts, such as the exits' names and the hunts' titles. */
export function readTexts(data: Uint8Array): Map<number, Uint8Array> {
  const d = new Bytes(data).need("st2e");
  const n = count(d.u32(4), 65536, "texts");
  const rows = d.u32(12);
  const outer = d.u32(20);
  if (d.u32(8) !== 4 || d.u32(outer) !== 1) throw new Error("not the text table we know");
  const base = outer + d.u32(outer + 4);
  if (d.u32(base) !== n) throw new Error("the text table does not fit its rows");
  const texts = new Map<number, Uint8Array>();
  for (let i = 0; i < n; i++) texts.set(d.u32(rows + 4 * i), d.text(base + d.u32(base + 4 + 4 * i)));
  return texts;
}

/** "PLMN": names of all areas, and of the regions they lie in. */
export function readAreas(data: Uint8Array, letters: Letters): Map<number, string> {
  const d = new Bytes(data).need("PLMN");
  const areas = count(d.u32(4), 8192, "areas");
  const names = new Map<number, string>();
  for (let i = 0; i < areas; i++) {
    const at = d.u16(16 + 2 * i);
    if (at === 0) continue;
    const name = decode(d.text(at), letters);
    if (name && !/^[a-z]{3}[-_]/.test(name)) names.set(i, name); // those are the makers' own names of test areas
  }
  return names;
}

/** "NPC0": the names of people that a hunt's text inserts, two forms each; only where both are the same. */
export function readPeople(data: Uint8Array, letters: Letters): Map<number, string> {
  const d = new Bytes(data).need("NPC0");
  const n = count(d.u32(8), 8192, "names");
  const names = new Map<number, string>();
  for (let i = 0; i + 1 < n; i += 2) {
    const [a, b] = [decode(d.text(d.u32(12 + 4 * i)), letters), decode(d.text(d.u32(16 + 4 * i)), letters)];
    if (a && a === b) names.set(i / 2, a);
  }
  return names;
}
