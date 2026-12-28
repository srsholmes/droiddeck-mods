import { useOtherVersion } from "@mods/kit/react";
import { SilenceNote } from "@mods/ui";
import { useEffect, useMemo, useReducer, useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { HEROES } from "./data/heroes.ts";
import { follow, nothingSeen, type Battle } from "./logic/advice.ts";
import { AFTER_BATTLE_MS, firstView, nextView, type Tab } from "./logic/view.ts";
import { ArtLoader, useTables } from "./parts/art.tsx";
import { Rail } from "./parts/rail.tsx";
import { BattleScreen, Quiet } from "./screens/battle.tsx";
import { JourneyScreen } from "./screens/journey.tsx";
import { PartyScreen } from "./screens/party.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { StateScreen } from "./screens/state.tsx";
import { isWaiting, WaitingScreen } from "./screens/waiting.tsx";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  const otherVersion = useOtherVersion();
  const [scene, party, battle, place] = [useTopic("scene"), useTopic("party"), useTopic("battle"), useTopic("place")];
  const [save, steps, art, hello] = [useTopic("save"), useTopic("steps"), useTopic("art"), useTopic("hello")];
  const tables = useTables();
  const [view, send] = useReducer(nextView, firstView);

  const [{ last, seen }, look] = useState<{ last?: Battle | undefined; seen: typeof nothingSeen }>({ seen: nothingSeen });
  if (battle !== last) look({ last: battle, seen: follow(seen, last, battle) });

  const fighting = scene?.at === "battle" && battle?.active === true;
  const unreadable = scene?.at === "battle" && steps?.battle === "failed";
  useEffect(() => send({ type: "fight", on: fighting || unreadable }), [fighting, unreadable]);
  useEffect(() => {
    if (view.fighting || !view.before) return;
    const timer = setTimeout(() => send({ type: "after" }), AFTER_BATTLE_MS);
    return () => clearTimeout(timer);
  }, [view]);

  const names = useMemo(() => new Map(HEROES.map((h, id) => [id, party?.members.find((m) => m.id === id)?.name ?? h.name])), [party]);
  const known = useMemo(() => new Map(party?.members.map((m) => [m.id, m.techs])), [party]);

  const waiting = isWaiting(link, scene?.at);
  const silent = link === "stale" && !waiting && view.tab !== "setup";
  const tap = (tab: Tab) => send({ type: "tap", tab });

  if (link === "port_busy" || (otherVersion && link !== "waiting")) return <WaitingScreen link={link} scene={scene?.at} />;
  return (
    <div className="flex h-full portrait:flex-col">
      <ArtLoader />
      <div className={`relative min-h-0 min-w-0 flex-1 ${silent ? "opacity-40" : ""}`}>
        {view.tab === "setup" ? (
          <SetupScreen steps={steps} art={art} hello={hello} />
        ) : waiting ? (
          <WaitingScreen link={link} scene={scene?.at} onSetup={() => tap("setup")} />
        ) : view.tab === "battle" ? (
          unreadable ? (
            <Quiet title="This fight can’t be read" text="The game itself is fine. Setup says why." />
          ) : fighting ? (
            <BattleScreen battle={battle} met={seen.met} known={known} names={names} />
          ) : view.before ? (
            <Quiet title={seen.beaten ? "They are beaten" : "The fight is over"} />
          ) : (
            <Quiet title="No fight right now" text="This opens by itself when one starts." />
          )
        ) : view.tab === "party" ? (
          party ? (
            <PartyScreen members={party.members} story={save?.story ?? 0} tables={tables} known={known} names={names} />
          ) : (
            <StateScreen title="No party yet" text="Load a save and they will be here." />
          )
        ) : (
          <JourneyScreen save={save} room={place?.room} tables={tables} front={party?.members.filter((m) => m.front) ?? []} names={names} />
        )}
      </div>
      {silent && (
        <SilenceNote
          link={link}
          className="absolute left-3 top-1/2 z-20 -translate-y-1/2 border-y-2 border-accent bg-ground px-5 py-3 text-[26px] leading-[30px]"
        />
      )}
      <Rail open={view.tab} onTap={tap} />
    </div>
  );
}
