import { checks, road, type Player } from "@mods/gta-de";
import { AssetsProvider, useSwitch } from "@mods/gta-de/react";
import { useRef, useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { lastOutside, type Memory } from "./logic/outside.ts";
import { preview } from "./logic/preview.ts";
import { Rail, type TabKey } from "./parts.tsx";
import { HuntScreen } from "./screens/hunt.tsx";
import { MapScreen } from "./screens/map.tsx";
import { SetupScreen, WaitScreen } from "./screens/setup.tsx";
import { StatusScreen } from "./screens/status.tsx";

const FONTS = { "GTA Title": "Beckett.ufont", "GTA Bank": "BankGothicMdBT.ufont" };

const START = preview(location.search);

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
  const [tab, setTab] = useState<TabKey>(START.tab ?? "map");
  const [asked, setShow] = useSwitch("gta-sa.show-places");
  const show = asked || !!START.places;
  const way = road(link, stage, "San Andreas");
  const me = useLastOutside(player, way.live);
  const groups = collect?.groups ?? [];

  const screen = () => {
    if (tab === "setup")
      return (
        <SetupScreen
          road={way}
          hello={hello}
          stage={stage}
          checks={checks(hello, stage, files, { player: !!player, status: !!status, blips: !!blips, collect: !!collect })}
        />
      );
    if (tab === "map" && player) return <MapScreen me={me} status={status} blips={blips?.list ?? []} finds={show ? groups : []} road={way} />;
    if (tab === "status" && status && way.live) return <StatusScreen status={status} />;
    if (tab === "hunt" && collect && way.live) return <HuntScreen groups={groups} me={me} show={show} onShow={setShow} />;
    return <WaitScreen road={way} />;
  };
  return (
    <AssetsProvider folder="GTASADS" files={files} fonts={FONTS}>
      <div className="flex h-full portrait:flex-col">
        <div className="min-h-0 min-w-0 flex-1">{screen()}</div>
        <Rail active={tab} onChange={setTab} />
      </div>
    </AssetsProvider>
  );
}

function useLastOutside(player: Player | undefined, live: boolean): Player | undefined {
  const memory = useRef<Memory>({});
  memory.current = lastOutside(memory.current, player, live);
  return memory.current.show;
}
