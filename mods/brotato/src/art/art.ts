import { createShelf } from "@mods/art";
import { usePiece } from "@mods/art/react";
import { useEffect, useSyncExternalStore } from "react";
import { useGameFile, useTopic } from "../companion.ts";
import { Pack } from "./pack.ts";

/** The painting behind the game's own title screen, in its layers, and small things the page draws with. */
const TITLE = "ui/menus/title_screen/title_screen_background/splash_art";
export const PAINTING = { back: `${TITLE}_bg.png`, mist: `${TITLE}_mist_front.png`, light: `${TITLE}_post_processing.png`, potato: `${TITLE}_brotato.png` };
export const MATERIAL = "items/materials/harvesting_icon.png";
export const LOCK = "items/global/locked_icon.png";
export const HEART = "items/stats/max_hp.png";

let pack: Pack | undefined;
let version: string | undefined;
const shelf = createShelf<string>({
  ready: () => pack !== undefined,
  async make(path) {
    const bytes = await pack!.picture(path);
    return bytes && URL.createObjectURL(new Blob([bytes], { type: "image/webp" }));
  },
});

/** Opens the player's own copy of the game. When a game starts, what failed is tried again, and after an update its list is read again. */
export function useArtFrom(): void {
  const url = useGameFile("Brotato.pck");
  const game = useTopic("hello")?.game;
  useEffect(() => {
    if (!window.droiddeck.info.gameFiles) return;
    if (!pack || (game && version && game !== version)) pack = new Pack(url);
    version = game ?? version;
    shelf.again();
  }, [url, game]);
}

/** Address of one of the game's pictures. Undefined until it is read, and for good when it cannot be. */
export const usePicture = (path: string | undefined): string | undefined => usePiece(shelf, path);

/** Why there are no pictures, for the Setup screen. */
export const useWhyNoPictures = (): string | undefined => useSyncExternalStore(shelf.subscribe, () => shelf.why(PAINTING.back));
