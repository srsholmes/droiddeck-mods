import { useArt } from "../art/library.ts";

/** A drawing from the game's HUD font. Draws nothing without the font: the name next to it says it too. */
export function Glyph({ letter, className = "" }: { letter: string; className?: string }) {
  return useArt().hud ? (
    <span aria-hidden className={`hud ${className}`}>
      {letter}
    </span>
  ) : null;
}

/** Digits in the game's HUD face, or in the text face without it. */
export function Digits({ value, className = "" }: { value: number; className?: string }) {
  const { hud } = useArt();
  return <span className={`${hud ? "hud" : "font-display font-light leading-none"} tabular-nums ${className}`}>{value}</span>;
}
