import { type MapFile, type Picture, pixels, readArt, readMap } from "@mods/gta-de";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { useTopic } from "../companion.ts";
import { lamps, type Tile, tiles } from "../logic/night.ts";

/** The helper's folder in the game's folder. */
const OWN = "GTA3DS/";
const FONT = "BankGothicMdBT.ufont";

export interface City {
  tiles: Tile[];
  lamps: [number, number][];
}
interface Art {
  city?: City;
  pictures?: Map<string, Picture>;
}
const Context = createContext<Art>({});

/** The map, pictures and font that the helper took out of the player's own game. Everything works without them. */
export function ArtProvider({ children }: { children: ReactNode }) {
  const files = useTopic("files");
  const [map, setMap] = useState<MapFile>();
  const [pictures, setPictures] = useState<Map<string, Picture>>();
  const { stamp } = files ?? {};
  const mapReady = files?.map === "ready";
  const artReady = files?.art === "ready";

  useEffect(() => {
    if (!mapReady) return;
    let on = true;
    window.droiddeck
      .readGameFile(`${OWN}map.bin`)
      .then((b) => on && setMap(readMap(b)))
      .catch((e: Error) => console.warn(`map: ${e.message}`));
    return () => void (on = false);
  }, [mapReady, stamp]);
  useEffect(() => {
    if (!artReady) return;
    let on = true;
    window.droiddeck
      .readGameFile(`${OWN}art.bin`)
      .then(async (b) => {
        const all = readArt(b);
        const font = all.get(FONT);
        if (font) document.fonts.add(await new FontFace("Bank", font.data.slice().buffer).load());
        if (on) setPictures(all);
      })
      .catch((e: Error) => console.warn(`pictures: ${e.message}`));
    return () => void (on = false);
  }, [artReady, stamp]);

  const city = useMemo(() => {
    if (!map) return undefined;
    const t = tiles(map);
    return t.length ? { tiles: t, lamps: lamps(t, 72) } : undefined;
  }, [map]);
  const value = useMemo(() => ({ city, pictures }), [city, pictures]);
  return <Context value={value}>{children}</Context>;
}

export const useCity = () => useContext(Context).city;

const drawn = new WeakMap<Picture, HTMLCanvasElement>();
export function canvasOf(p: Picture): HTMLCanvasElement {
  let c = drawn.get(p);
  if (!c) {
    c = Object.assign(document.createElement("canvas"), { width: p.width, height: p.height });
    c.getContext("2d")!.putImageData(new ImageData(pixels(p), p.width, p.height), 0, 0);
    drawn.set(p, c);
  }
  return c;
}
/** A picture by its name in the game, or undefined while there is none. */
export function usePicture(name: string | undefined): Picture | undefined {
  const all = useContext(Context).pictures;
  return name ? all?.get(name) : undefined;
}

/** Draws a picture of the game, scaled with CSS. Give it a size with className. */
export function Pic({ name, className, fallback = null }: { name: string; className?: string; fallback?: ReactNode }) {
  const p = usePicture(name);
  if (!p) return fallback;
  return (
    <canvas
      aria-hidden
      className={className}
      width={p.width}
      height={p.height}
      ref={(el) => {
        el?.getContext("2d")?.drawImage(canvasOf(p), 0, 0);
      }}
    />
  );
}
