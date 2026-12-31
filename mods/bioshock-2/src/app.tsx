import { useOtherVersion } from "@mods/kit/react";
import { useLinkWords } from "@mods/ui";
import { useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { waitFor } from "./logic/view.ts";
import { useKnownAmmo } from "./parts/ammo.ts";
import { ArtLoader } from "./parts/art.tsx";
import { Belt } from "./parts/belt.tsx";
import { PlateTabs, type Tab } from "./parts/tabs.tsx";
import { GenesScreen } from "./screens/genes.tsx";
import { MapScreen } from "./screens/map.tsx";
import { MessageScreen } from "./screens/message.tsx";
import { LOG, SetupScreen } from "./screens/setup.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { WeaponsScreen } from "./screens/weapons.tsx";

const PARTS = ["goals", "place", "weapons", "genes"] as const;
type Part = (typeof PARTS)[number];

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  const otherVersion = useOtherVersion();
  const [stage, steps, hello] = [useTopic("status")?.stage, useTopic("steps"), useTopic("hello")];
  // what failed after it had worked is still here, but no longer true
  const failed = (part: Part) => steps?.[part] === "failed";
  const alive = <T,>(topic: T, part: Part) => (failed(part) ? undefined : topic);
  const [goals, place] = [alive(useTopic("goals"), "goals"), alive(useTopic("place"), "place")];
  const [weapons, genes, kits] = [alive(useTopic("weapons"), "weapons"), alive(useTopic("genes"), "genes"), alive(useTopic("kits"), "weapons")];
  const known = useKnownAmmo(weapons?.list, place?.level);
  const vitals = useTopic("vitals");
  const words = useLinkWords(link, "BioShock 2 Remastered", { log: LOG }); // here, so that going to another tab does not start its clock again
  const [tab, tap] = useState<Tab>("map");

  const wait = otherVersion ? "link" : waitFor(link, stage, [goals, place, weapons, genes].some((t) => t !== undefined) || PARTS.some(failed));
  const old = !wait && (link === "stale" || stage === "loading");
  const missing = (what: string, part: Part) =>
    failed(part) ? (
      <MessageScreen title={`${what} can't be read`} text="The rest still works. Setup says why." />
    ) : (
      <WaitingScreen wait="reading" words={words} />
    );
  return (
    <div className="deep relative flex h-full flex-col">
      <ArtLoader playing={stage === "playing"} />
      <PlateTabs open={tab} onTap={tap} />
      <div className={`min-h-0 flex-1 ${old && tab !== "setup" ? "opacity-40" : ""}`}>
        {tab === "setup" ? (
          <SetupScreen steps={steps} hello={hello} words={words} />
        ) : wait ? (
          <WaitingScreen wait={wait} words={words} />
        ) : tab === "map" ? (
          place || failed("place") ? (
            <MapScreen place={place} goals={goals} noGoals={failed("goals") ? "Your goals can't be read. Setup says why." : "Reading your goals."} />
          ) : (
            missing("The map", "place")
          )
        ) : tab === "weapons" ? (
          weapons ? (
            <WeaponsScreen {...weapons} known={known} />
          ) : (
            missing("Your weapons", "weapons")
          )
        ) : genes ? (
          <GenesScreen {...genes} />
        ) : (
          missing("Your genes", "genes")
        )}
      </div>
      {old && tab !== "setup" && (
        <p className="note absolute left-1/2 top-[38%] z-20 -translate-x-1/2 whitespace-nowrap px-7 py-3 font-display text-[24px]">
          {words?.title ?? "Loading"}
        </p>
      )}
      {!wait && vitals && (
        <div className={old ? "opacity-40" : ""}>
          <Belt vitals={vitals} kits={kits} />
        </div>
      )}
    </div>
  );
}
