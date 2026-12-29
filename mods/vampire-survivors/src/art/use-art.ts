import { useEffect, useSyncExternalStore } from "react";
import { useGameFile } from "../companion.ts";
import { FILES, getArt, loadArt, watchArt } from "./art.ts";

export const useArt = () => useSyncExternalStore(watchArt, getArt);

/** Reads the pictures once the game part has said which build it is: only then is this the running game's folder. */
export function useArtLoader(ready: boolean) {
  const urls = {
    icons: useGameFile(FILES.icons),
    parts: useGameFile(FILES.parts),
    painting: useGameFile(FILES.painting),
    paintingData: useGameFile(FILES.paintingData),
  };
  useEffect(() => {
    if (ready) void loadArt(urls);
  }, [ready]);
  const { parts, painting } = useArt();
  useEffect(() => {
    const root = document.documentElement;
    const frame = parts.get("frame5_c4");
    if (frame) root.style.setProperty("--frame", `url(${frame.url})`);
    root.classList.toggle("framed", !!frame);
    if (painting) root.style.setProperty("--painting", `url(${painting})`);
    root.classList.toggle("painted", !!painting);
  }, [parts, painting]);
}
