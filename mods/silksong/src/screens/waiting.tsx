import type { LinkState } from "@mods/kit";
import { useLinkWords } from "@mods/ui";
import { Quiet } from "../parts/frame.tsx";

const LOGS = "BepInEx/LogOutput.log or BepInEx/plugins/DroidDeckSilksong/companion.log";

/** Before the game talks: over the cave, not on LinkGate's plain panel. */
export function WaitingScreen({ link }: { link: LinkState }) {
  const words = useLinkWords(link, "Silksong", { log: LOGS });
  return words && <Quiet title={words.title} text={words.text} />;
}
