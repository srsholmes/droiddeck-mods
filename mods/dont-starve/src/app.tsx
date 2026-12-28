import { useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { seasonView, winterList } from "./logic/season.ts";
import { Stage, moodOf } from "./parts/stage.tsx";
import { TabBar, type TabKey } from "./parts/tab-bar.tsx";
import { CraftScreen } from "./screens/craft.tsx";
import { FoodScreen } from "./screens/food.tsx";
import { NowScreen } from "./screens/now.tsx";
import { SeasonScreen } from "./screens/season.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";

export type Page = TabKey | "season";

/** Picks the screen. The page never changes it by itself. */
export function App({ start = "now", asked = false }: { start?: Page; asked?: boolean }) {
  const link = useLink();
  const hello = useTopic("hello");
  const me = useTopic("me");
  const time = useTopic("time");
  const items = useTopic("bag")?.items ?? NONE;
  const recipes = useTopic("book")?.recipes ?? NONE;
  const pot = useTopic("dishes");
  const [page, setPage] = useState<Page>(start);
  const [told, setTold] = useState(asked);

  if (link === "port_busy" || link === "waiting" || hello?.stage !== "world" || !me || !time)
    return (
      <Stage mood="camp">
        <WaitingScreen link={link} hello={hello} />
      </Stage>
    );

  const season = seasonView(time);
  const onSeason = page === "season" && season?.next;
  const seen = !!season?.nextSeen || told;
  const danger = !!me.dead || (me.health !== undefined && !!me.maxHealth && me.health / me.maxHealth <= 0.3);
  return (
    <Stage mood={onSeason && seen ? (season.next === "winter" ? "winter" : "day") : moodOf(time)} danger={danger}>
      <div className="flex h-full flex-col gap-2">
        <div className="min-h-0 flex-1">
          {onSeason ? (
            <SeasonScreen
              season={season}
              list={winterList(items, recipes, me.hungerPerDay)}
              shown={seen}
              onShow={() => setTold(true)}
              onBack={() => setPage("now")}
            />
          ) : page === "food" ? (
            <FoodScreen items={items} dishes={pot?.dishes ?? NONE} fetch={pot?.fetch ?? NONE} hungerPerDay={me.hungerPerDay} dlc={!!hello.dlc} />
          ) : page === "craft" ? (
            <CraftScreen items={items} recipes={recipes} />
          ) : (
            <NowScreen me={me} time={time} items={items} recipes={recipes} onSeason={() => setPage("season")} />
          )}
        </div>
        {link === "stale" && <p className="mx-2 bg-danger px-2 py-1 text-center text-[15px]">The game has stopped sending. This may be old.</p>}
        <TabBar active={page === "season" ? "now" : page} onChange={setPage} />
      </div>
    </Stage>
  );
}

/** One empty list for all, so nothing is worked out again while a topic is missing. */
const NONE: never[] = [];
