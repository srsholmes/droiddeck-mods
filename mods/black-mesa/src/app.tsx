import { UNSUPPORTED, useLinkWords } from "@mods/ui";
import { useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { chapterOf } from "./data/chapters.ts";
import { isLow } from "./logic/low.ts";
import { Frame, type TabKey } from "./parts/frame.tsx";
import { PlaceScreen } from "./screens/place.tsx";
import { RefusedScreen } from "./screens/refused.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { SuitScreen } from "./screens/suit.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";

/** The helper's log, from the game's folder. */
const LOG = "BMDS/BMDS.log";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  const words = useLinkWords(link, "Black Mesa", { log: LOG });
  const hello = useTopic("hello");
  const steps = useTopic("steps");
  const stage = useTopic("status")?.stage ?? "starting";
  const vitals = useTopic("vitals");
  const ammo = useTopic("ammo");
  const map = useTopic("place")?.map;
  const [tab, setTab] = useState<TabKey>("suit");

  const waiting = { link, steps };
  if (words && words.kind !== "quiet") return <WaitingScreen title={words.title} text={words.text} steps={steps} />;
  if (stage === "starting") return <WaitingScreen {...waiting} title="Black Mesa is starting" text="The page fills in by itself once you are in the game." />;
  if (stage === "unsupported") return <WaitingScreen {...waiting} {...UNSUPPORTED} />;
  if (stage === "unsafe")
    return (
      <WaitingScreen
        {...waiting}
        title="Not read, to be safe"
        text={`Black Mesa is read only when it surely can't join servers with anti-cheat. This time ${steps?.note ?? "that is not known"}. Close it and start it again from Steam.`}
      />
    );
  if (stage === "stopped")
    return (
      <WaitingScreen
        {...waiting}
        title="Nothing is read any more"
        text={`The game itself is fine. ${LOG} in its folder says why. The next start tries again.`}
      />
    );
  if (stage === "multiplayer")
    return (
      <WaitingScreen link={link} title="Multiplayer" text="This page is for the story. Nothing is shown here. After an online game, start Black Mesa again." />
    );
  if (stage === "menu") return <WaitingScreen link={link} title="Main menu" text="Load a save or start a chapter." />;
  const refused = steps?.player === "failed";
  if (stage === "loading" || (!refused && (!vitals || !ammo)))
    return <WaitingScreen {...waiting} title="Waiting for you" text="Shown while a level is loading." />;

  const chapter = map === undefined ? undefined : chapterOf(map);
  const frame = { chapter: chapter?.number, link, tab, onTab: setTab };
  if (tab === "place")
    return (
      <Frame {...frame}>
        <PlaceScreen chapter={chapter} map={map} />
      </Frame>
    );
  if (tab === "setup")
    return (
      <Frame {...frame}>
        <SetupScreen
          quiet={link === "stale"}
          refused={refused}
          armour={vitals?.armour !== undefined}
          map={map}
          log={LOG}
          note={steps?.note}
          versions={[hello?.exporter && `companion ${hello.exporter}`, hello?.game && `game ${hello.game}`].filter(Boolean).join(", ")}
        />
      </Frame>
    );
  if (refused || !vitals || !ammo)
    return (
      <Frame {...frame}>
        <RefusedScreen />
      </Frame>
    );
  return (
    <Frame {...frame} danger={isLow(vitals.health)}>
      <SuitScreen vitals={vitals} ammo={ammo} place={map === undefined ? "Place not known" : (chapter?.name ?? "Outside the story")} />
    </Frame>
  );
}
