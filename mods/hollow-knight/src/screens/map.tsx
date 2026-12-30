import { live } from "@mods/hollow/live";
import { MOST_MARKS, nearest, type Mark, type Marks } from "@mods/hollow/marks";
import { useEffect, useMemo, useState } from "react";
import { useBlank } from "../art/pictures.tsx";
import { useTopic } from "../companion.ts";
import { AREAS } from "../data/areas.ts";
import { Hud } from "../parts/hud.tsx";
import { spots } from "../logic/finds.ts";
import type { Line } from "../logic/line.ts";
import { LineUnderMap } from "../parts/line.tsx";
import { Fleur } from "../parts/ornaments.tsx";
import type { Here, MapState } from "../protocol.ts";
import { change, places, useSettings } from "../settings.ts";
import { MapView } from "./map-view.tsx";

/** Half of what a finger covers, CSS px. */
const FINGER = 22;
/** The middle of a mark's quill is this far to the left of its tip, and above it, CSS px. */
const QUILL_MIDDLE = 14;

interface Props {
  line: Line | undefined;
  /** The line was tapped. What is on the map itself is shown here. */
  onLine: (line: Line) => void;
  marks: Marks;
  /** What the player just did here, for the line, and how to undo it. */
  onAct: (text: string, undo?: () => void) => void;
}

export function MapScreen({ line, onLine, marks, onAct }: Props) {
  const status = useTopic("status");
  const knight = live(status, "knight", useTopic("knight"));
  const here = live(status, "here", useTopic("here"));
  const said = live(status, "map", useTopic("map"));
  const blank = useBlank();
  // An empty drawing would still count as part of the map, for its size and for where a name goes.
  const map = useMemo(() => said && { ...said, rooms: said.rooms.filter((r) => !blank(r.pic)) }, [said, blank]);
  const finds = live(status, "finds", useTopic("finds"));
  const settings = useSettings();
  const shown = { health: places.useOnPage("health"), geo: places.useOnPage("geo") };
  const [whole, setWhole] = useState(false);
  const [look, setLook] = useState<Mark>();
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    if (!moved || !marks.set || settings.toldOfMarks) return;
    change({ toldOfMarks: true });
    onAct("Hold a finger on the map to leave a mark");
  }, [moved]);
  const put = (at: Mark) => {
    if (marks.list.length >= MOST_MARKS) return onAct(`${MOST_MARKS} marks is the most`);
    marks.set!([...marks.list, at]);
    onAct("Marked.", () => marks.set!(marks.list));
  };
  const take = (at: Mark, unit: number) => {
    const mark = nearest(marks.list, at.x, at.y, FINGER * unit, { x: -QUILL_MIDDLE * unit, y: QUILL_MIDDLE * unit });
    if (!mark) return;
    marks.set!(marks.list.filter((m) => m !== mark));
    onAct("Mark removed.", () => marks.set!(marks.list));
  };

  const seen = here?.x !== undefined && here.y !== undefined && (here.compass || !settings.compassOnly);
  const me = useMemo(() => (seen ? { x: here!.x!, y: here!.y! } : undefined), [seen, here?.x, here?.y]);
  const at = knight?.shade;
  const shade = useMemo(() => (at?.x !== undefined && at.y !== undefined ? { x: at.x, y: at.y } : undefined), [at?.x, at?.y]);
  // Beaten, or left somewhere else.
  useEffect(() => setLook(undefined), [shade]);
  const missing = useMemo(() => (settings.hints && finds && said ? spots(finds, said) : []), [settings.hints, finds, said]);
  const why = noMap(here, map, status?.parts.map === "off", settings.hints);
  const title = here?.area ?? AREAS[here?.zone ?? ""];

  return (
    <div className={`flex h-full flex-col ${knight && (shown.health || shown.geo) ? "" : "pt-2"}`}>
      {knight && <Hud knight={knight} {...shown} />}
      <div className="relative min-h-0 flex-1">
        {map?.hasMap && !why?.instead && (
          <MapView
            map={map}
            zone={here?.zone}
            me={me}
            shade={shade}
            spots={missing}
            marks={marks.list}
            onHold={marks.set && put}
            onTap={marks.set && take}
            onMoved={() => setMoved(true)}
            onWhole={setWhole}
            look={look}
            onBack={() => setLook(undefined)}
          />
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center">
          {title && !whole && <h1 className="px-3 pt-1 text-center font-display text-[27px] font-semibold leading-tight">{title}</h1>}
          {!whole && <Fleur className="w-40" />}
        </div>
        {why && (
          <p
            className={`pointer-events-none absolute inset-x-0 mx-auto max-w-[27ch] text-center text-xl text-ink ${why.instead ? "top-[42%]" : "top-16 text-muted"}`}
          >
            {why.text}
          </p>
        )}
        <LineUnderMap
          line={line}
          onClick={(tapped) => {
            if (tapped.to === "shade") setLook(shade && { ...shade });
            onLine(tapped);
          }}
        />
      </div>
    </div>
  );
}

/** Why there is no map, or not all of it. instead: nothing useful to draw. */
function noMap(here: Here | undefined, map: MapState | undefined, off: boolean, hints: boolean): { text: string; instead: boolean } | undefined {
  if (off) return { text: "The map could not be read in this version of the game. See Setup.", instead: true };
  if (!map) return { text: "Reading the map…", instead: true };
  if (here && !here.mappable) return { text: "This place is on no map.", instead: true };
  if (!map.hasMap) return { text: `You have no map yet.${hints ? " Follow the humming and the loose paper." : ""}`, instead: true };
  if (here?.zone && !map.zones.includes(here.zone)) return { text: "No map of this area yet.", instead: false };
  return undefined;
}
