import { UNSUPPORTED, type LinkWords } from "@mods/ui";
import type { Wait } from "../logic/view.ts";
import { MessageScreen } from "./message.tsx";

const WORDS: Record<Exclude<Wait, "link">, { title: string; text: string }> = {
  starting: { title: "BioShock 2 is starting", text: "Nothing is read until it is up." },
  menu: { title: "At the main menu", text: "Or still loading. Your map and goals show up here once you play." },
  loading: { title: "Loading", text: "Your map shows up here in a moment." },
  reading: { title: "Reading the game", text: "The first time takes up to half a minute." },
  other: { title: "Main story only, for now", text: "The game is fine; nothing of this part is read." },
  unsupported: UNSUPPORTED,
  stopped: { title: "The companion has stopped", text: "The game goes on without it. Setup says why. Start the game again to try once more." },
};

/** What to say while there is nothing of the game to show. The link's own words come first: a quiet game is not "at the menu". */
export function WaitingScreen({ wait, words }: { wait: Wait; words: LinkWords | undefined }) {
  if (words) return <MessageScreen title={words.title} text={words.kind === "quiet" ? undefined : words.text} />;
  return wait === "link" ? null : <MessageScreen {...WORDS[wait]} />;
}
