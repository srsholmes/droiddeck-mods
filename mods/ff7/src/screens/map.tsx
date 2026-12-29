import { useMemo, useRef, useState, type ReactNode } from "react";
import { useSize } from "@mods/ui";
import { stretchAt } from "../data/missables.ts";
import type { Names } from "../logic/archive.ts";
import { labelWidth, LABEL_HEIGHT, onEdge, placeLabels, viewOf, type Placed } from "../logic/layout.ts";
import { markersFor, type Field, type Marker } from "../logic/markers.ts";
import { PaintingCanvas } from "../parts/canvas.tsx";
import { Face } from "../parts/face.tsx";
import { HintsOff } from "../parts/hints.tsx";
import { Night } from "../parts/night.tsx";
import { RAIL_WIDTH } from "../parts/rail.tsx";
import { useSettings } from "../settings.ts";
import type { LoadedScene } from "../state/scene.ts";

const RANK: Record<Marker["kind"], number> = { take: 0, save: 1, door: 2 };
const COLOUR: Record<Marker["kind"], string> = { take: "#ffe352", save: "#84ecf0", door: "#ffffff" };

/** The window at the bottom: its size with one line, until it is measured, and the space around it. */
const FOOT = { width: 200, height: 44 };
const FOOT_GAP = 10;

/** Until it is measured. */
const PANEL = { width: 538, height: 405 };

interface Props {
  place?: string;
  moment: number;
  gil: number;
  leader: { name: string; face?: string };
  field?: Field;
  scene?: LoadedScene;
  vars?: Uint8Array;
  names?: Names;
  places: ReadonlyMap<number, string>;
}

export function MapScreen({ place, moment, gil, leader, field, scene, vars, names, places }: Props) {
  const { hints } = useSettings();
  const ref = useRef<HTMLDivElement>(null);
  const panel = useSize(ref) ?? PANEL;
  const footRef = useRef<HTMLDivElement>(null);
  /** The room above the window at the bottom, so it never covers you or an exit. */
  const room = panel.height - (useSize(footRef) ?? FOOT).height - 2 * FOOT_GAP;
  const [closing, setClosing] = useState(false);
  const here = scene && field && field.rev === scene.rev ? scene : undefined;
  const painting = here && typeof here.painting !== "string" ? here.painting : undefined;
  const markers = useMemo(
    () => (here?.project && field ? markersFor(here.plan, here.project, field, vars, names, places, hints) : []),
    [here, field, vars, names, places, hints],
  );
  const you = here?.project && field?.you ? here.project(field.you) : undefined;
  const plan = useMemo(() => floorPlan(here), [here]);
  const size = painting ?? plan ?? { width: 538, height: 405 };
  const view = viewOf({ width: panel.width, height: room }, size, you, panel.width - RAIL_WIDTH);
  const on = (p: { x: number; y: number }) => ({ x: view.x + p.x * view.scale, y: view.y + p.y * view.scale });

  const title = place ?? "Somewhere new";
  const titleWidth = title.length * 17;
  const titleRoom = panel.width - RAIL_WIDTH - 20;
  const pin = you && on(you);
  const spots = markers
    .map((m) => ({ ...on(painting && m.kind === "door" ? onEdge(m, painting) : m), text: m.text, rank: RANK[m.kind], kind: m.kind }))
    .filter((s) => s.x > 6 && s.x < panel.width - RAIL_WIDTH + 30 && s.y > 6 && s.y < room + 6);
  const placed = placeLabels(spots, { x: 6, y: 6, width: panel.width - RAIL_WIDTH - 6, height: room }, [
    { x: 0, y: 0, width: Math.min(titleWidth, titleRoom) + 24, height: 54 * Math.ceil(titleWidth / titleRoom) },
    ...(pin ? [{ x: pin.x - 29, y: pin.y - 64, width: 58, height: 68 }] : []),
  ]) as (Placed & { kind: Marker["kind"] })[];
  /**
   * Everything that belongs to the scene slides together when the view follows you. A new scene or panel size starts afresh.
   * The key needs the layer: with one key for both, React never takes the old painting away.
   */
  const scrolling = (layer: "painting" | "markers", children: ReactNode) => (
    <div
      key={`${layer} ${here?.rev} ${panel.width} ${panel.height}`}
      className="absolute left-0 top-0 transition-transform duration-500 ease-linear"
      style={{ transform: `translate(${view.x}px, ${view.y}px)` }}
    >
      {children}
    </div>
  );
  const left = markers.filter((m) => m.kind === "take").reduce((n, m) => n + (/^\d+ things$/.test(m.text) ? parseInt(m.text) : 1), 0);
  const stretch = hints ? stretchAt(moment) : undefined;

  return (
    <main ref={ref} data-clip className="absolute inset-0 overflow-hidden">
      {!painting && <Night />}
      {painting && (
        <PaintingCanvas key={`blur ${here!.rev}`} painting={painting} className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-xl" />
      )}
      {scrolling(
        "painting",
        <>
          {painting && (
            <PaintingCanvas
              painting={painting}
              className="absolute max-w-none brightness-125 contrast-105 saturate-[1.15]"
              style={{
                left: (-size.width * view.scale) / 2,
                top: (-size.height * view.scale) / 2,
                width: size.width * view.scale,
                height: size.height * view.scale,
              }}
            />
          )}
          {!painting && plan && (
            <svg className="absolute left-0 top-0 h-px w-px overflow-visible" aria-label="Floor plan">
              <path d={plan.path} transform={`scale(${view.scale})`} fill="#3f63e0" stroke="#9fd8ff" strokeWidth={1.2 / view.scale} fillOpacity="0.7" />
            </svg>
          )}
        </>,
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-transparent via-30% to-black/70" />
      {scrolling(
        "markers",
        <>
          <svg className="absolute left-0 top-0 h-px w-px overflow-visible" aria-hidden>
            <g transform={`translate(${-view.x} ${-view.y})`}>
              {placed.map((s, i) => (
                <g key={i}>
                  {s.label && <Leader spot={s} />}
                  <circle cx={s.x} cy={s.y} r="6.5" fill={COLOUR[s.kind]} stroke="#000" strokeWidth="2" />
                </g>
              ))}
            </g>
          </svg>
          {placed.map(
            (s, i) =>
              s.label && (
                <b
                  key={i}
                  className="absolute whitespace-nowrap text-center text-xl leading-[26px]"
                  style={{ left: s.label.x - view.x, top: s.label.y - view.y, width: labelWidth(s.text), height: LABEL_HEIGHT, color: COLOUR[s.kind] }}
                >
                  {s.text}
                </b>
              ),
          )}
          {pin && (
            <div
              className="absolute left-0 top-0 transition-transform duration-500 ease-linear"
              style={{ transform: `translate(${pin.x - view.x - 25}px, ${pin.y - view.y - 60}px)` }}
            >
              <div className="h-[50px] w-[50px] overflow-hidden rounded-full border-[3px] border-[#eef1f7] bg-[#23336e] shadow-[0_0_0_2px_#000a,0_5px_12px_#000c]">
                <Face url={leader.face} name={leader.name} className={leader.face ? "mx-auto w-[46px] max-w-none -translate-y-0.5" : "h-full w-full"} />
              </div>
              <svg viewBox="0 0 18 12" className="mx-auto -mt-0.5 h-3 w-[18px]" aria-hidden>
                <path d="M1 0H17L9 11Z" fill="#eef1f7" stroke="#000" strokeWidth="1.2" />
              </svg>
            </div>
          )}
        </>,
      )}
      <h1 className="absolute left-4 top-3 text-4xl font-bold leading-none" style={{ maxWidth: titleRoom }}>
        {title}
      </h1>
      <div ref={footRef} className="absolute left-3 flex justify-center" style={{ right: RAIL_WIDTH, bottom: FOOT_GAP }}>
        {hints ? (
          <button
            type="button"
            disabled={!stretch}
            onClick={() => setClosing(true)}
            className="window min-h-[44px] px-4 py-1.5 text-lg font-semibold leading-tight"
          >
            <Summary here={here} left={left} />
            {stretch && (
              <span className="block text-danger">
                {stretch.things.length} {stretch.things.length === 1 ? "thing closes" : "things close"} for good soon{" "}
                <span className="text-white underline decoration-white/50 underline-offset-4">See</span>
              </span>
            )}
          </button>
        ) : (
          <div className="window flex min-h-[44px] items-center gap-4 px-4 text-lg font-semibold leading-tight">
            {here ? `${gil.toLocaleString("en")} gil` : "Loading this place…"}
            <HintsOff />
          </div>
        )}
      </div>
      {closing && stretch && (
        <button
          type="button"
          onClick={() => setClosing(false)}
          className="absolute inset-0 z-20 flex items-center bg-black/60 p-3 text-left"
          style={{ paddingRight: RAIL_WIDTH }}
        >
          <span className="window block max-h-full w-full overflow-y-auto px-4 py-2.5">
            <span className="block text-lg font-bold text-danger">{stretch.before}</span>
            {stretch.things.map((t) => (
              <span key={t.what} className="mt-1.5 block leading-tight">
                <b className="block text-lg">{t.what}</b>
                <span className="block text-base text-muted">{t.where}</span>
              </span>
            ))}
            <span className="mt-2.5 block text-right text-base text-muted">Tap to close</span>
          </span>
        </button>
      )}
    </main>
  );
}

function Summary({ here, left }: { here?: LoadedScene; left: number }) {
  if (!here) return <>Loading this place…</>;
  if (!here.project) return <>No markers here: this place has several cameras</>;
  if (!left) return <>Nothing left to take here</>;
  return (
    <>
      <span className="text-accent">
        {left} {left === 1 ? "thing" : "things"}
      </span>{" "}
      left to take
    </>
  );
}

/** From the dot to the nearest edge of its label. */
function Leader({ spot }: { spot: Placed & { kind: Marker["kind"] } }) {
  const l = spot.label!;
  const x = Math.min(l.x + l.width - 6, Math.max(l.x + 6, spot.x));
  const y = Math.min(l.y + l.height - 2, Math.max(l.y + 2, spot.y));
  const line = { x1: spot.x, y1: spot.y, x2: x, y2: y };
  return (
    <>
      <line {...line} stroke="#000" strokeWidth="5" opacity="0.6" />
      <line {...line} stroke={COLOUR[spot.kind]} strokeWidth="2" />
    </>
  );
}

/** The floor seen through the scene's camera, for when the painting cannot be shown. */
function floorPlan(scene: LoadedScene | undefined) {
  if (!scene?.project || !scene.floor.length || typeof scene.painting !== "string") return undefined;
  let far = 60;
  const path = scene.floor
    .map((corners) => corners.map(scene.project!))
    .filter((c) => c.every((p) => p !== undefined))
    .map((c) => {
      for (const p of c) far = Math.max(far, Math.abs(p!.x), Math.abs(p!.y) * 1.3);
      return `M${c.map((p) => `${p!.x.toFixed(1)} ${p!.y.toFixed(1)}`).join("L")}Z`;
    })
    .join("");
  return { path, width: far * 2.2, height: (far * 2.2) / 1.3 };
}
