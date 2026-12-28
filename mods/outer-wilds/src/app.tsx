import { LinkGate } from "@mods/ui";
import { useState } from "react";
import { ArtProvider } from "./art/pictures.tsx";
import { useLink, useTopic } from "./companion.ts";
import { Backdrop, Frame, type TabKey } from "./parts/frame.tsx";
import { LogScreen } from "./screens/log.tsx";
import { RestingScreen } from "./screens/resting.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { ShipScreen } from "./screens/ship.tsx";
import { SkyScreen } from "./screens/sky.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  return (
    <ArtProvider>
      <Backdrop>
        <Screens />
      </Backdrop>
    </ArtProvider>
  );
}

function Screens() {
  const link = useLink();
  const playing = useTopic("status")?.stage === "playing";
  const [tab, setTab] = useState<TabKey>("log");
  const [planet, setPlanet] = useState<string>();
  const show = (next: TabKey, on?: string) => {
    setPlanet(on);
    setTab(next);
  };

  if (link === "waiting" || link === "port_busy") return <WaitingScreen link={link} />;
  return (
    <LinkGate link={link} game="Outer Wilds">
      <Frame strip={playing} tab={tab} onTab={show}>
        {tab === "setup" ? <SetupScreen /> : <Playing tab={tab} planet={planet} onPlanet={(id) => show("log", id)} />}
      </Frame>
    </LinkGate>
  );
}

function Playing({ tab, planet, onPlanet }: { tab: Exclude<TabKey, "setup">; planet: string | undefined; onPlanet: (id: string) => void }) {
  const status = useTopic("status");
  const log = useTopic("log");
  const sky = useTopic("sky");
  const ship = useTopic("ship");
  const stage = status?.stage;
  // Without the log nothing says which planets may be shown.
  const off = status?.parts[tab] === "off" || (tab === "sky" && status?.parts.log === "off");
  if (!stage || stage === "stopped" || stage === "title" || off) return <RestingScreen stage={stage} off={off} />;
  // The log is still true while the next loop loads. Where things are and what is broken is not.
  if (tab === "log" && log && log.entries.length > 0) return <LogScreen key={planet} log={log} planet={planet} />;
  if (stage === "playing" && tab === "sky" && sky && log) return <SkyScreen sky={sky} log={log} onPlanet={onPlanet} />;
  if (stage === "playing" && tab === "ship" && ship) return <ShipScreen ship={ship} />;
  return <RestingScreen stage={stage} />;
}
