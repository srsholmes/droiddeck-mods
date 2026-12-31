import { UNSUPPORTED } from "@mods/ui";
import { useOtherVersion } from "@mods/kit/react";
import { useState } from "react";
import { useArtFrom } from "./art/art.ts";
import { useLink, useTopic } from "./companion.ts";
import { type Picked, still, type Tab, tabFor } from "./logic/follow.ts";
import { Message } from "./parts/message.tsx";
import { Silence } from "./parts/silence.tsx";
import { Stage } from "./parts/stage.tsx";
import { Tabs } from "./parts/tabs.tsx";
import { TopLine } from "./parts/top-line.tsx";
import { BuildScreen } from "./screens/build.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { ShopScreen } from "./screens/shop.tsx";
import { StatsScreen } from "./screens/stats.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  useArtFrom();
  const link = useLink();
  const otherVersion = useOtherVersion();
  return <Stage>{(link === "connected" || link === "stale") && !otherVersion ? <Talking /> : <WaitingScreen link={link} />}</Stage>;
}

function Talking() {
  const link = useLink();
  const run = useTopic("run");
  const offers = useTopic("offers");
  const off = useTopic("status")?.off ?? [];
  const [picked, pick] = useState<Picked>();
  const phase = run?.active ? run.phase : undefined;
  const kept = still(phase, picked);
  if (kept !== picked) pick(kept);
  const tab = tabFor(phase, kept);
  return (
    <Silence link={link}>
      {run?.active && !off.includes("run") && <TopLine run={run} offers={off.includes("offers") ? undefined : offers} />}
      <div className="min-h-0 flex-1">{tab === "setup" ? <SetupScreen /> : <Playing tab={tab} />}</div>
      <Tabs active={tab} onPick={(next) => pick({ tab: next, phase })} />
    </Silence>
  );
}

function Playing({ tab }: { tab: Exclude<Tab, "setup"> }) {
  const status = useTopic("status");
  const run = useTopic("run");
  const offers = useTopic("offers");
  const stats = useTopic("stats");
  const build = useTopic("build");
  if (status?.stage === "unsupported") return <Message {...UNSUPPORTED} />;
  if (status?.off?.includes("run")) return <Message title="The companion has stopped" text="The game goes on without it. Setup names the log that says why." />;
  if (!run?.active) return <Message title="No run yet" text="Start or continue a run and it will show up here." />;
  const part = tab === "shop" ? "offers" : tab;
  if (status?.off?.includes(part))
    return <Message title="This page has stopped" text="The game and the other pages go on. Start the game again to try once more." />;
  if (tab === "shop" && offers) return <ShopScreen offers={offers} run={run} />;
  if (tab === "stats" && stats) return <StatsScreen stats={stats} />;
  if (tab === "build" && build) return <BuildScreen build={build} />;
  return <Message title="One moment" text="The game has not sent this yet." />;
}
