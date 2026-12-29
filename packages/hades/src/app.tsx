import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useOtherVersion } from "@mods/kit/react";
import { useSecondsIn } from "@mods/ui";
import { companion } from "./companion.ts";
import { DisplayContext, useDisplay, type Display, type DisplayPlaces } from "./display.ts";
import type { Game } from "./game.ts";
import { HintsContext, useHints, type HintSettings } from "./hints.ts";
import { chooseGoal } from "./logic/combos.ts";
import { Build } from "./logic/rules.ts";
import { OLD_AFTER_S, silence, type Silence } from "./logic/silence.ts";
import { ViewPicker, type Moment, type View } from "./logic/view.ts";
import { QuietNote } from "./parts/quiet-note.tsx";
import { Rail } from "./parts/rail.tsx";
import { aboveStrip, Strip } from "./parts/vitals.tsx";
import type { Part, Rules, Run } from "./protocol.ts";
import { BoonsScreen } from "./screens/boons.tsx";
import { FightScreen, NextBossScreen } from "./screens/boss.tsx";
import { BuildScreen } from "./screens/build.tsx";
import { RunContext } from "./screens/context.ts";
import { DoorsScreen } from "./screens/doors.tsx";
import { IdleScreen, type Known } from "./screens/idle.tsx";
import { OfferScreen } from "./screens/offer.tsx";
import { RunScreen } from "./screens/run.tsx";
import { SetupScreen } from "./screens/setup.tsx";

const { useLink, useTopic, useLastError, useTellGame } = companion;

/** Picks the screen; the screens themselves are in src/screens. */
export function App({ game, settings, places }: { game: Game; settings: HintSettings; places: DisplayPlaces }) {
  const link = useLink();
  const hello = useTopic("hello");
  const boons = useTopic("rules");
  const gods = useTopic("gods");
  const problem = useLastError();
  const moment: Moment = { context: useTopic("context"), run: useTopic("run"), doors: useTopic("doors"), offer: useTopic("offer"), boss: useTopic("boss") };
  const { hints } = settings.useSettings();
  const choice = useMemo(() => ({ hints, change: (on: boolean) => settings.change({ hints: on }) }), [hints, settings]);
  const { view, picker, tapped } = useView(moment, hints);
  const quiet = useQuiet(link);
  const rules = useMemo<Rules>(() => ({ traits: boons?.traits ?? {}, req: boons?.req ?? {}, gods: gods?.gods ?? {} }), [boons, gods]);

  const otherVersion = useOtherVersion();
  const running = moment.run?.active && hello?.state === "ok" && view !== "idle" && link !== "port_busy" && !otherVersion;
  const display = useDisplayNow(places, running === true, moment.context?.hidden);
  const known: Known = { link, hello, rules: boons && rules, context: moment.context, run: moment.run, problem };
  return (
    <HintsContext value={choice}>
      <DisplayContext value={display}>
        <div data-game={game.id} className="painted absolute inset-0 overflow-hidden">
          {running ? (
            <>
              <div className={`absolute inset-0 ${quiet.dim ? "old" : ""}`}>
                <Playing game={game} rules={rules} run={moment.run!} view={view} moment={moment} known={known} />
              </div>
              <Rail
                hints={hints}
                active={picker.tab(moment)}
                held={picker.isHeld}
                paused={quiet.silence.kind === "brief" || quiet.silence.kind === "old"}
                onTap={(tab) => {
                  picker.tap(tab);
                  tapped();
                  quiet.looked();
                }}
              />
              <QuietNote silence={quiet.silence} />
            </>
          ) : (
            <IdleScreen game={game} known={known} />
          )}
        </div>
      </DisplayContext>
    </HintsContext>
  );
}

function Playing({ game, rules, run, view, moment, known }: { game: Game; rules: Rules; run: Run; view: View; moment: Moment; known: Known }) {
  const { hints } = useHints();
  // The Run screen and a fight without hints show how you are doing anyway. Elsewhere it stands below when the game does not show it.
  const display = useDisplay();
  const strip = view !== "run" && (view !== "fight" || hints) && (display.onlyHere.health || display.onlyHere.money);
  const last = useRef<string>(undefined);
  const value = useMemo(() => {
    const build = new Build(rules, run);
    return { game, build, hints, strip, goal: hints ? chooseGoal(game, build, last.current) : undefined };
  }, [game, rules, run, hints, strip]);
  useEffect(() => {
    last.current = value.goal?.id;
  }, [value]);
  return (
    <RunContext value={value}>
      <div className={`absolute inset-x-0 top-0 ${strip ? aboveStrip(display) : "bottom-0"}`}>
        {view === "offer" && moment.offer ? (
          <OfferScreen offer={moment.offer} />
        ) : view === "fight" && moment.boss ? (
          <FightScreen boss={moment.boss} />
        ) : view === "nextBoss" ? (
          <NextBossScreen />
        ) : view === "doors" && moment.doors ? (
          <DoorsScreen doors={moment.doors} />
        ) : view === "build" ? (
          hints ? (
            <BuildScreen />
          ) : (
            <BoonsScreen />
          )
        ) : view === "setup" ? (
          <SetupScreen known={known} />
        ) : (
          <RunScreen />
        )}
      </div>
      {strip && <Strip run={run} />}
    </RunContext>
  );
}

/** How long the game may take to answer: a word a second and its next look at the player's display. */
const ANSWER_MS = 4000;

/** Tells the game what to hide, and says what each screen draws. Between runs this page shows none of it, so the game shows all. */
function useDisplayNow(places: DisplayPlaces, running: boolean, hidden: readonly string[] = []): Display {
  const now = places.usePlaces();
  const above = places.useHiddenAbove();
  const wanted = running ? above : NOTHING;
  useTellGame("hide", { parts: wanted });
  const missing = wanted.filter((p) => !hidden.includes(p)).join();
  const [late, setLate] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setLate(missing), missing ? ANSWER_MS : 0);
    return () => clearTimeout(timer);
  }, [missing]);
  return useMemo(() => {
    const each = (test: (p: Part) => boolean) => Object.fromEntries(places.names.map((p) => [p, test(p)])) as Record<Part, boolean>;
    const refused = missing && missing === late ? (missing.split(",") as Part[]) : [];
    return { places, shows: each((p) => now[p] !== "top"), onlyHere: each((p) => now[p] === "bottom"), refused };
  }, [places, now, missing, late]);
}
const NOTHING: Part[] = [];

function useView(moment: Moment, hints: boolean) {
  const [picker] = useState(() => new ViewPicker());
  const [, tapped] = useReducer((n: number) => n + 1, 0);
  const now = performance.now();
  const view = picker.update(moment, now, hints);
  const settlesAt = picker.settlesAt;
  useEffect(() => {
    if (settlesAt === undefined) return;
    const timer = setTimeout(tapped, Math.max(0, settlesAt - performance.now()) + 5);
    return () => clearTimeout(timer);
  }, [settlesAt]);
  return { view, picker, tapped };
}

/** Never lets old numbers pass for live ones. `looked` starts the time again, so that a paused player can still read a page. */
function useQuiet(link: ReturnType<typeof useLink>): { silence: Silence; dim: boolean; looked: () => void } {
  const [touched, setTouched] = useState(0);
  const what = silence(link, useSecondsIn(link));
  return { silence: what, dim: what.kind === "old" && Date.now() - touched > OLD_AFTER_S * 1000, looked: () => setTouched(Date.now()) };
}
