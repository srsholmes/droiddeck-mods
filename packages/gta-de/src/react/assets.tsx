import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { pixels, readArt, readMap, readRoads, type MapFile, type Picture as Raw } from "../files.ts";
import { houseBetween } from "../logic/houses.ts";
import { network, type Network } from "../logic/route.ts";
import { retry } from "../logic/retry.ts";
import type { Files } from "../protocol.ts";

/** What the helper made from the player's own files. Everything is undefined until it is there, and may stay so. */
export interface Assets {
  map?: MapFile;
  /** The roads, for finding the way. Not every game lists them. */
  roads?: Network;
  /** A picture, unpacked the first time it is asked for. */
  picture(name: string): HTMLCanvasElement | undefined;
  /** A text file, such as the list of districts. */
  text(name: string): string | undefined;
}
const none: Assets = { picture: () => undefined, text: () => undefined };
const Context = createContext<Assets>(none);
export const useAssets = () => useContext(Context);

/**
 * Loads map.bin and art.bin from the helper's folder in the game's folder once the helper says they are ready.
 * fonts: CSS family name to the font's name in art.bin.
 */
export function AssetsProvider({
  folder,
  files,
  fonts,
  children,
}: {
  folder: string;
  files: Files | undefined;
  fonts: Record<string, string>;
  children: ReactNode;
}) {
  const [map, setMap] = useState<MapFile>();
  const [art, setArt] = useState<Map<string, Raw>>();
  const [lettered, setLettered] = useState(0);
  const stamp = files?.stamp;
  useLoad(`${folder}/map.bin`, files?.map === "ready", stamp, (b) => setMap(readMap(b)));
  useLoad(`${folder}/art.bin`, files?.art === "ready", stamp, (b) => {
    const found = readArt(b);
    setArt(found);
    for (const [family, name] of Object.entries(fonts)) {
      const font = found.get(name);
      if (font)
        new FontFace(family, font.data.slice().buffer).load().then(
          (f) => (document.fonts.add(f), setLettered((n) => n + 1)),
          () => {},
        ); // the bundled font stays
    }
  });
  const roads = useMemo(() => {
    const raw = art?.get("roads");
    try {
      const paths = art?.get("paths");
      return raw && network(readRoads(raw.data), paths && readRoads(paths.data), map && ((a, b) => houseBetween(map, a, b)));
    } catch (e) {
      console.warn(`[companion] roads: ${e}`); // the straight line stays
      return undefined;
    }
  }, [art, map]);
  const assets = useMemo<Assets>(() => {
    const made = new Map<string, HTMLCanvasElement>();
    return {
      map,
      roads,
      text(name) {
        const raw = art?.get(name);
        return raw?.kind === "raw" ? new TextDecoder().decode(raw.data) : undefined;
      },
      picture(name) {
        const raw = art?.get(name);
        if (!raw || raw.kind === "raw") return undefined;
        let canvas = made.get(name);
        if (!canvas) {
          canvas = document.createElement("canvas");
          canvas.width = raw.width;
          canvas.height = raw.height;
          canvas.getContext("2d", { willReadFrequently: true })!.putImageData(new ImageData(pixels(raw), raw.width, raw.height), 0, 0);
          made.set(name, canvas);
        }
        return canvas;
      },
    };
  }, [map, art, roads]);
  // the same again once a font is there: the maps paint words with it, and no event says so
  const shown = useMemo(() => ({ ...assets }), [assets, lettered]);
  return <Context value={shown}>{children}</Context>;
}

function useLoad(path: string, ready: boolean, stamp: number | undefined, use: (bytes: ArrayBuffer) => void) {
  const latest = useRef(use);
  latest.current = use;
  useEffect(() => {
    if (!ready) return;
    let gone = false;
    const load = async () => {
      const bytes = await window.droiddeck.readGameFile(path);
      if (!gone) latest.current(bytes);
    };
    retry(load, [1000, 4000, 15000], () => gone).catch((e) => console.warn(`[companion] ${path}: ${e}`));
    return () => void (gone = true);
  }, [path, ready, stamp]);
}

/** One of the game's own pictures, or what to show without it. fit "cover" fills the box and may crop. */
export function Picture({
  name,
  className = "",
  fit = "contain",
  at = "center",
  instead = null,
}: {
  name: string;
  className?: string;
  fit?: "contain" | "cover";
  at?: string;
  instead?: ReactNode;
}) {
  const source = useAssets().picture(name);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!source || !ref.current) return;
    ref.current.width = source.width;
    ref.current.height = source.height;
    ref.current.getContext("2d")!.drawImage(source, 0, 0);
  }, [source]);
  return source ? <canvas ref={ref} aria-hidden className={className} style={{ objectFit: fit, objectPosition: at }} /> : instead;
}
