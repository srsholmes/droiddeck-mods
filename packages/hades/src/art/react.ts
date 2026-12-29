import { createContext, useContext, useSyncExternalStore } from "react";
import type { Art } from "./art.ts";

export const ArtContext = createContext<Art | null>(null);

/** The art; the component draws again when a picture arrives. */
export function useArt(): Art {
  const art = useContext(ArtContext);
  if (!art) throw new Error("Render through start()");
  useSyncExternalStore(art.subscribe, () => art.version);
  return art;
}
