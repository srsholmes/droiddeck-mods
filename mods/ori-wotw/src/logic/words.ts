import type { TopicData } from "@mods/kit";
import type { LinkWords } from "@mods/ui";
import type { protocol } from "../protocol.ts";

type Hello = TopicData<typeof protocol, "hello">;
type Place = TopicData<typeof protocol, "place">;
export type Words = Pick<LinkWords, "title" | "text">;

export const GAME = "Ori and the Will of the Wisps";
export const LOG = "ori-wotw-companion.log";

/** What to say when the game talks but there is no map to show yet. `long`: it has been like this for two minutes. */
export function waitingWords(hello: Hello | undefined, place: Place | undefined, long: boolean): Words {
  if (hello?.brake)
    return { title: "Reading is switched off", text: `The game closed early three times in a row. Empty ${LOG} in the game's folder to try again.` };
  if (!hello || hello.stage < 3)
    return {
      title: `Waiting for ${GAME}`,
      text: long ? `The game is running, but nothing can be read from it. ${LOG} in the game's folder says why.` : "The game is starting.",
    };
  if (place?.doing === "play") return { title: "Where are we?", text: "Ori is not in an area this page knows." };
  if (place?.doing === "menu") return { title: "Ready", text: "Load a save and the map opens here." };
  return { title: "One moment", text: "The map opens as soon as Ori can move." };
}

/** A word over the dimmed map when it does not show where Ori is now. */
export function pauseWord({ doing, area }: Place): string | undefined {
  if (doing === "play") return area === undefined ? "Ori has left this map" : undefined;
  return { scene: "Cut scene", menu: "In a menu", loading: "Loading" }[doing];
}

/** The game part has stopped reading this for good, so what the page still has of it may be old. */
export const gaveUp = (hello: Hello | undefined, topic: keyof (typeof protocol)["topics"]) => hello?.off.includes(`${topic}: it kept failing`) ?? false;
