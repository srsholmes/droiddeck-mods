/** Chapter names from the game's own text file, by chapter key: "4" -> Water Hazard. */
export function chapterTitles(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of text.matchAll(/"HL2_Chapter(\d+a?)_Title"\s+"((?:\\.|[^"\\])*)"/gi)) {
    const plain = m[2]!.replace(/\\"/g, "").replace(/\\n/g, " ").trim();
    if (plain) out[m[1]!.toLowerCase()] = calm(plain);
  }
  return out;
}

/** The file shouts. Capitals only at the start of words read faster at a glance. */
const calm = (s: string) => s.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, gap: string, c: string) => gap + c.toUpperCase());
