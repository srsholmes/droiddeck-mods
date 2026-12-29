export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const attributes = (tag: string) => Object.fromEntries([...tag.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1]!, m[2]!]));

/** The game's atlas list: names with positions as shares of the texture, measured from the bottom. */
export function readAtlas(xml: string, width: number, height: number): Map<string, Rect> {
  const found = new Map<string, Rect>();
  for (const [tag] of xml.matchAll(/<Element [^>]*>/g)) {
    const a = attributes(tag);
    const [u1, u2, v1, v2] = [a.u1, a.u2, a.v1, a.v2].map(Number) as [number, number, number, number];
    const x = Math.round(u1 * width);
    const y = Math.round((1 - v2) * height);
    const w = Math.round(u2 * width) - x;
    const h = Math.round((1 - v1) * height) - y;
    if (a.name && w > 0 && h > 0 && x >= 0 && y >= 0 && x + w <= width && y + h <= height) found.set(a.name.replace(/\.tex$/, ""), { x, y, w, h });
  }
  return found;
}

export interface Glyph extends Rect {
  dx: number;
  dy: number;
  advance: number;
}

export interface BitmapFont {
  size: number;
  /** Line height and baseline in the same pixels as the glyphs. */
  line: number;
  base: number;
  glyphs: Map<number, Glyph>;
}

/** The game's lettering: a BMFont list next to its texture. */
export function readFont(xml: string): BitmapFont {
  const common = attributes(xml.match(/<common [^>]*>/)?.[0] ?? "");
  const info = attributes(xml.match(/<info [^>]*>/)?.[0] ?? "");
  const glyphs = new Map<number, Glyph>();
  for (const [tag] of xml.matchAll(/<char [^>]*>/g)) {
    const a = attributes(tag);
    const n = (key: string) => Number(a[key] ?? 0);
    glyphs.set(n("id"), { x: n("x"), y: n("y"), w: n("width"), h: n("height"), dx: n("xoffset"), dy: n("yoffset"), advance: n("xadvance") });
  }
  if (!glyphs.size || !common.lineHeight) throw new Error("not a font list");
  return { size: Number(info.size), line: Number(common.lineHeight), base: Number(common.base), glyphs };
}

/** Where each letter goes. Undefined when the font lacks one, so the page can fall back to its own text. */
export function layOut(font: BitmapFont, text: string): { width: number; places: { glyph: Glyph; x: number }[] } | undefined {
  let x = 0;
  const places: { glyph: Glyph; x: number }[] = [];
  for (const char of text) {
    const glyph = font.glyphs.get(char.codePointAt(0)!);
    if (!glyph) return undefined;
    places.push({ glyph, x });
    x += glyph.advance;
  }
  return { width: x, places };
}
