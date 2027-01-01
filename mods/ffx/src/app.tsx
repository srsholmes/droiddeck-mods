import { useOtherVersion } from "@mods/kit/react";
import { SilenceNote } from "@mods/ui";
import { useEffect, useReducer, useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { follow, noFight } from "./logic/battle.ts";
import { isBoosted, withSensor } from "./logic/boost.ts";
import { AFTER_BATTLE_MS, battleState, firstView, nextView, openTab, type Tab } from "./logic/view.ts";
import { ArtLoader } from "./parts/art.tsx";
import { Rail } from "./parts/rail.tsx";
import { BattleScreen } from "./screens/battle.tsx";
import { BoostScreen } from "./screens/boost.tsx";
import { MapScreen } from "./screens/map.tsx";
import { NoBattle } from "./screens/no-battle.tsx";
import { SettingsScreen } from "./screens/settings.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";

/** Picks the screen. Screens themselves live in src/screens, one file each. */
export function App() {
  const link = useLink();
  const otherVersion = useOtherVersion();
  const scene = useTopic("scene");
  const battle = useTopic("battle");
  const party = useTopic("party");
  const [map, here, seen, chests] = [useTopic("map"), useTopic("here"), useTopic("seen"), useTopic("chests")];
  const boosters = useTopic("boosters");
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

  const [so, meet] = useState(noFight);
  const now = follow(so, battle, scene?.at);
  if (now !== so) meet(now);

  const tab = openTab(view);
  const tap = (to: Tab) => send({ type: "tap", tab: to });
  const own = tab === "settings" || tab === "setup";
  const silent = link === "stale" && playing !== undefined && !own;

  if (link === "port_busy" || (otherVersion && link !== "waiting")) return <WaitingScreen link={link} scene={scene?.at} />;
  if (!own && (!playing || link === "waiting"))
    return (
      <>
        <ArtLoader />
        <WaitingScreen link={link} scene={scene?.at} onTap={tap} />
      </>
    );
  return (
    <div className="flex h-full portrait:flex-col">
      <ArtLoader />
      <div className={`relative min-h-0 min-w-0 flex-1 ${silent ? "opacity-40" : ""}`}>
        {tab === "boost" ? (
          <BoostScreen boosters={boosters} />
        ) : tab === "settings" ? (
          <SettingsScreen connected={link === "connected"} />
        ) : tab === "setup" ? (
          <SetupScreen link={link} steps={steps} art={art} hello={hello} />
        ) : tab === "battle" ? (
          last?.active && (fighting || view.auto === "battle") ? (
            <BattleScreen battle={withSensor(last, boosters)} party={party} room={room} fight={now} />
          ) : (
            <NoBattle broken={fight === "unreadable"} />
          )
        ) : (
          <MapScreen
            room={room!}
            area={playing?.area}
            map={map}
            here={here}
            seen={seen}
            chests={chests}
            party={party}
            story={playing?.story ?? 0}
            broken={steps?.map === "failed"}
          />
        )}
      </div>
      {silent && (
        <SilenceNote
          link={link}
          className="say absolute left-2 top-1/2 z-20 -translate-y-1/2 border-y border-accent bg-ground px-5 py-3 text-[26px] leading-[30px]"
        />
      )}
      <Rail open={tab} held={view.held !== undefined && !own} boosted={isBoosted(boosters)} onTap={tap} />
    </div>
  );
}
