import { useTouch } from "@mods/hollow/touch";
import { useSize } from "@mods/ui";
import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { playedIn, type Level, type Mark as Marked } from "../logic/level.ts";
import { PINS_MOST, type Pin } from "../logic/pins.ts";
import { apart, flat, type Spot3 } from "../logic/place.ts";
import { calledOf, isTold, type Spot } from "../logic/quiz.ts";
import { namesAt } from "../logic/areas.ts";
import type { Offer, Task } from "../logic/tasks.ts";
import { CLOSE, edgeOf, farthest, overview, pan, START, together, within, zoom, type View } from "../logic/view.ts";
import type { Trail, Way } from "../logic/way.ts";
import { Feats } from "../parts/feats.tsx";
import { LevelPaint } from "../parts/level-paint.tsx";
import { useSteps } from "../parts/use-steps.ts";
import { Card, Choice, OfferFacts, PinCard, TaskFacts } from "../parts/map-card.tsx";
import type { Stamp } from "../parts/stamps.ts";
import { PlaceSticker } from "../parts/wall.tsx";
import type { Telling } from "../settings.ts";

/** What another page asked to see. */
export type Goal = { kind: "spot"; key: string; at: Spot3 } | { kind: "task" | "offer"; id: string; at: Spot3 };
type Signed = "stop" | "way" | "shop" | "quest";
type Chosen =
  | { kind: "spot"; keys: readonly string[] }
  | { kind: "task"; id: string }
  | { kind: "offer"; id: string }
  | { kind: "pin"; id: number }
  | { kind: Signed; name: string | undefined; at: Spot3 };
const WHAT: Record<Signed, string> = { stop: "Named place", way: "Way to another level", shop: "Skate shop", quest: "Quest giver" };

interface Props {
  /** Missing until it was read once. */
  level: Level | undefined;
  /** What to say in its place. */
  blank: string;
  marks: readonly Marked[];
  /** Of this level, or nothing. */
  way: Way | undefined;
  /** Who did the tricks here, for not calling a square after them. */
  who: readonly (string | undefined)[];
  trail: Trail | undefined;
  spots: readonly Spot[];
  telling: Telling;
  /** Spots whose tricks were asked for one by one. */
  revealed: ReadonlySet<string>;
  onReveal: (key: string) => void;
  /** In the order of the game's list, the tracked one first. Those with a place in this level are marked. */
  tasks: readonly Task[];
  /** They are not what the game says now, and why. */
  old: string | undefined;
  /** What can be picked up here. Missing while that is unknown: then whoever gives missions is marked instead. */
  offers: readonly Offer[] | undefined;
  pins: readonly Pin[];
  goal: Goal | undefined;
  /** He moves: not in a menu, a replay or with the game closed. */
  live: boolean;
  place: string | undefined;
  onPin: (at: Spot3) => void;
  onName: (id: number, name: string) => void;
  onUnpin: (id: number) => void;
}

/** The whole level from above. */
export function MapScreen(props: Props) {
  const { level, blank, marks, who, way, trail, spots, telling, revealed, onReveal, tasks, old, offers, pins, goal, live, place, onPin, onName, onUnpin } =
    props;
  const box = useRef<HTMLDivElement>(null);
  const size = useSize(box);
  const you = useSteps(useMemo(() => way && flat(way.at), [way]));
  const [follow, setFollow] = useState(goal === undefined);
  const [moved, setMoved] = useState<View | undefined>(goal && { x: goal.at[0], y: goal.at[1], scale: 12 });
  const [chosen, setChosen] = useState<Chosen | undefined>(goal && (goal.kind === "spot" ? { kind: "spot", keys: [goal.key] } : { kind: goal.kind, id: goal.id })); // prettier-ignore
  const following = follow && you !== undefined;

  const edge = useMemo(() => level && playedIn(level, marks.flatMap((m) => m.at)), [level, marks]); // prettier-ignore
  const least = size ? farthest(edge, size) : 1;
  const start = useMemo(() => (size && !you ? overview(edge, size) : undefined), [size, edge, !you]);
  /** Where the map followed him to last: it stays there when the game closes. */
  const followed = useRef<View>(undefined);
  const last = follow && !you ? followed.current : undefined;
  const at = moved ?? last ?? start ?? { x: you?.[0] ?? 0, y: you?.[1] ?? 0, scale: START };
  // the same object while nothing moves: then the picture is not drawn again
  const [middle, down] = following ? you : last ? [last.x, last.y] : [at.x, at.y];
  const view: View = useMemo(() => ({ x: middle, y: down, scale: at.scale }), [middle, down, at.scale]);
  if (following) followed.current = view;
  // two fingers move twice before the page draws again: the second goes on from the first
  const latest = useRef(view);
  latest.current = view;
  const change = (next: View) => setMoved((latest.current = within(next, edge, you)));
  const by = (factor: number) => size && change(zoom(latest.current, factor, size, least));
  const touch = useTouch({
    onMove: (dx, dy) => (setFollow(false), change(pan(latest.current, dx, dy))),
    onPinch: (factor, x, y, dx, dy) =>
      size && (following ? by(factor) : ((followed.current = undefined), change(zoom(pan(latest.current, dx, dy), factor, size, least, { x, y })))),
    onTap: () => setChosen(undefined),
  });

  const shown = telling !== "hidden";
  const edges = useMemo(() => (shown ? marks.filter((m) => m.kind === "rail" || m.kind === "ledge") : []), [marks, shown]);
  const placed = useMemo(
    () => (shown ? spots.flatMap((s) => (s.at ? [{ ...s, ...calledOf(s, isTold(s, telling, revealed)), at: s.at }] : [])) : []),
    [spots, shown, telling, revealed],
  );
  const drawn = useMemo(() => together(placed, view.scale, 84, 44), [placed, view.scale]);
  const areas = useMemo(() => namesAt(marks, who), [marks, who]);
  const [targets, given] = useMemo(() => {
    const on = tasks.flatMap((t, i) => (t.at ? [{ ...t, at: t.at, number: i + 1 }] : []));
    const pins = together(on, view.scale, 40, 44);
    // the quieter ones wait until there is room for them
    const free = (offers ?? []).filter(
      (o) => !pins.some((p) => near(p.at, o.at, view.scale, 42, 46)) && !drawn.some((s) => near(s.at, o.at, view.scale, 62, 40)),
    );
    return [pins, together(free, view.scale, 36, 40)];
  }, [tasks, offers, drawn, view.scale]);
  const signs = useMemo(() => {
    // pins and bubbles stand above their place
    const above = (at: Spot3, px: number): Spot3 => [at[0], at[1] - px / view.scale, at[2]];
    const taken = [
      ...drawn.map((s) => ({ at: s.at, half: 44, high: 22 })),
      ...targets.map((t) => ({ at: above(t.at, t.of[0]!.tracked ? 34 : 25), half: 24, high: t.of[0]!.tracked ? 34 : 25 })),
      ...given.map((t) => ({ at: above(t.at, 19), half: 19, high: 19 })),
    ];
    const order = ["stop", "area", "shop", "quest", "way"] as const;
    const list = [...marks.map((m) => ({ kind: m.kind, name: m.name, at: m.at[0]! })), ...areas.map((a) => ({ kind: "area" as const, ...a }))];
    return order
      .flatMap((kind) => (kind !== "quest" || (shown && !offers) ? list.filter((m) => m.kind === kind) : []))
      .flatMap((m) => {
        const half = m.kind === "stop" ? Math.min(105, 14 + 5 * m.name!.length) : m.kind === "area" ? 11 * m.name!.length : 21;
        const free = (at: Spot3) => !taken.some((t) => near(t.at, at, view.scale, half + t.half, t.high + 21));
        // what belongs to a whole square can stand anywhere on it
        const at = m.kind === "area" ? [0, 34, -34, 50, -50, 92, -92].filter((d) => Math.abs(d) < 32 * view.scale).map((d): Spot3 => [m.at[0], m.at[1] + d / view.scale, m.at[2]]).find(free) : free(m.at) ? m.at : undefined; // prettier-ignore
        if (!at || (m.kind === "area" && view.scale > 9)) return [];
        taken.push({ at, half, high: 21 });
        return [{ kind: m.kind as Signed | "area", name: m.kind === "stop" || m.kind === "area" ? m.name : undefined, at }];
      });
  }, [marks, areas, shown, offers === undefined, drawn, targets, given, view.scale]);

  const here = (p: Spot3) =>
    size !== undefined && Math.abs(p[0] - view.x) * view.scale < size.width * 0.75 && Math.abs(p[1] - view.y) * view.scale < size.height * 0.75;
  /** The buttons on the right lie over the map: what would be half under them waits until it is moved. `half`: of its width, px. */
  const clear = (p: Spot3, half: number) => {
    if (!size) return false;
    const [x, y] = [size.width / 2 + (p[0] - view.x) * view.scale, size.height / 2 + (p[1] - view.y) * view.scale];
    return here(p) && (x + half < size.width - KNOBS.wide || x - half > size.width || y > KNOBS.high);
  };
  const put = (p: readonly number[]): CSSProperties => ({ left: p[0]! * view.scale, top: p[1]! * view.scale });
  const open = chosen?.kind === "spot" ? spots.filter((s) => chosen.keys.includes(s.key)) : [];
  const holds = (group: { of: readonly { id: string }[] }, kind: "task" | "offer") => chosen?.kind === kind && group.of.some((x) => x.id === chosen.id);
  const offer = chosen?.kind === "offer" ? offers?.find((o) => o.id === chosen.id) : undefined;
  const beside = (kind: "task" | "offer"): readonly { id: string; title: string }[] =>
    (kind === "task" ? targets : given).find((g) => holds(g, kind))?.of ?? [];
  const [spot, pin, task] = [
    chosen?.kind === "spot" ? (open.find((s) => s.key === chosen.keys[0]) ?? open[0]) : undefined,
    chosen?.kind === "pin" ? pins.find((p) => p.id === chosen.id) : undefined,
    chosen?.kind === "task" ? tasks.find((t) => t.id === chosen.id) : undefined,
  ];
  const close = () => setChosen(undefined);
  /** The mission the map leads to: the one that is open, or the tracked one. */
  const lead = task?.at ? task : tasks.find((t) => t.tracked && t.at);
  const gaps = useMemo(
    () => placed.flatMap((s) => (s.to && (view.scale >= 10 || s.key === spot?.key) ? [{ at: s.at, to: s.to, open: s.key === spot?.key }] : [])),
    [placed, view.scale >= 10, spot?.key],
  );
  const away = lead?.at && size && edgeOf(lead.at, view, size);
  const arrow = away && lead?.at ? { ...away, text: you ? `${Math.round(apart(you, lead.at))} m` : "" } : undefined;
  const signsShown = signs.filter((s) => clear(s.at, s.kind === "area" ? 11 * s.name!.length : s.kind === "stop" ? Math.min(105, 14 + 5 * s.name!.length) : 18)); // prettier-ignore
  const drawnShown = drawn.filter((s) => clear(s.at, 40));
  const givenShown = given.filter((o) => clear(o.at, 18));
  const targetsShown = [...targets]
    .reverse() // the tracked one over the others
    .filter((t) => (t.of[0]!.tracked ? here(t.at) : clear(t.at, 18)))
    // a spot of the quiz in the same place stays readable under it
    .map((t) => ({ ...t, up: drawn.some((s) => near(s.at, t.at, view.scale, 50, 30)) ? 20 : 0 }));
  const pinsShown = pins.filter((p) => here(p.at)).map((p) => ({ ...p, under: drawn.some((s) => covers(p.at, s.at, view.scale)) }));
  const isNamed = (at: Spot3, of: readonly unknown[]) => of.length === 1 && view.scale >= 11 && clear(at, 95);
  const stamps: Stamp[] = [
    ...signsShown.map(({ kind, name = "", at }): Stamp => {
      const open = chosen?.kind === kind && chosen.at === at;
      return kind === "area" || kind === "stop" ? { kind, name, at, open } : { kind, at, open };
    }),
    ...drawnShown.map(({ at, of }): Stamp => ({
      kind: "spot",
      at,
      sort: of.length === 1 ? of[0]!.sort : undefined,
      done: of.reduce((n, s) => n + s.done, 0),
      of: of.reduce((n, s) => n + s.feats.length, 0),
      open: chosen?.kind === "spot" && of.some((s) => chosen.keys.includes(s.key)),
      name: isNamed(at, of) ? of[0]!.name : undefined,
    })),
    ...givenShown.map((o): Stamp => ({ kind: "offer", at: o.at, open: holds(o, "offer") })),
    ...targetsShown.map(({ at, of, up, ...t }): Stamp => ({ kind: "target", at, up, tracked: of[0]!.tracked, label: String(of[0]!.number), open: holds({ ...t, of }, "task") })), // prettier-ignore
    ...pinsShown.map(({ at, name, under }): Stamp => ({ kind: "pin", at, name, under })),
  ];
  // the same objects while nothing changed: then the picture is not painted again
  const painted = useMemo(() => ({ stamps, arrow }), [JSON.stringify([stamps, arrow])]);
  return (
    <main className="relative h-full overflow-hidden">
      <div ref={box} data-clip className="night absolute inset-0 touch-none overflow-hidden" {...touch}>
        {size && (
          <LevelPaint
            level={level}
            box={edge}
            view={view}
            size={size}
            you={you}
            edges={edges}
            trail={trail?.points}
            lead={live ? lead?.at : undefined}
            gaps={gaps}
            stamps={painted.stamps}
            dir={way?.dir}
            away={painted.arrow}
            dim={!live && way !== undefined}
          />
        )}
        {size && (
          <div
            data-over // the edge of the screen cuts through what moves with the map; `together` and `signs` keep its marks apart
            data-clip
            className="absolute left-0 top-0 h-0 w-0"
            style={{ transform: `translate(${size.width / 2 - view.x * view.scale}px, ${size.height / 2 - view.y * view.scale}px)` }}
          >
            {signsShown.map((s) => {
              if (s.kind === "area") return null;
              const { kind, name, at } = s;
              return (
                <Mark
                  key={`${kind}${at}`}
                  style={put(at)}
                  wide={kind === "stop" ? Math.min(210, 28 + 10 * name!.length) : 46}
                  label={name ?? WHAT[kind]}
                  onPress={() => setChosen({ kind, name, at })}
                />
              );
            })}
            {drawnShown.map(({ at, of }) => (
              <Mark
                key={of[0]!.key}
                style={put(at)}
                wide={88}
                below={isNamed(at, of) ? Math.min(190, 10 * of[0]!.name.length) : 0}
                label={of.length > 1 ? `${of.length} spots` : of[0]!.name}
                onPress={() => {
                  if (of.length === 1 || view.scale >= CLOSE) return setChosen({ kind: "spot", keys: of.map((s) => s.key) });
                  setFollow(false);
                  change(zoom({ x: at[0], y: at[1], scale: view.scale }, 2.2, size, least));
                }}
              />
            ))}
            {givenShown.map(({ at, of }) => (
              <Mark key={of[0]!.id} style={put(at)} tip label={`Mission to get: ${of[0]!.title}`} onPress={() => setChosen({ kind: "offer", id: of[0]!.id })} />
            ))}
            {targetsShown.map(({ at, of, up }) => (
              <Mark
                key={of[0]!.id}
                style={{ ...put(at), marginTop: -up }}
                tip
                high={of[0]!.tracked ? 68 : 50}
                label={`Task ${of[0]!.title}`}
                onPress={() => setChosen({ kind: "task", id: of[0]!.id })}
              />
            ))}
            {pinsShown.map((p) => (
              <Mark
                key={p.id}
                style={{ ...put(p.at), marginTop: p.under ? 52 : 0 }}
                tip
                high={52}
                wide={28 + 11 * p.name.length}
                label={`Pin ${p.name}`}
                onPress={() => setChosen({ kind: "pin", id: p.id })}
              />
            ))}
          </div>
        )}
      </div>
      {arrow && lead?.at && size && (
        <button
          type="button"
          aria-label={`To ${lead.title}`}
          onClick={() => (setFollow(false), change({ x: lead.at![0], y: lead.at![1], scale: Math.max(view.scale, START) }))}
          className="absolute -ml-8 -mt-8 h-[72px] w-16"
          style={{ left: size.width / 2 + arrow.x, top: size.height / 2 + arrow.y }}
        />
      )}
      {place && (
        <div className="pointer-events-none absolute left-4 top-3">
          <PlaceSticker name={place} />
        </div>
      )}
      {!level && <p className="paint pointer-events-none absolute inset-x-6 bottom-7 text-center font-marker text-[28px] leading-8">{blank}</p>}
      <div className="absolute right-2.5 top-3 flex flex-col gap-2">
        {you && (
          <Knob label="Follow me" on={following} onPress={() => (setFollow(true), setMoved(view))}>
            <circle r="5" fill="currentColor" stroke="none" />
            <circle r="9.5" />
            <path d="M0-14V-9M0 9V14M-14 0H-9M9 0H14" />
          </Knob>
        )}
        <Knob label="Closer" onPress={() => by(1.6)}>
          <path d="M-9 0H9M0-9V9" />
        </Knob>
        <Knob label="Farther" onPress={() => by(1 / 1.6)}>
          <path d="M-9 0H9" />
        </Knob>
        {you && live && pins.length < PINS_MOST && (
          <Knob
            label="Pin this place"
            onPress={() => {
              onPin(you);
              setChosen({ kind: "pin", id: 1 + Math.max(0, ...pins.map((p) => p.id)) });
            }}
          >
            <path d="M0 13C-5 5-9 1-9-4A9 9 0 0 1 9-4C9 1 5 5 0 13Z" />
            <circle cy="-4" r="2.5" fill="currentColor" />
          </Knob>
        )}
      </div>
      {spot && shown && (
        <Card title={calledOf(spot, isTold(spot, telling, revealed)).name} onClose={close}>
          <Choice
            list={open.map((s) => ({ id: s.key, title: calledOf(s, isTold(s, telling, revealed)).name }))}
            at={spot.key}
            onChoose={(key) => setChosen({ kind: "spot", keys: [key, ...open.flatMap((s) => (s.key === key ? [] : s.key))] })}
          />
          <Feats spot={spot} revealed={telling === "reveal" || revealed.has(spot.key)} onReveal={() => onReveal(spot.key)} />
        </Card>
      )}
      {task && (
        <Card title={task.title} onClose={close}>
          <Choice list={beside("task")} at={task.id} onChoose={(id) => setChosen({ kind: "task", id })} />
          <TaskFacts task={task} old={old} />
        </Card>
      )}
      {offer && (
        <Card title={offer.title} onClose={close}>
          <Choice list={beside("offer")} at={offer.id} onChoose={(id) => setChosen({ kind: "offer", id })} />
          <OfferFacts offer={offer} />
        </Card>
      )}
      {pin && <PinCard key={pin.id} pin={pin} onName={(name) => onName(pin.id, name)} onUnpin={() => (onUnpin(pin.id), close())} onClose={close} />}
      {chosen && "at" in chosen && (
        <Card title={WHAT[chosen.kind]} onClose={close}>
          <p className="px-4 py-3 text-[23px] font-bold leading-7">{chosen.name ?? "Marked by the game."}</p>
        </Card>
      )}
    </main>
  );
}

/** The name of a pin stands above its place, or below when it would hide the number of a spot. */
const covers = (pin: readonly number[], spot: readonly number[], scale: number) => {
  const [x, y] = [(spot[0]! - pin[0]!) * scale, (spot[1]! - pin[1]!) * scale];
  return Math.abs(x) < 52 && y < -6 && y > -72;
};

/** The room of the buttons, px. */
const KNOBS = { wide: 66, high: 268 };
const near = (a: Spot3, b: Spot3, scale: number, wide: number, high: number) => Math.abs(a[0] - b[0]) * scale < wide && Math.abs(a[1] - b[1]) * scale < high;

/** What can be tapped. It paints nothing: that is done by LevelPaint. `tip`: it stands on its place, with its point there. */
const Mark = ({
  style,
  label,
  tip = false,
  wide = 46,
  high = 46,
  below = 0,
  onPress,
}: {
  style: CSSProperties;
  label: string;
  tip?: boolean;
  /** At least, px. */
  wide?: number;
  high?: number;
  /** So wide is the name under it, px. */
  below?: number;
  onPress: () => void;
}) => (
  <button
    type="button"
    aria-label={label}
    onClick={onPress}
    style={{ ...style, width: Math.max(46, wide), height: Math.max(46, high) }}
    className={`absolute -translate-x-1/2 ${tip ? "-translate-y-full" : "-translate-y-1/2"}`}
  >
    {below > 0 && <span className="absolute left-1/2 top-full h-6 -translate-x-1/2" style={{ width: below }} />}
  </button>
);
const Knob = ({ label, on = false, onPress, children }: { label: string; on?: boolean; onPress: () => void; children: ReactNode }) => (
  <button
    type="button"
    aria-label={label}
    aria-pressed={on || undefined}
    onClick={onPress}
    className={`knob grid h-[52px] w-[52px] place-items-center ${on ? "knob-on" : ""}`}
  >
    <svg
      viewBox="-16 -16 32 32"
      width={34}
      height={34}
      fill="none"
      stroke="currentColor"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  </button>
);
