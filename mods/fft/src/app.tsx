import { useOtherVersion } from "@mods/kit/react";
import { SilenceNote } from "@mods/ui";
import { useEffect, useReducer } from "react";
import { useLink, useTopic } from "./companion.ts";
import { firstView, nextView } from "./logic/view.ts";
import { Art } from "./parts/art.tsx";
import { Rail } from "./parts/rail.tsx";
import { BattleScreen } from "./screens/battle.tsx";
import { PartyScreen } from "./screens/party.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { NoBattle, OldBattle } from "./screens/no-battle.tsx";
import { WaitingScreen } from "./screens/waiting.tsx";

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
  const otherVersion = useOtherVersion();
  const [scene, battle, party] = [useTopic("scene"), useTopic("battle"), useTopic("party")];
  const [steps, hello] = [useTopic("steps"), useTopic("hello")];
  const [view, send] = useReducer(nextView, firstView);
  const fight = battle?.active ? battle : undefined;
  const fighting = fight !== undefined;
  useEffect(() => send({ type: "game", fighting }), [fighting]);

  const live = scene?.at === "world" || scene?.at === "battle";
  const setup = view.tab === "setup";
  if (link === "port_busy" || (otherVersion && link !== "waiting") || (!setup && (link === "waiting" || !live)))
    return <WaitingScreen link={link} scene={scene?.at} onSetup={() => send({ type: "tap", tab: "setup" })} />;
  const silent = link === "stale" && !setup;
  /* on your own turn nothing moves for as long as you think */
  const thinking = fight?.units.some((u) => u.slot === fight.acting && u.yours);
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
            {!silent && (fight.quiet ?? 0) >= 90 && !thinking && <OldBattle />}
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
      {silent && (
        <SilenceNote
          link={link}
          className="paper paper-plate title absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap px-6 py-4 text-[26px]"
        />
      )}
    </div>
  );
}
