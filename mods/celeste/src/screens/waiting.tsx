import type { LinkState } from "@mods/kit";
import { linkWords, useLinkWords } from "@mods/ui";
import { useTopic } from "../companion.ts";
import { Note } from "../parts/paper.tsx";

const HOW = { start: "Start the game from DroidDeck.", log: "DroidDeckCeleste/companion.log" };

/** The link is not there, or not yet, or has gone quiet before there was a map. */
export function LinkScreen({ link }: { link: LinkState }) {
  // Connected, but the first status is still on its way: that is waiting too.
  const words = useLinkWords(link, "Celeste", HOW) ?? linkWords("waiting", "Celeste", HOW)!;
  return (
    <Note title={words.title} alone={words.kind !== "quiet"}>
      <p>{words.kind === "quiet" ? "The game may have closed. This page comes back by itself." : words.text}</p>
    </Note>
  );
}

/** Connected, but no map to show, with the reason. */
export function WaitingScreen({ why }: { why: "menu" | "chapter" | "stopped" }) {
  const status = useTopic("status");
  const off = Object.entries(status?.parts ?? {}).filter(([, s]) => s === "off");
  if (why === "menu")
    return (
      <Note title="Ready to climb">
        <p>Enter a chapter, and its map opens here.</p>
      </Note>
    );
  if (why === "stopped")
    return (
      <Note title="The companion stopped">
        <p>Something in the game could not be read. The game goes on without it. Start it again to try once more; Setup says why.</p>
      </Note>
    );
  return (
    <Note title={off.length ? "No map this time" : "Unfolding the map"}>
      <p>{off.length ? "The companion cannot read this version of the game. Setup says which part is off." : "One moment."}</p>
    </Note>
  );
}
