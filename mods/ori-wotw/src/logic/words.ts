import type { LinkState, TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";

type Hello = TopicData<typeof protocol, "hello">;
type Place = TopicData<typeof protocol, "place">;
export interface Words {
  title: string;
  text: string;
}

export const GAME = "Ori";
export const LOG = "ori-wotw-companion.log";

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** What to say when there is no map to show yet; undefined once Ori is walking about. `long`: two minutes have gone by. */
export function waitingWords(link: LinkState, hello: Hello | undefined, place: Place | undefined, long: boolean): Words | undefined {
  if (link === "port_busy") return { title: "Another companion is in the way", text: "Close it, then start the game again." };
  if (link === "waiting" || !hello)
    return {
      title: `Waiting for ${GAME}`,
      text: long
        ? `Still nothing. Is this companion switched on for the game? ${LOG} in the game's folder says how far it got.`
        : "Start the game with this companion switched on.",
    };
  if (hello.brake)
    return { title: "Reading is switched off", text: `The game closed early three times in a row. Empty ${LOG} in the game's folder to try again.` };
  if (hello.stage < 3)
    return {
      title: `Waiting for ${GAME}`,
      text: long ? `The game is running, but nothing can be read from it. ${LOG} in the game's folder says why.` : "The game is starting.",
    };
  if (place?.area !== undefined) return undefined;
  if (place?.doing === "play") return { title: "Where are we?", text: "Ori is not in an area this page knows." };
  if (place?.doing === "menu") return { title: "Ready", text: "Load a save and the map opens here." };
  return { title: "One moment", text: "The map opens as soon as Ori can move." };
}

/** One word over the dimmed map when Ori is not walking about. */
export const pauseWord = (doing: Place["doing"]): string | undefined => ({ play: undefined, scene: "Cut scene", menu: "In a menu", loading: "Loading" })[doing];
