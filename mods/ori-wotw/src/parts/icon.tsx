import type { Art } from "../art/use-art.ts";
import { Drawn, type glyphs } from "./glyph.tsx";

interface Props {
  art: Art;
  texture?: string | undefined;
  glyph: keyof typeof glyphs;
  /** Shown instead of our drawing, for things we have no drawing of: the first letter of this. */
  letter?: string | undefined;
  className?: string;
}

/** The game's picture, or our drawing until it is there. */
export function Icon({ art, texture, glyph, letter, className = "" }: Props) {
  const url = texture && art.url(texture);
  if (!url && letter)
    return (
      <span aria-hidden="true" className={`shade grid place-items-center font-display text-[1.9em] leading-none ${className}`}>
        {letter[0]}
      </span>
    );
  return url ? <img src={url} alt="" draggable={false} className={`lit object-contain ${className}`} /> : <Drawn glyph={glyph} className={className} />;
}
