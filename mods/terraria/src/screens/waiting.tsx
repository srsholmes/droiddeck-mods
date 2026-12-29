import type { LinkState } from "@mods/kit";
import { linkWords, useLinkWords } from "@mods/ui";
import { Quiet } from "../parts/frame.tsx";

const HOW = { start: "Start the game from DroidDeck.", log: "DroidDeckTerraria/companion.log" };

/** The link is not there, or not yet, or has gone quiet before a world was open. */
export function WaitingScreen({ link }: { link: LinkState }) {
  // Connected, but the first status is still on its way: that is waiting too.
  const words = useLinkWords(link, "Terraria", HOW) ?? linkWords("waiting", "Terraria", HOW)!;
  const text = words.kind === "quiet" ? "The game may have closed. This page comes back by itself." : words.text;
  return <Quiet logo={words.kind === "waiting" || words.kind === "quiet"} title={words.title} text={text} />;
}
