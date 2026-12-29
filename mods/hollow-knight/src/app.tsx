import { LinkGate } from "@mods/ui";
import { useState } from "react";
import { ArtProvider } from "./art/pictures.tsx";
import { useLink, useTellGame, useTopic } from "./companion.ts";
import { live } from "./logic/live.ts";
import { Backdrop, Frame, type TabKey } from "./parts/frame.tsx";
import { Strip } from "./parts/hud.tsx";
import { CharmsScreen } from "./screens/charms.tsx";
import { FindsScreen } from "./screens/finds.tsx";
import { MapScreen } from "./screens/map.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { NotRead, TitleScreen } from "./screens/title.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { places } from "./settings.ts";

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
  const status = useTopic("status");
  const playing = status?.stage === "playing";
  const zone = live(status, "here", useTopic("here"))?.zone;
  const [tab, setTab] = useState<TabKey>("map");
  useTellGame("hide", { parts: places.useHiddenAbove() });

  if (link === "waiting" || link === "port_busy")
    return (
      <Backdrop zone={undefined} strong>
        <WaitingScreen link={link} />
      </Backdrop>
    );
  return (
    <LinkGate link={link} game="Hollow Knight">
      <Frame zone={zone} strong={!playing && tab !== "setup"} tab={tab} onTab={setTab} top={playing && tab !== "map" && <Strip />}>
        {tab === "setup" ? <SetupScreen /> : playing ? <Playing tab={tab} /> : <TitleScreen />}
      </Frame>
    </LinkGate>
  );
}

function Playing({ tab }: { tab: Exclude<TabKey, "setup"> }) {
  const status = useTopic("status");
  const here = live(status, "here", useTopic("here"));
  const map = live(status, "map", useTopic("map"));
  const charms = live(status, "charms", useTopic("charms"));
  const finds = live(status, "finds", useTopic("finds"));
  if (tab === "map") return <MapScreen />;
  if (tab === "charms" && charms) return <CharmsScreen charms={charms} />;
  if (tab === "finds" && finds) return <FindsScreen finds={finds} map={map} zone={here?.zone} />;
  return <NotRead off={status?.parts[tab] === "off"} />;
}
