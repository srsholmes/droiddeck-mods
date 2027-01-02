import { SilenceNote, UNSUPPORTED, useLinkWords } from "@mods/ui";
import { useMemo, useState } from "react";
import { useLink, useTopic } from "./companion.ts";
import { groundOf, levelOf, marksOf } from "./logic/level.ts";
import { addPin, namePin, removePin } from "./logic/pins.ts";
import { isPartly, TRAVELLING, withWords } from "./logic/kept.ts";
import { citiesOf, whoIn } from "./logic/quiz.ts";
import { offersOf, tasksOf } from "./logic/tasks.ts";
import { GAME, LOG, MAP, nameOf, placeOf, SPOTS, STOPPED, TASKS } from "./logic/words.ts";
import { Cheer, useCheer } from "./parts/cheer.tsx";
import { GripTabs, type Tab } from "./parts/grip-tabs.tsx";
import { SprayFilter } from "./parts/spray.tsx";
import { useKept } from "./parts/use-kept.ts";
import { useTrail } from "./parts/use-trail.ts";
import { MapScreen, type Goal } from "./screens/map.tsx";
import { Message } from "./screens/message.tsx";
import { SetupScreen } from "./screens/setup.tsx";
import { SpotsScreen } from "./screens/spots.tsx";
import { TasksScreen } from "./screens/tasks.tsx";
import { useSettings } from "./settings.ts";
/** The same one each time: a new one would have the map painted again. */
const NO_SPOTS: readonly never[] = [];

/** Which screen shows when. What was read once can be looked at with the game closed too. */
export function App() {
  const link = useLink();
  const words = useLinkWords(link, GAME, { log: LOG });
  const [hello, steps, status, told] = [useTopic("hello"), useTopic("steps"), useTopic("status"), useTopic("place")];
  const place = told?.level === TRAVELLING ? undefined : told;
  const [way, things, shapes, levels] = [useTopic("way"), useTopic("things"), useTopic("shapes"), useTopic("levels")];
  const { spots: telling } = useSettings();
  const linked = link === "connected" || link === "stale";
  /** With the game closed what was kept stands for them, if it was not cleared. */
  const now = <T,>(x: T) => (linked ? x : undefined);
  const [tasks, tricks, done] = [now(useTopic("tasks")), now(useTopic("tricks")), now(useTopic("done"))];
  const kept = useKept({ place: now(place), shapes, things, tricks, done, tasks, levels: now(levels) });
  const { level: here, seen, book } = kept;
  const trail = useTrail(way);
  const cheered = useCheer(link === "connected" && done?.state === "done" ? done.list : undefined);
  const [tab, setTab] = useState<Tab>("map");
  const [goal, setGoal] = useState<{ n: number; at?: Goal; level?: string | undefined }>({ n: 0 });
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(new Set());

  const nameOfLevel = (level: string) => nameOf({ level, name: kept.nameOfLevel(level) });
  const marks = useMemo(() => (seen ? marksOf({ list: seen.things }) : []), [seen]);
  const level = useMemo(() => (seen?.boxes.length || seen?.green.length ? levelOf(seen, groundOf(marks)) : undefined), [seen, marks]); // prettier-ignore
  /** What the game says now, with the words of last time where they are not read yet. */
  const current = tasks?.state === "reading" || tasks?.state === "done" ? tasks : undefined;
  const old = current
    ? isPartly(current.list, book.tasks)
      ? TASKS.partly
      : undefined
    : !linked
      ? TASKS.closed
      : tasks?.state === "off"
        ? TASKS.old
        : TASKS.early;
  const list = useMemo(() => tasksOf(current ? withWords(current.list, book.tasks) : (book.tasks ?? []), here, marks), [current, book.tasks, here, marks]);
  const offers = useMemo(() => (tasks?.offers ? offersOf(tasks.offers, marks) : undefined), [tasks, marks]);
  const cities = useMemo(
    () =>
      // the first time, while it is still read, with what there is
      citiesOf(
        book.tricks ?? tricks?.list ?? [],
        new Set([...(book.done ?? []), ...(done?.list ?? [])]),
        here,
        (l) => {
          const other = l === here ? undefined : kept.seenOf(l);
          return l === here ? marks : other && marksOf({ list: other.things });
        },
        book.tricks !== undefined,
      ),
    [book.tricks, tricks, book.done, done, here, marks, kept.seenOf],
  );
  const city = cities[0]?.level === here ? cities[0] : undefined;
  const who = useMemo(() => whoIn(here, book.tricks), [here, book.tricks]);

  const show = (at: Goal) => (setGoal({ n: goal.n + 1, at, level: here }), setTab("map"));
  const open = (next: Tab) => (setGoal({ n: goal.n + 1 }), setTab(next));
  const reveal = (key: string) => setRevealed((was) => new Set([...was, key]));
  /** Of the level that is shown. */
  const of = <T extends { level: string }>(x: T | undefined) => (linked && x?.level === here ? x : undefined);

  const stage = now(status)?.stage;
  /** Why nothing new comes. Said above what was kept, too. */
  const wrong =
    words?.kind === "busy" || words?.kind === "other-version" ? words : stage === "unsupported" ? UNSUPPORTED : stage === "stopped" ? STOPPED : undefined;
  const empty = { map: here === undefined, tasks: !list.length && !offers?.length, spots: !cities.length, setup: false }[tab];
  /** In place of a page that has nothing to show yet. */
  const instead = (why: { title: string; text: string }) => {
    const { title, text } = wrong ?? (words?.kind === "waiting" ? words : why);
    return <Message title={title} text={text} />;
  };
  /** In place of the shapes of the level. */
  const blank = () => {
    const state = of(shapes)?.state;
    if (stage === "stopped") return MAP.stopped;
    if (state === "off") return MAP.off;
    if (state === "done") return MAP.nothing;
    return linked && told ? MAP.reading : MAP.never;
  };
  const page = {
    map: () =>
      here === undefined ? (
        instead(MAP.menu)
      ) : (
        <MapScreen
          key={`${here} ${goal.n}`}
          level={level}
          blank={blank()}
          marks={marks}
          who={who}
          way={of(way)}
          trail={of(trail)}
          spots={city?.spots ?? NO_SPOTS}
          telling={telling}
          revealed={revealed}
          onReveal={reveal}
          tasks={list}
          old={old}
          offers={offers}
          pins={kept.pins[here] ?? []}
          goal={goal.level === here ? goal.at : undefined}
          live={link === "connected" && status?.stage === "playing"}
          place={placeOf({ level: here, name: kept.nameOfLevel(here) })}
          onPin={(at) => kept.change(here, (pins) => addPin(pins, at))}
          onName={(id, name) => kept.change(here, (pins) => namePin(pins, id, name))}
          onUnpin={(id) => kept.change(here, (pins) => removePin(pins, id))}
        />
      ),
    tasks: () =>
      !empty ? (
        <TasksScreen
          tasks={list}
          offers={offers ?? []}
          here={here}
          nameOf={nameOfLevel}
          saves={tasks?.saves ?? false}
          old={list.length ? old : undefined}
          onShow={(t) => t.at && show({ kind: "task", id: t.id, at: t.at })}
          onShowOffer={(o) => show({ kind: "offer", id: o.id, at: o.at })}
        />
      ) : (
        instead(tasks?.state === "off" ? TASKS.off : tasks?.state === "done" || (!linked && book.tasks) ? TASKS.none : TASKS.reading)
      ),
    spots: () =>
      !empty ? (
        <SpotsScreen
          cities={cities}
          here={here}
          nameOf={nameOfLevel}
          telling={telling}
          revealed={revealed}
          onReveal={reveal}
          onShow={(s) => s.at && show({ kind: "spot", key: s.key, at: s.at })}
        />
      ) : (
        instead(tricks?.state === "off" ? SPOTS.off : tricks?.state === "done" ? SPOTS.none : SPOTS.reading)
      ),
    setup: () => (
      <SetupScreen
        link={link}
        hello={linked ? hello : undefined}
        steps={linked ? steps : undefined}
        status={linked ? status : undefined}
        shapes={of(shapes)}
        tasks={tasks}
        tricks={tricks}
        done={done}
        kept={kept.kept}
        onClear={kept.clear}
      />
    ),
  };
  const quiet = link === "stale" && tab === "map";
  return (
    <div className="wall relative flex h-full flex-col">
      <SprayFilter />
      {wrong && !empty && (
        <p role="status" className="label shrink-0 px-4 py-1.5 text-[20px] leading-6">
          <b>{wrong.title}.</b> {wrong.text}
        </p>
      )}
      <div className={`relative min-h-0 flex-1 ${quiet ? "opacity-45" : ""}`}>{page[tab]()}</div>
      {cheered.length > 0 && <Cheer ids={cheered} cities={cities} telling={telling} revealed={revealed} />}
      {quiet && (
        <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center pb-14">
          <SilenceNote link={link} className="gaffer px-8 py-3 font-marker text-[28px]" />
        </div>
      )}
      <GripTabs active={tab} onChange={open} />
    </div>
  );
}
