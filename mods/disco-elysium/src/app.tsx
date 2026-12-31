import { useOtherVersion } from "@mods/kit/react";
import { SilenceNote } from "@mods/ui";
import { useState } from "react";
import { street } from "./art/grounds.ts";
import { backdrop, usePicture } from "./art/library.ts";
import { useLink, useTopic } from "./companion.ts";
import { ofThisSave, shownNow, whyNot } from "./logic/words.ts";
import { Nav } from "./parts/nav.tsx";
import { Strip } from "./parts/strip.tsx";
import { CaseScreen } from "./screens/case.tsx";
import { EffectsScreen } from "./screens/effects.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { SkillsScreen } from "./screens/skills.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { change, useSettings, type Page } from "./settings.ts";

/** Which screen shows when: how far the start is, then the page the player picked. */
export function App() {
  const link = useLink();
  const otherVersion = useOtherVersion();
  const hello = useTopic("hello");
  const newest = useTopic("now");
  const [before, setBefore] = useState(newest);
  if (newest?.doing === "play" && newest !== before) setBefore(newest);
  const sheet = ofThisSave(useTopic("sheet"), newest);
  const tasks = ofThisSave(useTopic("tasks"), newest);
  const thoughts = ofThisSave(useTopic("thoughts"), newest);
  const clothes = ofThisSave(useTopic("clothes"), newest);
  const { now, loading } = shownNow(newest, before, !!(sheet ?? tasks ?? thoughts ?? clothes));
  const { page: kept } = useSettings();
  const [setup, setSetup] = useState(false);
  const page: Page = setup ? "setup" : kept;
  const open = (next: Page) => {
    setSetup(next === "setup");
    if (next !== "setup") change({ page: next });
  };

  // The topics of the last game stay after it has closed, so the link decides first.
  const playing = (link === "connected" || link === "stale") && !otherVersion && now?.doing === "play";
  const quiet = link === "stale";
  const ground = usePicture(playing && page === "effects" ? "cabinet" : "harbour");
  return (
    <div className={`scene ${!ground || page === "case" || (!playing && page !== "setup") ? "" : "dusk"}`} style={backdrop(ground, street())}>
      {playing && <Strip now={now} dim={quiet || loading} />}
      <div className={`relative flex min-h-0 flex-1 flex-col ${(quiet || loading) && playing && page !== "setup" ? "opacity-40" : ""}`}>
        {page === "setup" ? (
          <SetupScreen link={link} hello={hello} />
        ) : !playing ? (
          <WaitingScreen link={link} hello={hello} now={now} onSetup={() => open("setup")} />
        ) : page === "case" ? (
          <CaseScreen tasks={tasks} trouble={whyNot(hello, "tasks", tasks)} />
        ) : page === "skills" ? (
          <SkillsScreen sheet={sheet} trouble={whyNot(hello, "sheet", sheet)} />
        ) : (
          <EffectsScreen thoughts={thoughts} clothes={clothes} noThoughts={whyNot(hello, "thoughts", thoughts)} noClothes={whyNot(hello, "clothes", clothes)} />
        )}
      </div>
      {(quiet || loading) && playing && page !== "setup" && (
        <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center">
          {quiet ? <SilenceNote link={link} className="label canvas px-5 py-3 text-[26px]" /> : <p className="label canvas px-5 py-3 text-[26px]">Loading</p>}
        </div>
      )}
      {(playing || page === "setup") && <Nav page={page} points={playing ? now.points : undefined} onChange={open} />}
    </div>
  );
}
