import { useEffect, useReducer, useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { firstView, nextView } from "./logic/view.ts";
import { Art } from "./parts/art.tsx";
import { Rail } from "./parts/rail.tsx";
import { BattleScreen } from "./screens/battle.tsx";
import { PartyScreen } from "./screens/party.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { StateScreen } from "./screens/state.tsx";

const WAITING = { title: "Waiting for the game", text: "Load a save and this screen wakes up" };
/** What to say while there is no game to show. */
const STATES = {
  launcher: { ...WAITING, text: "Choose the enhanced version to begin" },
  starting: { ...WAITING, text: "The game is starting" },
  title: WAITING,
  classic: { title: "This is the classic version", text: "The companion works with the enhanced one. The game itself is fine" },
  unsupported: { title: "This game version is not supported yet", text: "The game itself is fine. Nothing is read from it" },
  stopped: { title: "The companion stopped reading", text: "The game itself is fine. Link check says why" },
};

/** The archives are read only once a save is loaded: until then the game itself is busy with its files. */
export function App() {
  const scene = useTopic("scene")?.at;
  const hello = useTopic("hello");
  const told = hello?.archives === true || hello?.missing !== undefined;
  return (
    <Art ready={told && (scene === "world" || scene === "battle")} missing={hello?.missing}>
      <Screen />
    </Art>
  );
}

/** Picks the screen. Screens themselves live in src/screens, one file each. */
function Screen() {
  const link = useLink();
  const [scene, battle, party] = [useTopic("scene"), useTopic("battle"), useTopic("party")];
  const [steps, hello] = [useTopic("steps"), useTopic("hello")];
  const [view, send] = useReducer(nextView, firstView);
  const fight = battle?.active ? battle : undefined;
  const fighting = fight !== undefined;
  useEffect(() => send({ type: "game", fighting }), [fighting]);

  if (link === "port_busy") return <StateScreen title="Another companion is in the way" text="Close it, then start the game again" />;
  const live = scene?.at === "world" || scene?.at === "battle";
  const setup = view.tab === "setup";
  if (!setup && (link === "waiting" || !live)) {
    const state = link === "waiting" || !scene ? WAITING : STATES[scene.at as keyof typeof STATES];
    return <StateScreen {...state} onCheck={() => send({ type: "tap", tab: "setup" })} />;
  }
  const silent = link !== "connected" && !setup;
  const rail = <Rail open={view.tab} onTap={(tab) => send({ type: "tap", tab })} />;
  const battling = view.tab === "battle" && fight !== undefined;
  return (
    <div className="scene relative h-full">
      <div className={`h-full bg-[#060e114d] ${silent ? "[&_main]:opacity-40" : ""}`}>
        {battling ? (
          <div className="flex h-full flex-col">
            <div className="min-h-0 flex-1">
              <BattleScreen fight={fight} rail={rail} />
            </div>
            {!silent && (fight.quiet ?? 0) >= 90 && (
              <p className="shrink-0 bg-[#0d1d21e6] py-1 text-center text-[16px] font-bold text-[#eadfbd]">
                Nothing has moved for a while. This battle may be over
              </p>
            )}
          </div>
        ) : (
          <div className="flex h-full portrait:flex-col">
            <div className="min-h-0 min-w-0 flex-1">
              {setup ? (
                <SetupScreen connected={link !== "waiting"} steps={steps} version={hello?.exporter} />
              ) : view.tab === "party" ? (
                <PartyScreen members={party?.members ?? []} />
              ) : (
                <NoBattle broken={steps?.battle === "failed"} />
              )}
            </div>
            {rail}
          </div>
        )}
      </div>
      {silent && <Silence />}
    </div>
  );
}

function NoBattle({ broken }: { broken: boolean }) {
  return (
    <main className="flex h-full items-end p-6">
      <div className="paper paper-plate w-full px-4 py-4">
        <h1 className="title text-[28px] leading-[32px]">{broken ? "The battle could not be read" : "No battle now"}</h1>
        <p>{broken ? "Setup says why" : "This opens by itself when one starts"}</p>
      </div>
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
    <p className="paper paper-plate title absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap px-6 py-4 text-[26px]">
      No signal for {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </p>
  );
}
