import { LinkGate } from "@mods/ui";
import { useState } from "react";
import { ArtProvider } from "./parts/art.tsx";
import { useLink, useTopic } from "./companion.ts";
import { planDoors } from "./logic/doors.ts";
import { Backdrop } from "./parts/backdrop.tsx";
import { Nav, type Tab } from "./parts/nav.tsx";
import { DoorsScreen } from "./screens/doors.tsx";
import { MapScreen } from "./screens/map.tsx";
import { RunScreen } from "./screens/run.tsx";
import { StatusScreen } from "./screens/status.tsx";
import { useSettings } from "./settings.ts";

/** Shades over the backdrop, one mood per tab, as in the mock-ups. */
const SHADE: Record<Tab, string> = {
  Run: "linear-gradient(90deg,#12060ce8,#12060cb8 60%,#12060ce0)",
  Map: "linear-gradient(180deg,#0a0820d0,#0a082080 30%,#0a082080 72%,#0a0820e8)",
  Setup: "linear-gradient(90deg,#0c0a08e8,#0c0a08a0)",
  Doors: "linear-gradient(90deg,#1c0a0ae0,#1c0a0aa0 48%,#1c0a0a60),linear-gradient(0deg,#1c0a0a 10%,transparent 60%)",
};

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  return (
    <LinkGate
      link={link}
      game="Dead Cells"
      start="Start the game from DroidDeck. The first start with the companion takes about a minute, later ones half that."
      log="coremod/dead-cells-companion.log"
    >
      <ArtProvider>
        <Companion />
      </ArtProvider>
    </LinkGate>
  );
}

function Companion() {
  const [tab, setTab] = useState<Tab>("Run");
  const hello = useTopic("hello");
  const status = useTopic("status");
  const art = useTopic("art");
  const run = useTopic("run");
  const gear = useTopic("gear");
  const map = useTopic("map");
  const here = useTopic("here");
  const doors = useTopic("doors");
  const { hints } = useSettings();
  const shown = !hints && tab === "Doors" ? "Run" : tab; // hints went off elsewhere: Doors is gone

  if (!run?.active || status?.stage === "stopped") {
    return (
      <div className="relative isolate h-full">
        <Backdrop id="PrisonStart" shade="linear-gradient(90deg,#0c0a08e8,#0c0a08a0)" />
        <StatusScreen hello={hello} status={status} art={art} />
      </div>
    );
  }
  // Every timed door is a hint: nothing tells whether the player has seen it.
  const plan = hints && doors ? planDoors(doors.doors, run.time) : undefined;
  return (
    <div className="relative isolate flex h-full">
      <Backdrop id={run.backdrop} shade={SHADE[shown]} />
      {shown === "Run" && <RunScreen run={run} items={gear?.items} plan={plan} />}
      {shown === "Map" && <MapScreen run={run} map={map} here={here} hints={hints} />}
      {shown === "Doors" && <DoorsScreen run={run} plan={plan} artFailed={art?.ready === false} />}
      {shown === "Setup" && <StatusScreen setup hello={hello} status={status} art={art} />}
      <Nav tabs={hints ? ["Run", "Map", "Doors", "Setup"] : ["Run", "Map", "Setup"]} active={shown} onChange={setTab} />
    </div>
  );
}
