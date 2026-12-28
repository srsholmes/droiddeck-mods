import { useEffect, useRef } from "react";
import { useGallery } from "./pics.tsx";
import { skyOf } from "../art/map-file.ts";
import type { Chapter } from "../protocol.ts";

/** The game's own screen: its skies are painted for this size. */
const W = 320;
const H = 180;

/** The painted layers the game shows behind this room, filling the screen. Dark enough to read on. */
export function Sky({ chapter, room, dim }: { chapter?: Chapter | undefined; room?: string | undefined; dim: number }) {
  const gallery = useGallery();
  const canvas = useRef<HTMLCanvasElement>(null);
  const art = chapter && gallery.chapter?.name === chapter.map ? gallery.chapter : undefined;
  const layers = art && room !== undefined ? skyOf(art.map, room) : [];
  const key = layers.map((l) => l.picture).join();
  const version = gallery.version;
  useEffect(() => {
    const to = canvas.current?.getContext("2d");
    if (!to) return;
    to.clearRect(0, 0, W, H);
    for (const layer of layers) {
      const p = gallery.get(layer.picture);
      if (!p) continue;
      to.globalAlpha = Math.min(1, layer.alpha);
      const y = p.h < H ? Math.max(layer.y, 0) : 0;
      for (let x = 0; x < W; x += Math.max(p.w, 32)) to.drawImage(p.canvas, x + p.left, y + p.top);
    }
    to.globalAlpha = 1;
    // `layers` is new on every draw; its names say whether it changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version, gallery]);
  const base = chapter ? `#${chapter.base}` : "#35518c";
  const accent = chapter ? `#${chapter.accent}` : "#7c4a86";
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden" data-clip>
      <div
        className="absolute inset-0 opacity-60"
        style={{ background: `radial-gradient(120% 90% at 70% 0%, ${accent}, transparent 70%), linear-gradient(#0b1026, ${base})` }}
      />
      <canvas
        ref={canvas}
        width={W}
        height={H}
        className="absolute left-1/2 top-0 h-full min-w-full max-w-none -translate-x-1/2 [image-rendering:pixelated]"
        style={{ aspectRatio: `${W}/${H}` }}
      />
      <div
        className="absolute inset-0 transition-opacity duration-700"
        style={{ background: "linear-gradient(rgb(7 9 24 / 0.35), rgb(7 9 24 / 0.7))", opacity: 0.55 + dim }}
      />
      <div className="absolute inset-0" style={{ background: "radial-gradient(75% 70% at 50% 45%, transparent 40%, rgb(4 5 16 / 0.65))" }} />
    </div>
  );
}
