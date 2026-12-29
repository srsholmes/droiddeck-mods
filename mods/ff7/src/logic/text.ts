import type { Bytes } from "./bytes.ts";

// The font's codes 0x60 to 0xBF. A space where it has no letter. From ff7-recomp-android (GPL-3.0).
const HIGH = "ÄÁÇÉÑÖÜáàâäãåçéè" + "êëíìîïñóòôöõúùûü" + " °¢£ÙÛ¶ß®©™´¨≠ÆØ" + "∞±≤≥¥µ∂ΣΠπ ªºΩæø" + "¿¡¬√ƒ≈∆«»… ÀÃÕŒœ" + "–—“”‘’÷◊ÿŸ  ‹›  ";

/** FF7's own text code to a string, up to its end mark (0xFF). Control codes are left out. */
export function ff7Text(b: Bytes, at: number, max: number): string {
  let s = "";
  for (let i = at; i < at + max && i < b.length; i++) {
    const c = b.u8(i);
    if (c === 0xff) break;
    if (c <= 0x5e) s += String.fromCharCode(c + 0x20);
    else if (c >= 0x60 && c < 0xc0) {
      // some menu mods put an icon glyph before a name ("[icon]Potion")
      const next = i + 1 < b.length ? b.u8(i + 1) : 0xff;
      if (i === at && next >= 0x10 && next <= 0x3a) continue;
      s += HIGH[c - 0x60]!.trim();
    }
  }
  return s.trim();
}
