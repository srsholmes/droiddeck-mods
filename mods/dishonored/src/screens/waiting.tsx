import { UNSUPPORTED, type LinkWords } from "@mods/ui";
import type { Wait } from "../logic/view.ts";
import { MessageScreen } from "./message.tsx";

const WORDS: Record<Exclude<Wait, "link">, { title: string; text: string }> = {
  starting: { title: "Dishonored is starting", text: "Nothing is read until it is up." },
  menu: { title: "No mission open", text: "At the main menu, or still loading. What you are doing shows up here once you play." },
  loading: { title: "Loading", text: "Your mission shows up here in a moment." },
  reading: { title: "Reading the game", text: "The first time takes up to half a minute." },
  other: { title: "Only Corvo's story, for now", text: "Someone else is being played. The game is fine; nothing of it is read." },
  unsupported: UNSUPPORTED,
  stopped: { title: "The companion has stopped", text: "The game goes on without it. Setup says why. Start the game again to try once more." },
};

/** What to say while there is nothing of the game to show. The link's own words come first: a quiet game is not "at the menu". */
export function WaitingScreen({ wait, words }: { wait: Wait; words: LinkWords | undefined }) {
  if (words) return <MessageScreen title={words.title} text={words.kind === "quiet" ? undefined : words.text} />;
  return wait === "link" ? null : <MessageScreen {...WORDS[wait]} />;
}
