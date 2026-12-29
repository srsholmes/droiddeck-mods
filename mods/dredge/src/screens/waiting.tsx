import type { LinkState } from "@mods/kit";
import { useLinkWords } from "@mods/ui";
import { Quiet } from "../parts/desk.tsx";

const LOGS = "BepInEx/LogOutput.log or BepInEx/plugins/DroidDeckDredge/companion.log";

/** Before the game talks. */
export function WaitingScreen({ link }: { link: LinkState }) {
  const words = useLinkWords(link, "DREDGE", { log: LOGS });
  return words && <Quiet title={words.title} text={words.text} />;
}
