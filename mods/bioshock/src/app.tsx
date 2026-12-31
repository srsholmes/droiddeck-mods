import { useOtherVersion } from "@mods/kit/react";
import { useLinkWords } from "@mods/ui";
import { useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { waitFor } from "./logic/view.ts";
import { ArtLoader } from "./parts/art.tsx";
import { useKnownAmmo } from "./parts/ammo.ts";
import { Belt } from "./parts/belt.tsx";
import { Rail, type Tab } from "./parts/rail.tsx";
import { DiariesScreen } from "./screens/diaries.tsx";
import { GenesScreen } from "./screens/genes.tsx";
import { MapScreen } from "./screens/map.tsx";
import { MessageScreen } from "./screens/message.tsx";
import { LOG, SetupScreen } from "./screens/setup.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { WeaponsScreen } from "./screens/weapons.tsx";

const PARTS = ["place", "weapons", "genes", "diaries"] as const;

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  const otherVersion = useOtherVersion();
  const [stage, steps, hello, vitals] = [useTopic("status")?.stage, useTopic("steps"), useTopic("hello"), useTopic("vitals")];
  // what failed after it had worked is still here, but no longer true
  const alive = <T,>(topic: T, part: (typeof PARTS)[number]) => (steps?.[part] === "failed" ? undefined : topic);
  const [place, weapons] = [alive(useTopic("place"), "place"), alive(useTopic("weapons"), "weapons")];
  const [genes, diaries] = [alive(useTopic("genes"), "genes"), alive(useTopic("diaries"), "diaries")];
  const words = useLinkWords(link, "BioShock Remastered", { log: LOG }); // here, so that going to another tab does not start its clock again
  const [tab, tap] = useState<Tab>("map");

  const known = useKnownAmmo(weapons?.list, place?.map);
  // a part that failed or has not come yet must not hold up the others
  const any = [place, weapons, genes, diaries, vitals].some((t) => t !== undefined) || PARTS.some((p) => steps?.[p] === "failed");
  const wait = otherVersion ? "link" : waitFor(link, stage, any);
  const old = tab !== "setup" && !wait && (link === "stale" || stage === "loading");
  const missing = (what: string, part: (typeof PARTS)[number]) =>
    steps?.[part] === "failed" ? (
      <MessageScreen title={`${what} can't be read`} text="The rest still works. Setup says why." />
    ) : (
      <WaitingScreen wait="reading" words={words} />
    );
  const screen = {
    map: () => (place ? <MapScreen place={place} /> : missing("The map", "place")),
    weapons: () => (weapons ? <WeaponsScreen list={weapons.list} known={known} /> : missing("Your weapons", "weapons")),
    genes: () => (genes ? <GenesScreen tracks={genes.tracks} /> : missing("Your genes", "genes")),
    diaries: () => (diaries ? <DiariesScreen list={diaries.list} /> : missing("Your diaries", "diaries")),
    setup: () => <SetupScreen steps={steps} hello={hello} words={words} />,
  };
  return (
    <div className="stage relative flex h-full flex-col">
      <ArtLoader playing={stage === "playing"} />
      <Rail open={tab} onTap={tap} />
      <div className={`min-h-0 flex-1 ${old ? "opacity-40" : ""}`}>{wait && tab !== "setup" ? <WaitingScreen wait={wait} words={words} /> : screen[tab]()}</div>
      {!wait && (
        <div className={old ? "opacity-40" : ""}>
          <Belt vitals={vitals} />
        </div>
      )}
      {old && (
        <p
          data-over
          role="status"
          className="slab-lit absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap px-6 py-3 text-[22px] font-semibold"
        >
          {link === "stale" ? (words?.title ?? "No signal") : "Loading"}
        </p>
      )}
    </div>
  );
}
