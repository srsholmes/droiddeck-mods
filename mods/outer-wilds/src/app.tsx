import { LinkGate } from "@mods/ui";
import { useState } from "react";
import { ArtProvider } from "./art.tsx";
import { useLink, useTopic } from "./companion.ts";
import { Backdrop, Nav, Quiet, Strip, type TabKey } from "./frame.tsx";
import { LogScreen } from "./screens/log.tsx";
import { MoreScreen } from "./screens/more.tsx";
import { ShipScreen } from "./screens/ship.tsx";
import { SkyScreen } from "./screens/sky.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { SettingsProvider } from "./settings.tsx";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  return (
    <SettingsProvider>
      <ArtProvider>
        <Backdrop>
          <Screens />
        </Backdrop>
      </ArtProvider>
    </SettingsProvider>
  );
}

function Screens() {
  const link = useLink();
  const stage = useTopic("status")?.stage;
  const [tab, setTab] = useState<TabKey>("log");
  const [planet, setPlanet] = useState<string>();

  if (link === "waiting" || link === "port_busy") return <WaitingScreen busy={link === "port_busy"} />;
  return (
    <LinkGate link={link} game="Outer Wilds">
      <div className="flex h-full flex-col">
        {stage === "playing" && <Strip />}
        <main className="min-h-0 flex-1">
          {tab === "more" ? (
            <MoreScreen />
          ) : (
            <Playing
              tab={tab}
              planet={planet}
              onPlanet={(id) => {
                setPlanet(id);
                setTab("log");
              }}
            />
          )}
        </main>
        <Nav
          active={tab}
          onChange={(next) => {
            setPlanet(undefined);
            setTab(next);
          }}
        />
      </div>
    </LinkGate>
  );
}

function Playing({ tab, planet, onPlanet }: { tab: Exclude<TabKey, "more">; planet: string | undefined; onPlanet: (id: string) => void }) {
  const status = useTopic("status");
  const log = useTopic("log");
  const sky = useTopic("sky");
  const ship = useTopic("ship");
  if (!status) return <Quiet title="Outer Wilds" text="Connected. Waiting for the first news." />;
  if (status.stage === "stopped") return <Quiet title="The mod has stopped" text="The game goes on without it. The More tab says what went wrong." />;
  if (status.stage === "title") return <Quiet title="Outer Wilds" text="Connected. Choose your expedition." />;
  if (status.parts[tab] === "off")
    return <Quiet title="Not in this version" text="The mod could not read this from your version of the game. The More tab has the details." />;
  // The log is still true while the next loop loads. Where things are and what is broken is not.
  if (tab === "log" && log && log.entries.length > 0) return <LogScreen key={planet} log={log} planet={planet} />;
  if (status.stage === "loading") return <Quiet title="One moment" text="Opening your eyes." />;
  if (status.stage === "elsewhere") return <Quiet title="Out of reach" text="There is nothing to show here. Your log is safe." />;
  if (tab === "sky" && sky && log) return <SkyScreen sky={sky} log={log} onPlanet={onPlanet} />;
  if (tab === "ship" && ship) return <ShipScreen ship={ship} />;
  return <Quiet title="One moment" text="Reading the game." />;
}
