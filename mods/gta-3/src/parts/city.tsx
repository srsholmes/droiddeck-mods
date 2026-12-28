import { useEffect, useRef, useState } from "react";
import type { Spot } from "../logic/geo.ts";
import { canvasOf, type City, usePicture } from "./art.tsx";
import { paint } from "./scene.ts";

/** Painted around the view, so that a drive doesn't mean a new picture every second. CSS px. */
const MARGIN = 160;

/** The painted city behind the markers. It is painted now and then, and only moved in between. */
export function CityMap({ city, at, scale, width, height, slide }: { city: City; at: Spot; scale: number; width: number; height: number; slide: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const ink = usePicture("T_UI_PauseMenu_bg_BC");
  const [middle, setMiddle] = useState(at);
  if (Math.max(Math.abs(at.x - middle.x), Math.abs(at.y - middle.y)) * scale > MARGIN * 0.75) setMiddle(at);
  const w = width + 2 * MARGIN;
  const h = height + 2 * MARGIN;
  useEffect(() => {
    if (ref.current) paint(ref.current, city, { ...middle, width: w, height: h, scale }, Math.min(devicePixelRatio, 2), ink && canvasOf(ink));
  }, [city, middle, w, h, scale, ink]);
  return (
    <div className="absolute left-1/2 top-1/2" style={{ transform: `translate(${-at.x * scale}px, ${at.y * scale}px)`, transition: slide }}>
      <canvas ref={ref} className="absolute max-w-none" style={{ width: w, height: h, left: middle.x * scale - w / 2, top: -middle.y * scale - h / 2 }} />
    </div>
  );
}

/** While the map is being made, or can't be: a street grid, so that movement can still be seen. */
export function Grid({ at, scale, slide }: { at: Spot; scale: number; slide: string }) {
  const step = 100 * scale;
  return (
    <div
      className="absolute inset-0 bg-panel/60"
      style={{
        backgroundImage: "linear-gradient(#7d93a640 2px, #0000 2px), linear-gradient(90deg, #7d93a640 2px, #0000 2px)",
        backgroundSize: `${step}px ${step}px`,
        backgroundPosition: `calc(50% + ${(-at.x * scale).toFixed(1)}px) calc(50% + ${(at.y * scale).toFixed(1)}px)`,
        transition: slide.replace("transform", "background-position"),
      }}
    />
  );
}
