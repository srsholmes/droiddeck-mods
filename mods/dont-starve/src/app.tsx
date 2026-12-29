import { useOtherVersion } from "@mods/kit/react";
import { SilenceNote } from "@mods/ui";
import { useState } from "react";
import { useLink, useTellGame, useTopic } from "./companion.ts";
import { lowHealth } from "./logic/advice.ts";
import { seasonView, winterList } from "./logic/season.ts";
import { Strip } from "./parts/strip.tsx";
import { Stage, moodOf } from "./parts/stage.tsx";
import { TabBar, type TabKey } from "./parts/tab-bar.tsx";
import type { Hello, Me, Time } from "./protocol.ts";
import { CraftScreen } from "./screens/craft.tsx";
import { FoodScreen } from "./screens/food.tsx";
import { LarderScreen } from "./screens/larder.tsx";
import { NowScreen } from "./screens/now.tsx";
import { SeasonScreen } from "./screens/season.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";
import { places, useSettings } from "./settings.ts";

type Page = TabKey | "season";

/** Picks the screen. The page never changes it by itself. */
export function App() {
  const otherVersion = useOtherVersion();
  const link = useLink();
  const hello = useTopic("hello");
  const me = useTopic("me");
  const time = useTopic("time");
  const [page, setPage] = useState<Page>("now");
  useTellGame("hide", { parts: places.useHiddenAbove() });

  if (otherVersion || link === "port_busy" || link === "waiting" || hello?.stage !== "world" || !me || !time)
    return (
      <Stage mood="camp">
        <WaitingScreen link={link} hello={hello} />
      </Stage>
    );
  return <World hello={hello} me={me} time={time} page={page} setPage={setPage} />;
}

interface WorldProps {
  hello: Hello;
  me: Me;
  time: Time;
  page: Page;
  setPage: (page: Page) => void;
}

/** Goes away with its world (every new session starts without `me`), so what you asked to see in one world is not told in the next. */
function World({ hello, me, time, page, setPage }: WorldProps) {
  const link = useLink();
  const items = useTopic("bag")?.items ?? NONE;
  const recipes = useTopic("book")?.recipes ?? NONE;
  const pot = useTopic("dishes");
  const { hints } = useSettings();
  const [told, setTold] = useState(false);

  const season = seasonView(time, hello.dlc);
  const onSeason = hints && page === "season" && season?.next;
  const seen = !!season?.nextSeen || told;
  const metersHere = places.useOnPage("meters");
  const danger = !!me.dead || (metersHere && lowHealth(me));
  const onNow = page === "now" || (page === "season" && !onSeason);
  return (
    <Stage mood={onSeason && seen ? (season.next === "winter" ? "winter" : "day") : moodOf(time)} danger={danger}>
      <div className="flex h-full flex-col gap-2">
        {!onNow && <Strip me={me} time={time} />}
        <div className={`min-h-0 flex-1 ${link === "stale" ? "opacity-40" : ""}`}>
          {onSeason ? (
            <SeasonScreen
              season={season}
              list={winterList(items, recipes, me.hungerPerDay)}
              shown={seen}
              onShow={() => setTold(true)}
              onBack={() => setPage("now")}
            />
          ) : page === "setup" ? (
            <SetupScreen hello={hello} time={time} />
          ) : page === "food" && !hints ? (
            <LarderScreen items={items} />
          ) : page === "food" ? (
            <FoodScreen items={items} dishes={pot?.dishes ?? NONE} fetch={pot?.fetch ?? NONE} hungerPerDay={me.hungerPerDay} dlc={!!hello.dlc} />
          ) : page === "craft" ? (
            <CraftScreen items={items} recipes={recipes} />
          ) : (
            <NowScreen me={me} time={time} items={items} recipes={recipes} dlc={!!hello.dlc} hints={hints} onSeason={() => setPage("season")} />
          )}
        </div>
        <SilenceNote link={link} className="mx-2 bg-danger px-2 py-1 text-center text-[15px]" />
        <TabBar active={page === "season" ? "now" : page} onChange={setPage} />
      </div>
    </Stage>
  );
}

/** One empty list for all, so nothing is worked out again while a topic is missing. */
const NONE: never[] = [];
