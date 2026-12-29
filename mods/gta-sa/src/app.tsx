import { checks, road } from "@mods/gta-de";
import { AssetsProvider, useLastOutside, useSwitch } from "@mods/gta-de/react";
import { useOtherVersion } from "@mods/kit/react";
import { useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { worded } from "./logic/words.ts";
import { Rail, type TabKey } from "./parts/rail.tsx";
import { HuntScreen } from "./screens/hunt.tsx";
import { MapScreen } from "./screens/map.tsx";
import { SetupScreen, WaitScreen } from "./screens/setup.tsx";
import { StatusScreen } from "./screens/status.tsx";

const FONTS = { "GTA Title": "Beckett.ufont", "GTA Bank": "BankGothicMdBT.ufont" };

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
  const [show, setShow] = useSwitch("gta-sa.show-places");
  const [hints, setHints] = useSwitch("gta-sa.hints");
  const way = worded(road(link, stage, "San Andreas"), link, stage, useOtherVersion());
  const me = useLastOutside(player, link, stage);
  const groups = collect?.groups ?? [];

  const screen = () => {
    if (tab === "setup")
      return (
        <SetupScreen
          road={way}
          hello={hello}
          stage={stage}
          checks={checks(hello, stage, files, { player: !!player, status: !!status, blips: !!blips, collect: !!groups.length })}
          hints={hints}
          onHints={setHints}
        />
      );
    if (tab === "map" && player) return <MapScreen me={me} status={status} blips={blips?.list ?? []} finds={show ? groups : []} road={way} hints={hints} />;
    if (tab === "status" && status && way.live) return <StatusScreen status={status} />;
    if (tab === "hunt" && collect && way.live) return <HuntScreen groups={groups} missing={hello?.missing ?? []} me={me} show={show} onShow={setShow} />;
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
