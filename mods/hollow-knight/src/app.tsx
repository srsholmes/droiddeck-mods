import { LinkGate } from "@mods/ui";
import { useState } from "react";
import { ArtProvider } from "./art.tsx";
import { useLink, useTopic } from "./companion.ts";
import { Backdrop, Nav, Quiet, type TabKey } from "./frame.tsx";
import { CharmsScreen } from "./screens/charms.tsx";
import { FindsScreen } from "./screens/finds.tsx";
import { MapScreen } from "./screens/map.tsx";
import { MoreScreen } from "./screens/more.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { SettingsProvider } from "./settings.tsx";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  return (
    <SettingsProvider>
      <ArtProvider>
        <Screens />
      </ArtProvider>
    </SettingsProvider>
  );
}

function Screens() {
  const link = useLink();
  const status = useTopic("status");
  const here = useTopic("here");
  const [tab, setTab] = useState<TabKey>("map");

  if (link === "waiting" || link === "port_busy")
    return (
      <Backdrop zone={undefined} strong>
        <WaitingScreen busy={link === "port_busy"} />
      </Backdrop>
    );
  const playing = status?.stage === "playing";
  return (
    <LinkGate link={link} game="Hollow Knight">
      <Backdrop zone={here?.zone} strong={!playing && tab !== "more"}>
        <div className="flex h-full flex-col">
          <main className="min-h-0 flex-1">
            {tab === "more" ? (
              <MoreScreen />
            ) : playing ? (
              <Playing tab={tab} />
            ) : (
              <Quiet title="Hollow Knight" text={status ? "Connected. Choose your save." : "Connected. Waiting for the first news."} />
            )}
          </main>
          <Nav active={tab} onChange={setTab} />
        </div>
      </Backdrop>
    </LinkGate>
  );
}

function Playing({ tab }: { tab: Exclude<TabKey, "more"> }) {
  const here = useTopic("here");
  const map = useTopic("map");
  const charms = useTopic("charms");
  const finds = useTopic("finds");
  const parts = useTopic("status")?.parts;
  if (tab === "map") return <MapScreen />;
  if (tab === "charms" && charms) return <CharmsScreen charms={charms} />;
  if (tab === "finds" && finds) return <FindsScreen finds={finds} map={map} zone={here?.zone} />;
  const off = parts?.[tab] === "off";
  return (
    <Quiet
      title={off ? "Not in this version" : "One moment"}
      text={off ? "The mod could not read this from your version of the game. The More tab has the details." : "Reading your save."}
    />
  );
}
