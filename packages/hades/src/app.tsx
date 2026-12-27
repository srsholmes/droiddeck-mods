import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { companion } from "./companion.ts";
import type { Game } from "./game.ts";
import { chooseGoal } from "./logic/combos.ts";
import { Build } from "./logic/rules.ts";
import { ViewPicker, type Moment, type View } from "./logic/view.ts";
import { Rail } from "./parts/rail.tsx";
import type { Rules, Run } from "./protocol.ts";
import { FightScreen, NextBossScreen } from "./screens/boss.tsx";
import { BuildScreen } from "./screens/build.tsx";
import { RunContext } from "./screens/context.ts";
import { DoorsScreen } from "./screens/doors.tsx";
import { IdleScreen } from "./screens/idle.tsx";
import { OfferScreen } from "./screens/offer.tsx";
import { RunScreen } from "./screens/run.tsx";

const { useLink, useTopic, useLastError } = companion;

/** Picks the screen; the screens themselves are in src/screens. */
export function App({ game }: { game: Game }) {
  const link = useLink();
  const hello = useTopic("hello");
  const boons = useTopic("rules");
  const gods = useTopic("gods");
  const problem = useLastError();
  const moment: Moment = { context: useTopic("context"), run: useTopic("run"), doors: useTopic("doors"), offer: useTopic("offer"), boss: useTopic("boss") };
  const { view, picker, tapped } = useView(moment);
  const rules = useMemo<Rules>(() => ({ traits: boons?.traits ?? {}, req: boons?.req ?? {}, gods: gods?.gods ?? {} }), [boons, gods]);

  const running = moment.run?.active && hello?.state === "ok" && view !== "idle" && link !== "port_busy";
  return (
    <div data-game={game.id} className="painted absolute inset-0 overflow-hidden">
      {running ? (
        <>
          <Playing game={game} rules={rules} run={moment.run!} view={view} moment={moment} />
          <Rail
            active={picker.tab(moment)}
            held={picker.isHeld}
            onTap={(tab) => {
              picker.tap(tab);
              tapped();
            }}
          />
          <Silence link={link} />
        </>
      ) : (
        <IdleScreen game={game} known={{ link, hello, rules: boons && rules, context: moment.context, run: moment.run, problem }} />
      )}
    </div>
  );
}

function Playing({ game, rules, run, view, moment }: { game: Game; rules: Rules; run: Run; view: View; moment: Moment }) {
  const last = useRef<string>(undefined);
  const value = useMemo(() => {
    const build = new Build(rules, run);
    return { game, build, goal: chooseGoal(game, build, last.current) };
  }, [game, rules, run]);
  useEffect(() => {
    last.current = value.goal?.id;
  }, [value]);
  return (
    <RunContext value={value}>
      {view === "offer" && moment.offer ? (
        <OfferScreen offer={moment.offer} />
      ) : view === "fight" && moment.boss ? (
        <FightScreen boss={moment.boss} />
      ) : view === "nextBoss" ? (
        <NextBossScreen />
      ) : view === "doors" && moment.doors ? (
        <DoorsScreen doors={moment.doors} />
      ) : view === "build" ? (
        <BuildScreen />
      ) : (
        <RunScreen />
      )}
    </RunContext>
  );
}

function useView(moment: Moment) {
  const [picker] = useState(() => new ViewPicker());
  const [, tapped] = useReducer((n: number) => n + 1, 0);
  const now = performance.now();
  const view = picker.update(moment, now);
  const settlesAt = picker.settlesAt;
  useEffect(() => {
    if (settlesAt === undefined) return;
    const timer = setTimeout(tapped, Math.max(0, settlesAt - performance.now()) + 5);
    return () => clearTimeout(timer);
  }, [settlesAt]);
  return { view, picker, tapped };
}

/** Never lets old numbers pass for live ones. */
function Silence({ link }: { link: ReturnType<typeof useLink> }) {
  const since = useRef(0);
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const silent = link !== "connected";
  useEffect(() => {
    if (!silent) return;
    since.current = Date.now();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [silent]);
  if (!silent) return null;
  if (link === "stale") return <p className="absolute left-0 top-0 z-30 bg-black/80 px-3 py-1 text-lg font-bold">Paused or loading</p>;
  const seconds = Math.max(0, Math.floor((Date.now() - (since.current || Date.now())) / 1000));
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/70 text-center">
      <h2>
        No signal for {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      </h2>
      <p className="text-xl font-bold">It reconnects by itself</p>
    </div>
  );
}
