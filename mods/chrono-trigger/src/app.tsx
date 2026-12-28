import { useEffect, useMemo, useReducer, useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { HEROES } from "./data/heroes.ts";
import { follow, nothingSeen, type Battle } from "./logic/advice.ts";
import { AFTER_BATTLE_MS, firstView, nextView, type Tab } from "./logic/view.ts";
import { ArtLoader, useTables } from "./parts/art.tsx";
import { Rail } from "./parts/rail.tsx";
import { BattleScreen, Quiet } from "./screens/battle.tsx";
import { JourneyScreen } from "./screens/journey.tsx";
import { LinkScreen } from "./screens/link.tsx";
import { PartyScreen } from "./screens/party.tsx";
import { PlainButton, StateScreen } from "./screens/state.tsx";

const WAITING = { title: "Waiting for Chrono Trigger", text: "Start the game and load a save. This screen wakes up by itself." };
/** What to say while there is no game to show. */
const STATES = {
  starting: { title: "Waiting for Chrono Trigger", text: "The game is starting." },
  title: { title: "Ready when you are", text: "Load a save and this screen wakes up." },
  unsupported: { title: "This game version isn’t supported yet", text: "The game itself is fine. Nothing is read from it." },
  stopped: { title: "The companion stopped reading", text: "The game itself is fine. Link says why." },
};

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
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

  const waiting = !scene || link === "waiting" ? WAITING : STATES[scene.at as keyof typeof STATES];
  const silent = link !== "connected" && !waiting;
  const tap = (tab: Tab) => send({ type: "tap", tab });

  if (link === "port_busy") return <StateScreen title="Another companion is in the way" text="Close it, then start the game again." />;
  return (
    <div className="flex h-full portrait:flex-col">
      <ArtLoader />
      <div className={`relative min-h-0 min-w-0 flex-1 ${silent && view.tab !== "link" ? "opacity-40" : ""}`}>
        {view.tab === "link" ? (
          <LinkScreen steps={steps} art={art} hello={hello} />
        ) : waiting ? (
          <StateScreen {...waiting}>
            <PlainButton onClick={() => tap("link")}>How far is it?</PlainButton>
          </StateScreen>
        ) : view.tab === "battle" ? (
          unreadable ? (
            <Quiet title="This fight can’t be read" text="The game itself is fine. Link says why." />
          ) : fighting ? (
            <BattleScreen battle={battle} met={seen.met} known={known} names={names} />
          ) : view.before ? (
            <Quiet title={seen.beaten ? "They are beaten" : "The fight is over"} />
          ) : (
            <Quiet title="No fight right now" text="This opens by itself when one starts." />
          )
        ) : view.tab === "party" ? (
          party ? (
            <PartyScreen members={party.members} tables={tables} known={known} names={names} />
          ) : (
            <StateScreen title="No party yet" text="Load a save and they will be here." />
          )
        ) : (
          <JourneyScreen save={save} room={place?.room} tables={tables} names={names} />
        )}
      </div>
      {silent && view.tab !== "link" && <Silence />}
      <Rail open={view.tab} onTap={tap} />
    </div>
  );
}

/** Old numbers are never shown as live: the screen is dimmed and says for how long nothing came. */
function Silence() {
  const [seconds, set] = useState(6);
  useEffect(() => {
    const timer = setInterval(() => set((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <p className="absolute left-3 top-1/2 z-20 -translate-y-1/2 border-y-2 border-accent bg-ground px-5 py-3 text-[26px] leading-[30px]">
      No signal for {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </p>
  );
}
