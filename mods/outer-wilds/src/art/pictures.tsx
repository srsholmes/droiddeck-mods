import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useGameFile, useTopic } from "../companion.ts";
import { painted } from "../parts/paint.ts";

const FOLDER = "BepInEx/plugins/DroidDeckOuterWilds/art/";

export type Picture = HTMLImageElement | HTMLCanvasElement;
type Find = (name: string | undefined) => HTMLImageElement | undefined;
const Pictures = createContext<Find>(() => undefined);

/** Hands out the pictures the mod copied from the player's own game. One is loaded when it is first asked for, and exists only once it is there. */
export function ArtProvider({ children }: { children: ReactNode }) {
  const art = useTopic("art");
  const base = useGameFile(FOLDER);
  const images = useRef(new Map<string, HTMLImageElement>());
  const [loaded, setLoaded] = useState(0);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);
  const find = useMemo<Find>(
    () => (name) => {
      const file = name ? art?.pics[name] : undefined;
      if (!file) return undefined;
      const url = `${base}${file}?v=${art!.stamp}`;
      let image = images.current.get(url);
      if (!image) {
        image = new Image();
        images.current.set(url, image);
        image.onload = () => alive.current && setLoaded((n) => n + 1);
        image.src = url;
      }
      return image.complete && image.naturalWidth > 1 ? image : undefined;
    },
    // A new function when a picture has arrived, so that whoever draws, draws again.
    [art, base, loaded],
  );
  return <Pictures value={find}>{children}</Pictures>;
}

export const usePictures = () => useContext(Pictures);

/** Draws `from` so that it covers the box, cutting what sticks out. */
export function cover(g: CanvasRenderingContext2D, from: Picture, x: number, y: number, w: number, h: number) {
  const [iw, ih] = from instanceof HTMLImageElement ? [from.naturalWidth, from.naturalHeight] : [from.width, from.height];
  const scale = Math.max(w / iw, h / ih);
  const [sw, sh] = [w / scale, h / scale];
  g.drawImage(from, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

/** The game's photos are dark, for a big screen in a dark room. A copy with more light in it, made once. */
export const lifted = (image: HTMLImageElement): HTMLCanvasElement =>
  painted(image.src, image.naturalWidth, image.naturalHeight, (g) => {
    g.filter = "brightness(1.45) contrast(1.04)";
    g.drawImage(image, 0, 0);
  });

/** Draws `from` whole, in the middle of a square. */
export function contain(g: CanvasRenderingContext2D, from: Picture, x: number, y: number, d: number) {
  const [iw, ih] = from instanceof HTMLImageElement ? [from.naturalWidth, from.naturalHeight] : [from.width, from.height];
  const scale = d / Math.max(iw, ih);
  g.drawImage(from, x + (d - iw * scale) / 2, y + (d - ih * scale) / 2, iw * scale, ih * scale);
}

/** A canvas of w by h CSS px, sharp on this panel, painted again when `draw` changes. */
export function Canvas({
  w,
  h,
  draw,
  className,
}: {
  w: number;
  h: number;
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    const g = el?.getContext("2d");
    if (!el || !g || !w || !h) return;
    const dpr = window.devicePixelRatio || 1;
    [el.width, el.height] = [Math.round(w * dpr), Math.round(h * dpr)];
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(g, w, h);
  });
  return <canvas ref={ref} aria-hidden className={className} style={{ width: w, height: h }} />;
}
