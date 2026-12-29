import type { LinkState, TopicData } from "@mods/kit";
import { UNSUPPORTED, useLinkWords } from "@mods/ui";
import type { Tab } from "../logic/view.ts";
import type { protocol } from "../protocol.ts";
import { PlainButton, StateScreen } from "./state.tsx";

type Scene = TopicData<typeof protocol, "scene">["at"];
const GAME = "Final Fantasy X";
const START = "Load a save and this screen wakes up.";
const WAITING = { title: `Waiting for ${GAME}`, text: START };
/** What to say while the helper answers but there is no game to show. */
const STATES: Partial<Record<Scene, { title: string; text: string }>> = {
  launcher: { ...WAITING, text: "Choose Final Fantasy X in the launcher." },
  starting: { ...WAITING, text: "The game is starting." },
  x2: { title: "This companion is for Final Fantasy X", text: "X-2 is running. It is left alone." },
  unsupported: UNSUPPORTED,
  stopped: { title: "The companion stopped reading", text: "The game itself is fine. Setup says why." },
};

/** Nothing to show yet, or never: which of the reasons it is. */
export function WaitingScreen({ link, scene, onTap }: { link: LinkState; scene: Scene | undefined; onTap?: (tab: Tab) => void }) {
  const words = useLinkWords(link, GAME, { start: START, log: "FFXDS/FFXDS.log" });
  const say = words && words.kind !== "quiet" ? words : ((scene && STATES[scene]) ?? WAITING);
  return (
    <StateScreen title={say.title} text={say.text}>
      {onTap && (
        <>
          <PlainButton onClick={() => onTap("setup")}>Setup</PlainButton>
          <PlainButton onClick={() => onTap("settings")}>Settings</PlainButton>
        </>
      )}
    </StateScreen>
  );
}
