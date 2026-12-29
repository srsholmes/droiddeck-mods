import type { Art } from "../art/use-art.ts";
import { Drawn, type glyphs } from "./glyph.tsx";

interface Props {
  art: Art;
  texture?: string | undefined;
  glyph: keyof typeof glyphs;
  /** Shown instead of our drawing, for things we have no drawing of: the first letter of this. */
  letter?: string | undefined;
  /** Lies on the moving map, where it may be over anything. */
  loose?: boolean;
  className?: string;
}

/** The game's picture, or our drawing until it is there. */
export function Icon({ art, texture, glyph, letter, loose, className = "" }: Props) {
  const mark = loose ? undefined : "";
  const url = texture && art.url(texture);
  if (!url && letter)
    return (
      <span data-icon={mark} aria-hidden="true" className={`shade grid place-items-center font-display text-[1.9em] leading-none ${className}`}>
        {letter[0]}
      </span>
    );
  if (url) return <img data-icon={mark} src={url} alt="" draggable={false} className={`lit object-contain ${className}`} />;
  return <Drawn glyph={glyph} mark={mark} className={className} />;
}
