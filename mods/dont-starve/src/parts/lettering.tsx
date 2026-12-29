import { useEffect, useRef } from "react";
import { layOut, useLettering } from "../art/library.ts";

/**
 * Words in the game's own hand lettering, drawn letter by letter from its font picture.
 * Without that font, or with a letter it lacks, the same words stand in the page's serif.
 */
export function Lettering({ text, size, colour = "#f3e7ce", className = "" }: { text: string; size: number; colour?: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const loaded = useLettering();
  const set = loaded && layOut(loaded.font, text);
  const scale = loaded ? size / loaded.font.size : 1;
  const pad = loaded ? 10 * scale : 0;

  useEffect(() => {
    const el = canvas.current;
    const g = el?.getContext("2d");
    if (!el || !g || !loaded || !set) return;
    const px = scale * (window.devicePixelRatio || 1);
    el.width = Math.ceil((set.width + 20) * px);
    el.height = Math.ceil((loaded.font.line + 20) * px);
    const word = new OffscreenCanvas(el.width, el.height);
    const w = word.getContext("2d")!;
    w.imageSmoothingQuality = "high";
    for (const { glyph, x } of set.places)
      w.drawImage(loaded.sheet, glyph.x, glyph.y, glyph.w, glyph.h, (x + glyph.dx + 10) * px, (glyph.dy + 10) * px, glyph.w * px, glyph.h * px);
    // The letters are white with a black edge: multiplying colours the white and leaves the edge.
    g.drawImage(word, 0, 0);
    g.globalCompositeOperation = "multiply";
    g.fillStyle = colour;
    g.fillRect(0, 0, el.width, el.height);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(word, 0, 0);
  }, [loaded, text, size, colour]);

  if (!loaded || !set)
    return (
      <span className={`inked inline-block font-display font-bold leading-none ${className}`} style={{ fontSize: size * 0.62, color: colour }}>
        {text}
      </span>
    );
  return (
    <span className={`relative inline-block align-middle leading-none ${className}`} data-clip>
      <canvas
        ref={canvas}
        aria-hidden
        className="block"
        style={{
          maxWidth: `calc(100% + ${pad * 1.6}px)`,
          width: (set.width + 20) * scale,
          aspectRatio: `${set.width + 20} / ${loaded.font.line + 20}`,
          margin: `${-pad}px ${-pad * 0.8}px ${-pad}px ${-pad * 0.8}px`,
        }}
      />
      <span className="absolute left-0 top-0 h-px w-px overflow-hidden opacity-0">{text}</span>
    </span>
  );
}
