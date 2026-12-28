import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { companion } from "./companion.ts";
import type { Game } from "./game.ts";
import { chooseGoal } from "./logic/combos.ts";
import { Build } from "./logic/rules.ts";
import { OLD_AFTER_S, silence, type Silence } from "./logic/silence.ts";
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
  const quiet = useSilence(link);
  const rules = useMemo<Rules>(() => ({ traits: boons?.traits ?? {}, req: boons?.req ?? {}, gods: gods?.gods ?? {} }), [boons, gods]);

  const running = moment.run?.active && hello?.state === "ok" && view !== "idle" && link !== "port_busy";
  return (
    <div data-game={game.id} className="painted absolute inset-0 overflow-hidden">
      {running ? (
        <>
          <div className={`absolute inset-0 ${quiet.dim ? "old" : ""}`}>
            <Playing game={game} rules={rules} run={moment.run!} view={view} moment={moment} />
          </div>
          <Rail
            active={picker.tab(moment)}
            held={picker.isHeld}
            paused={quiet.silence.kind === "brief" || quiet.silence.kind === "old"}
            onTap={(tab) => {
              picker.tap(tab);
              tapped();
              quiet.looked();
            }}
          />
          <SilenceNote silence={quiet.silence} />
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

const STALE_AFTER_S = 6; // the kit calls the link stale this long after the last message

/** Never lets old numbers pass for live ones. `looked` starts the time again, so that a paused player can still read a page. */
function useSilence(link: ReturnType<typeof useLink>): { silence: Silence; dim: boolean; looked: () => void } {
  const [since, setSince] = useState(0);
  const [touched, setTouched] = useState(0);
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const silent = link !== "connected";
  useEffect(() => {
    if (!silent) return;
    setSince(Date.now() - (link === "stale" ? STALE_AFTER_S * 1000 : 0));
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [silent, link]);
  const now = Date.now();
  const what = silence(link, since ? Math.max(0, (now - since) / 1000) : 0);
  return { silence: what, dim: what.kind === "old" && now - touched > OLD_AFTER_S * 1000, looked: () => setTouched(Date.now()) };
}

function SilenceNote({ silence }: { silence: Silence }) {
  if (silence.kind === "live" || silence.kind === "brief") return null;
  if (silence.kind === "old")
    return (
      <div className="border-rim absolute bottom-0 left-0 right-16 z-30 border-t-2 bg-black/90 px-3 py-1.5">
        <h3 className="!text-[23px] !leading-7">{silence.title}</h3>
        <p className="text-[19px] font-bold leading-[22px] text-muted">{silence.text}</p>
      </div>
    );
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/70 text-center">
      <h2>{silence.title}</h2>
      <p className="text-xl font-bold">{silence.text}</p>
    </div>
  );
}
