import { useOtherVersion } from "@mods/kit/react";
import { SilenceNote } from "@mods/ui";
import { useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { ArtLoader } from "./parts/art.tsx";
import { Rail, type Tab } from "./parts/rail.tsx";
import { GambitsScreen } from "./screens/gambits.tsx";
import { HuntsScreen } from "./screens/hunts.tsx";
import { LicencesScreen } from "./screens/licences.tsx";
import { MapScreen } from "./screens/map.tsx";
import { PartyScreen } from "./screens/party.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";

const SCREENS: Record<Tab, () => React.ReactNode> = {
  map: MapScreen,
  party: PartyScreen,
  gambits: GambitsScreen,
  licences: LicencesScreen,
  hunts: HuntsScreen,
  setup: SetupScreen,
};

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  const otherVersion = useOtherVersion();
  const scene = useTopic("scene")?.at;
  const [tab, open] = useState<Tab>("map");

  const nothing = link === "port_busy" || link === "waiting" || otherVersion || scene !== "field";
  const Screen = nothing && tab !== "setup" ? WaitingScreen : SCREENS[tab];
  const silent = link === "stale" && !nothing && tab !== "setup";
  return (
    <div className="enamel relative flex h-full portrait:flex-col">
      <ArtLoader />
      <Rail open={tab} onOpen={open} />
      <div className={`relative min-h-0 min-w-0 flex-1 ${silent ? "opacity-40" : ""}`}>
        <Screen />
      </div>
      {silent && <SilenceNote link={link} className="plate title absolute left-1/2 top-1/2 z-20 -translate-x-1/3 px-6 py-3 text-[26px] leading-[30px]" />}
    </div>
  );
}
