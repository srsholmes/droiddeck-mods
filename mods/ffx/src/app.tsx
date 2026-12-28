import { useEffect, useReducer, useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { follow } from "./logic/battle.ts";
import { AFTER_BATTLE_MS, battleState, firstView, nextView, openTab, type Tab } from "./logic/view.ts";
import { ArtLoader, Painting } from "./parts/art.tsx";
import { Rail } from "./parts/rail.tsx";
import { BattleScreen } from "./screens/battle.tsx";
import { LinkScreen } from "./screens/link.tsx";
import { MapScreen } from "./screens/map.tsx";
import { SettingsScreen } from "./screens/settings.tsx";
import { PlainButton, StateScreen } from "./screens/state.tsx";

const WAITING = { title: "Waiting for Final Fantasy X", text: "Load a save and this screen wakes up." };
/** What to say while there is no game to show. */
const STATES = {
  launcher: { ...WAITING, text: "Choose Final Fantasy X in the launcher." },
  starting: { ...WAITING, text: "The game is starting." },
  title: WAITING,
  x2: { title: "This companion is for Final Fantasy X", text: "X-2 is running. It is left alone." },
  unsupported: { title: "This game version isn’t supported yet", text: "The game itself is fine. Nothing is read from it." },
  stopped: { title: "The companion stopped reading", text: "The game itself is fine. Link check says why." },
};

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  const scene = useTopic("scene");
  const battle = useTopic("battle");
  const party = useTopic("party");
  const [map, here, seen, chests] = [useTopic("map"), useTopic("here"), useTopic("seen"), useTopic("chests")];
  const [steps, art, hello] = [useTopic("steps"), useTopic("art"), useTopic("hello")];
  const [view, send] = useReducer(nextView, firstView);

  const playing = scene && "room" in scene ? scene : undefined;
  const room = playing?.room;
  const fight = battleState(scene?.at, battle?.active === true, steps?.battle);
  const fighting = fight !== "none";
  useEffect(() => send({ type: "game", fighting, ...(room !== undefined && { room }) }), [fighting, room]);
  useEffect(() => {
    if (fighting || view.auto !== "battle") return;
    const timer = setTimeout(() => send({ type: "won" }), AFTER_BATTLE_MS);
    return () => clearTimeout(timer);
  }, [fighting, view.auto]);
  /* the last battle stays for a moment after the win, but never once it could not be read */
  const [last, keep] = useState(battle);
  if (fight === "unreadable" ? last : battle?.active && battle !== last) keep(fight === "unreadable" ? undefined : battle);

  const [so, meet] = useState({ live: false, met: false });
  const now = follow(so, battle);
  if (now !== so) meet(now);

  const tab = openTab(view);
  const tap = (to: Tab) => send({ type: "tap", tab: to });
  const own = tab === "settings" || tab === "link";
  const silent = link !== "connected" && playing !== undefined;

  if (link === "port_busy") return <StateScreen title="Another companion is in the way" text="Close it, then start the game again." />;
  if (!own && (!playing || !scene)) {
    const state = link === "waiting" || !scene ? WAITING : STATES[scene.at as keyof typeof STATES];
    return (
      <>
        <ArtLoader />
        <StateScreen {...state}>
          <PlainButton onClick={() => tap("link")}>Link check</PlainButton>
          <PlainButton onClick={() => tap("settings")}>Settings</PlainButton>
        </StateScreen>
      </>
    );
  }
  return (
    <div className="flex h-full portrait:flex-col">
      <ArtLoader />
      <div className={`relative min-h-0 min-w-0 flex-1 ${silent && !own ? "opacity-40" : ""}`}>
        {tab === "settings" ? (
          <SettingsScreen />
        ) : tab === "link" ? (
          <LinkScreen steps={steps} art={art} hello={hello} />
        ) : tab === "battle" ? (
          last?.active && (fighting || view.auto === "battle") ? (
            <BattleScreen battle={last} party={party} room={room} met={now.met} />
          ) : (
            <NoBattle broken={fight === "unreadable"} />
          )
        ) : (
          <MapScreen room={room!} area={playing?.area} map={map} here={here} seen={seen} chests={chests} party={party} broken={steps?.map === "failed"} />
        )}
      </div>
      {silent && !own && <Silence />}
      <Rail open={tab} held={view.held !== undefined && !own} onTap={tap} />
    </div>
  );
}

function NoBattle({ broken }: { broken: boolean }) {
  return (
    <main className="absolute inset-0 flex flex-col justify-end p-6">
      <Painting place="gagazet" shade="linear-gradient(#070d2400 35%,#070d24d8 82%)" />
      <h1 className="say relative text-[30px] leading-[36px]">{broken ? "The battle could not be read" : "No battle now"}</h1>
      <p className="say relative mt-1 text-muted">{broken ? "Trying again every few seconds." : "This opens by itself when one starts."}</p>
    </main>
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
    <p className="say absolute left-2 top-1/2 z-20 -translate-y-1/2 border-y border-accent bg-ground px-5 py-3 text-[26px] leading-[30px]">
      No signal for {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </p>
  );
}
