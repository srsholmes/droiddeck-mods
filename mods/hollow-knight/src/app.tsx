import { LinkGate } from "@mods/ui";
import { useState } from "react";
import { ArtProvider } from "./art/pictures.tsx";
import { useLink, useTopic } from "./companion.ts";
import { Backdrop, Frame, type TabKey } from "./parts/frame.tsx";
import { CharmsScreen } from "./screens/charms.tsx";
import { FindsScreen } from "./screens/finds.tsx";
import { MapScreen } from "./screens/map.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { NotRead, TitleScreen } from "./screens/title.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  return (
    <ArtProvider>
      <Screens />
    </ArtProvider>
  );
}

function Screens() {
  const link = useLink();
  const playing = useTopic("status")?.stage === "playing";
  const zone = useTopic("here")?.zone;
  const [tab, setTab] = useState<TabKey>("map");

  if (link === "waiting" || link === "port_busy")
    return (
      <Backdrop zone={undefined} strong>
        <WaitingScreen link={link} />
      </Backdrop>
    );
  return (
    <LinkGate link={link} game="Hollow Knight">
      <Frame zone={zone} strong={!playing && tab !== "setup"} tab={tab} onTab={setTab}>
        {tab === "setup" ? <SetupScreen /> : playing ? <Playing tab={tab} /> : <TitleScreen />}
      </Frame>
    </LinkGate>
  );
}

function Playing({ tab }: { tab: Exclude<TabKey, "setup"> }) {
  const here = useTopic("here");
  const map = useTopic("map");
  const charms = useTopic("charms");
  const finds = useTopic("finds");
  const parts = useTopic("status")?.parts;
  if (tab === "map") return <MapScreen />;
  if (tab === "charms" && charms) return <CharmsScreen charms={charms} />;
  if (tab === "finds" && finds) return <FindsScreen finds={finds} map={map} zone={here?.zone} />;
  return <NotRead off={parts?.[tab] === "off"} />;
}
