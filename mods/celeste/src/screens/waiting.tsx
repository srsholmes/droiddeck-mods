import { useTopic } from "../companion.ts";
import { Note } from "../paper.tsx";

/** Nothing to show yet, with the reason. */
export function WaitingScreen({ why }: { why: "busy" | "starting" | "menu" | "chapter" | "quiet" | "stopped" }) {
  const status = useTopic("status");
  const off = Object.entries(status?.parts ?? {}).filter(([, s]) => s === "off");
  if (why === "busy")
    return (
      <Note title="The line is taken" alone>
        <p>Another program uses this companion's port. Close it, then start Celeste again.</p>
      </Note>
    );
  if (why === "starting")
    return (
      <Note title="Waiting for Celeste" alone>
        <p>Start the game from DroidDeck. If it runs and this stays, DroidDeckCeleste/companion.log says why.</p>
      </Note>
    );
  if (why === "menu")
    return (
      <Note title="Ready to climb">
        <p>Enter a chapter, and its map opens here.</p>
      </Note>
    );
  if (why === "stopped")
    return (
      <Note title="The companion stopped">
        <p>Something in the game could not be read. The game goes on without it. Start it again to try once more; the settings page says why.</p>
      </Note>
    );
  if (why === "quiet")
    return (
      <Note title="The game has gone quiet">
        <p>It may have closed. This page comes back by itself.</p>
      </Note>
    );
  return (
    <Note title={off.length ? "No map this time" : "Unfolding the map"}>
      <p>{off.length ? "The companion cannot read this version of the game. The settings page says which part is off." : "One moment."}</p>
    </Note>
  );
}
