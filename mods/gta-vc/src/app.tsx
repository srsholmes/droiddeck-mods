import { checks, lastOutside, road, type Memory, type Player } from "@mods/gta-de";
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
/** In the preview "?tab=left", or a fixture named "left-…", opens that page. DroidDeck sets neither. */
const query = new URLSearchParams(location.search);
const first = query.get("tab") ?? query.get("fixture")?.split("-")[0] ?? "";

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
  const way = road(link, stage, "Vice City");
  const me = useLastOutside(player, way.live);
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
    if (tab === "tommy" && status && way.live) return <TommyScreen status={status} />;
    if (tab === "left" && collect && way.live) return <LeftScreen groups={collect.groups} me={near ? me : undefined} />;
    // started inside a building: nothing to put on the map yet
    if (player?.inside && way.live) return <WaitScreen road={{ ...way, title: "You are inside", text: "The map comes as soon as you step outside." }} />;
    if (way.live) return <WaitScreen road={{ ...way, title: "Nothing here yet", text: "Setup shows what can be read from the game." }} />;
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

function useLastOutside(player: Player | undefined, live: boolean): Player | undefined {
  const memory = useRef<Memory>({});
  memory.current = lastOutside(memory.current, player, live);
  return memory.current.show;
}
