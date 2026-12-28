import { checks, road, type Player } from "@mods/gta-de";
import { AssetsProvider, useSwitch } from "@mods/gta-de/react";
import { useRef, useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { Index, TABS, type TabKey } from "./parts.tsx";
import { LeftScreen } from "./screens/left.tsx";
import { MapScreen } from "./screens/map.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { TommyScreen } from "./screens/tommy.tsx";
import { WaitScreen } from "./screens/wait.tsx";

/** The game's own letters, from its pak. */
const FONTS = { "GTA Title": "RageItalicCom.ufont", "GTA Number": "GTAVC-Regular.ufont" };
const first = new URLSearchParams(location.search).get("tab") ?? "";

/** Picks the screen. */
export function App() {
  const link = useLink();
  const hello = useTopic("hello");
  const stage = useTopic("stage");
  const files = useTopic("files");
  const player = useTopic("player");
  const status = useTopic("status");
  const blips = useTopic("blips");
  const collect = useTopic("collect");
  const [tab, setTab] = useState<TabKey>(first in TABS ? (first as TabKey) : "map");
  const [near, setNear] = useSwitch("gta-vc.nearest-package");
  const [places, setPlaces] = useSwitch("gta-vc.packages-on-map");
  const me = useLastOutside(player);
  const way = road(link, stage, "Vice City");
  const packages = collect?.groups.find((g) => g.kind === "packages");

  const screen = () => {
    if (tab === "setup")
      return (
        <SetupScreen
          road={way}
          hello={hello}
          stage={stage}
          checks={checks(hello, stage, files, { player: !!player, status: !!status, blips: !!blips, collect: !!collect })}
          near={near}
          onNear={setNear}
          places={places}
          onPlaces={setPlaces}
        />
      );
    if (tab === "map" && me) return <MapScreen me={me} status={status} blips={blips?.list ?? []} finds={places ? (packages?.items ?? []) : []} road={way} />;
    if (tab === "tommy" && status) return <TommyScreen status={status} />;
    if (tab === "left" && collect) return <LeftScreen groups={collect.groups} me={near ? me : undefined} />;
    // started inside a building: nothing to put on the map yet
    if (player?.inside && way.live) return <WaitScreen road={{ ...way, title: "You are inside", text: "The map comes as soon as you step outside." }} />;
    return <WaitScreen road={way} />;
  };
  return (
    <AssetsProvider folder="GTAVCDS" files={files} fonts={FONTS}>
      <div className="flex h-full">
        <div className="relative min-w-0 flex-1">{screen()}</div>
        <Index active={tab} onChange={setTab} />
      </div>
    </AssetsProvider>
  );
}

/** Inside a building the game's place is not on the map: the last one outside stays. */
function useLastOutside(player: Player | undefined): Player | undefined {
  const outside = useRef<Player>(undefined);
  if (!player) return (outside.current = undefined);
  if (!player.inside) return (outside.current = player);
  return outside.current && { ...outside.current, inside: true };
}
