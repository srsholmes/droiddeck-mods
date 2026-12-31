import { useOtherVersion } from "@mods/kit/react";
import { useLinkWords } from "@mods/ui";
import { useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { waitFor } from "./logic/view.ts";
import { ArtLoader } from "./parts/art.tsx";
import { Rail, type Tab } from "./parts/rail.tsx";
import { CharmsScreen } from "./screens/charms.tsx";
import { GearScreen } from "./screens/gear.tsx";
import { MessageScreen } from "./screens/message.tsx";
import { MissionScreen } from "./screens/mission.tsx";
import { PowersScreen } from "./screens/powers.tsx";
import { LOG, SetupScreen } from "./screens/setup.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";

type Part = "mission" | "powers" | "gear" | "charms";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  const otherVersion = useOtherVersion();
  const [stage, steps, hello] = [useTopic("status")?.stage, useTopic("steps"), useTopic("hello")];
  // what failed after it had worked is still here, but no longer true
  const alive = <T,>(topic: T, step: Part) => (steps?.[step] === "failed" ? undefined : topic);
  const [mission, powers] = [alive(useTopic("mission"), "mission"), alive(useTopic("powers"), "powers")];
  const [gear, charms] = [alive(useTopic("gear"), "gear"), alive(useTopic("charms"), "charms")];
  const [vitals, counts] = [useTopic("vitals"), useTopic("counts")];
  const words = useLinkWords(link, "Dishonored", { log: LOG }); // here, so that going to another tab does not start its clock again
  const [tab, tap] = useState<Tab>("mission");

  // a part that failed or has not come yet must not hold up the others
  const any =
    [mission, powers, gear, charms].some((t) => t !== undefined) || (["mission", "powers", "gear", "charms"] as const).some((p) => steps?.[p] === "failed");
  const wait = otherVersion ? "link" : waitFor(link, stage, any);
  const old = tab !== "setup" && !wait && (link === "stale" || stage === "loading");
  const missing = (what: string, step: Part) =>
    steps?.[step] === "failed" ? (
      <MessageScreen title={`${what} can't be read`} text="The rest still works. Setup says why." />
    ) : (
      <WaitingScreen wait="reading" words={words} />
    );
  return (
    <div className="stage relative flex h-full flex-col">
      <ArtLoader playing={stage === "playing"} />
      <div className={`min-h-0 flex-1 ${old ? "opacity-40" : ""}`}>
        {tab === "setup" ? (
          <SetupScreen steps={steps} hello={hello} words={words} />
        ) : wait ? (
          <WaitingScreen wait={wait} words={words} />
        ) : tab === "mission" ? (
          mission ? (
            <MissionScreen mission={mission} vitals={vitals} gear={gear} counts={counts} />
          ) : (
            missing("The mission", "mission")
          )
        ) : tab === "powers" ? (
          powers ? (
            <PowersScreen list={powers.list} carried={gear?.runes} />
          ) : (
            missing("Your powers", "powers")
          )
        ) : tab === "charms" ? (
          charms ? (
            <CharmsScreen own={charms.own} />
          ) : (
            missing("Your bone charms", "charms")
          )
        ) : gear ? (
          <GearScreen gear={gear} vitals={vitals} />
        ) : (
          missing("Your gear", "gear")
        )}
      </div>
      {old && <p className="paper absolute left-4 top-1/3 z-20 px-6 py-3 font-display text-[30px] uppercase portrait:top-1">{words?.title ?? "Loading"}</p>}
      <Rail open={tab} onTap={tap} />
    </div>
  );
}
