import { checks, road } from "@mods/gta-de";
import { AssetsProvider, useLastOutside, useSwitch } from "@mods/gta-de/react";
import { useOtherVersion } from "@mods/kit/react";
import { useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { worded } from "./logic/words.ts";
import { Index, type TabKey } from "./parts/tabs.tsx";
import { LeftScreen } from "./screens/left.tsx";
import { MapScreen } from "./screens/map.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { TommyScreen } from "./screens/tommy.tsx";
import { WaitScreen } from "./screens/wait.tsx";

/** The game's own letters, from its pak. */
const FONTS = { "GTA Title": "RageItalicCom.ufont", "GTA Number": "GTAVC-Regular.ufont" };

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
  const [tab, setTab] = useState<TabKey>("map");
  const [near, setNear] = useSwitch("gta-vc.nearest-package");
  const [places, setPlaces] = useSwitch("gta-vc.packages-on-map");
  const [hints, setHints] = useSwitch("gta-vc.hints");
  const way = worded(road(link, stage, "Vice City"), link, stage, useOtherVersion());
  const me = useLastOutside(player, link, stage);
  const packages = collect?.groups.find((g) => g.kind === "packages");

  const screen = () => {
    if (tab === "setup")
      return (
        <SetupScreen
          road={way}
          hello={hello}
          stage={stage}
          checks={checks(hello, stage, files, { player: !!player, status: !!status, blips: !!blips, collect: !!collect?.groups.length })}
          hints={hints}
          onHints={setHints}
          near={near}
          onNear={setNear}
          places={places}
          onPlaces={setPlaces}
        />
      );
    if (tab === "map" && me)
      return <MapScreen me={me} status={status} blips={blips?.list ?? []} finds={places ? (packages?.items ?? []) : []} road={way} hints={hints} />;
    if (tab === "tommy" && status && way.live) return <TommyScreen status={status} />;
    if (tab === "left" && collect && way.live) return <LeftScreen groups={collect.groups} me={near ? me : undefined} hints={hints} />;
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
