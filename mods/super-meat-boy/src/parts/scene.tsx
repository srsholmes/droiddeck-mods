import { useSize } from "@mods/ui";
import { useEffect, useRef } from "react";
import { paint } from "../art/paint.ts";

/** A chapter's land, filling the box it stands in. Drawn again only when the chapter, the world or the size changes. */
export function Scene({ chapter, dark, className = "" }: { chapter: number; dark: boolean; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height } = useSize(box) ?? {};
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx || !width || !height) return;
    const sharp = Math.min(2, window.devicePixelRatio);
    el.width = Math.round(width * sharp);
    el.height = Math.round(height * sharp);
    paint(ctx, el.width, el.height, chapter, dark);
  }, [chapter, dark, width, height]);
  return (
    <div ref={box} aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
