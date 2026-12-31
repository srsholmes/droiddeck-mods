import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useGameFile, useTopic } from "../companion.ts";

const FOLDER = "BepInEx/plugins/DroidDeckCultOfTheLamb/art/";

/** ms */
const RETRY = 10_000;

type Find = (name: string | undefined) => string | undefined;
const Pictures = createContext<Find>(() => undefined);

/**
 * Hands out the pictures the mod copied from the player's own game, as addresses. One is loaded when it is first asked for,
 * and handed out only once it is there, so that nobody draws a broken one.
 */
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
  // Files are used again for other pictures, each time under a new address: the old ones go.
  useEffect(() => {
    const now = new Set(Object.values(art?.pics ?? {}).map((file) => `${base}${file}&v=${art!.stamp}`));
    for (const url of images.current.keys()) if (!now.has(url)) images.current.delete(url);
  }, [art, base]);
  const find = useMemo<Find>(
    () => (name) => {
      const file = name ? art?.pics[name] : undefined; // such as "017.png?3"
      if (!file) return undefined;
      const url = `${base}${file}&v=${art!.stamp}`;
      let image = images.current.get(url);
      if (!image) {
        image = new Image();
        images.current.set(url, image);
        image.onload = () => alive.current && setLoaded((n) => n + 1);
        image.onerror = () => setTimeout(() => alive.current && images.current.delete(url) && setLoaded((n) => n + 1), RETRY);
        image.src = url;
      }
      return image.complete && image.naturalWidth > 1 ? url : undefined;
    },
    // A new function when a picture has arrived, so that whoever draws, draws again.
    [art, base, loaded],
  );
  return <Pictures value={find}>{children}</Pictures>;
}

/** The address of a picture, once it is loaded. */
export const usePicture = (name: string | undefined): string | undefined => useContext(Pictures)(name);

/** A picture whole in its box, or what stands in for it. */
export function Pic({ name, className = "", instead = null }: { name: string | undefined; className?: string; instead?: ReactNode }) {
  const url = usePicture(name);
  return url ? <img src={url} alt="" draggable={false} className={`inked object-contain ${className}`} /> : instead;
}
