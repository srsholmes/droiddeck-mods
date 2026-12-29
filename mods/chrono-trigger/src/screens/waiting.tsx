import type { LinkState, TopicData } from "@mods/kit";
import { UNSUPPORTED, useLinkWords } from "@mods/ui";
import type { protocol } from "../protocol.ts";
import { PlainButton, StateScreen } from "./state.tsx";

type Scene = TopicData<typeof protocol, "scene">["at"];
const GAME = "Chrono Trigger";
const START = "Start the game and load a save. This screen wakes up by itself.";
/** What to say while the helper answers but there is no game to show. */
const STATES: Partial<Record<Scene, { title: string; text: string }>> = {
  starting: { title: `Waiting for ${GAME}`, text: "The game is starting." },
  title: { title: "Ready when you are", text: "Load a save and this screen wakes up." },
  unsupported: UNSUPPORTED,
  stopped: { title: "The companion stopped reading", text: "The game itself is fine. Setup says why." },
};

/** Whether there is nothing of the game to show. */
export const isWaiting = (link: LinkState, scene: Scene | undefined) => link === "waiting" || !scene || STATES[scene] !== undefined;

/** Nothing to show yet, or never: which of the reasons it is. */
export function WaitingScreen({ link, scene, onSetup }: { link: LinkState; scene: Scene | undefined; onSetup?: () => void }) {
  const words = useLinkWords(link, GAME, { start: START, log: "CTDS/CTDS.log" });
  const say = words && words.kind !== "quiet" ? words : ((scene && STATES[scene]) ?? { title: `Waiting for ${GAME}`, text: START });
  return (
    <StateScreen title={say.title} text={say.text}>
      {onSetup && <PlainButton onClick={onSetup}>How far is it?</PlainButton>}
    </StateScreen>
  );
}
