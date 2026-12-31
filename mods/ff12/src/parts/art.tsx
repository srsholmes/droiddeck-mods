import { usePiece } from "@mods/art/react";
import { useEffect, useSyncExternalStore } from "react";
import { pictureUrl } from "../art/paint.ts";
import { createArt } from "../art/store.ts";
import { useGameFile, useTopic } from "../companion.ts";

const art = createArt(pictureUrl);
const { shelf, regions } = art;

/** The game's own names and tables, once they are there. */
export const useLibrary = () => useSyncExternalStore(shelf.subscribe, art.library);
/** DroidDeck may be told not to let the page read the game's files. */
const mayRead = () => window.droiddeck.info.gameFiles;
/** Why nothing of the game's files is here. */
export const useArtFailure = () => useSyncExternalStore(shelf.subscribe, () => (mayRead() ? shelf.why("core") : "this page may not read the game’s files"));
/** The address of one of the game's 29 map symbols. */
export const useSymbol = (type: number) => usePiece(shelf, `symbol:${type}`);

/** The map files that could not be read. */
export const useMapFailures = () => useSyncExternalStore(regions.subscribe, regions.failures);

const fileOf = (index: number) => `map${String(index).padStart(2, "0")}`;

/** The map file of a region, by its place among the layouts. */
export function useRegion(index: number | undefined) {
  const name = index === undefined ? undefined : fileOf(index);
  const ready = useTopic("art")?.ready;
  const region = useSyncExternalStore(regions.subscribe, () => regions.get(name));
  useEffect(() => {
    if (name) regions.want(name);
  }, [name, ready]);
  return region;
}

/** All files are copied, or were tried, and this region's is not among them. */
export function useRegionAbsent(index: number | undefined) {
  const art = useTopic("art");
  return index !== undefined && index >= 0 && (art?.state === "ready" || art?.state === "failed") && !art.ready.includes(fileOf(index));
}

/** Hands the finished cache files to the loader. Render once, before everything that shows them. */
export function ArtLoader() {
  const files = useTopic("art")?.ready;
  const core = useGameFile("x64/FF12DS/cache/core.bin");
  useEffect(() => {
    if (files && mayRead()) art.offer(files, (name) => core.replace("core.bin", `${name}.bin`));
  }, [files, core]);
  return null;
}
