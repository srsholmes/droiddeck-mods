import type { LinkState } from "@mods/kit";
import { UNSUPPORTED, useLinkWords } from "@mods/ui";
import type { Scene } from "../protocol.ts";
import { StateScreen } from "./state.tsx";

const GAME = "FINAL FANTASY TACTICS";
const START = "Load a save and this screen wakes up.";
const WAITING = { title: `Waiting for ${GAME}`, text: START };
/** What to say while the helper answers but there is nothing to show. */
const STATES: Partial<Record<Scene, { title: string; text: string }>> = {
  launcher: { ...WAITING, text: "Choose the enhanced version to begin." },
  starting: { ...WAITING, text: "The game is starting." },
  classic: { title: "This is the classic version", text: "The companion works with the enhanced one. The game itself is fine." },
  unsupported: UNSUPPORTED,
  stopped: { title: "The companion stopped reading", text: "The game itself is fine. Setup says why." },
};

/** Nothing to show yet, or never: which of the reasons it is. */
export function WaitingScreen({ link, scene, onSetup }: { link: LinkState; scene: Scene | undefined; onSetup: () => void }) {
  const words = useLinkWords(link, GAME, { start: START, log: "FFTDS/FFTDS.log" });
  if (words && words.kind !== "quiet") return <StateScreen title={words.title} text={words.text} onSetup={words.kind === "waiting" ? onSetup : undefined} />;
  return <StateScreen {...((scene && STATES[scene]) ?? WAITING)} onSetup={onSetup} />;
}
