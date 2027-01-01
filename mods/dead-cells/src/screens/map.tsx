import type { TopicData } from "@mods/kit";
import { useSize } from "@mods/ui";
import { useRef, useState } from "react";
import { useArt } from "../parts/art.tsx";
import { linkSide, mapView, type View } from "../logic/map-view.ts";
import { levelName, roomMark } from "../logic/rooms.ts";
import { Purse } from "../parts/pieces.tsx";
import type { protocol } from "../protocol.ts";
import type { Run } from "./run.tsx";

type LevelMap = TopicData<typeof protocol, "map">;
type Room = LevelMap["rooms"][number];
type Here = TopicData<typeof protocol, "here">;

/** With `hints`: also where the exits lead, and the openings to rooms the player has not been in. */
export function MapScreen({ run, map, here, hints }: { run: Run; map: LevelMap | undefined; here: Here | undefined; hints: boolean }) {
  const exits = hints ? [...new Set(map?.rooms.map((r) => r.to).filter((to) => to !== undefined))].join(", ") : "";
  return (
    <main className="flex h-full min-w-0 flex-1 flex-col py-2 pl-3">
      <h1 className="outlined flex-none font-display text-3xl leading-9 portrait:text-2xl">{levelName(run.biome, hints) ?? "This level"}</h1>
      {map?.rooms.length ? (
        <Rooms map={map} here={here} hints={hints} />
      ) : (
        <p className="flex flex-1 items-center text-xl">Rooms appear here as you explore.</p>
      )}
      <footer className="flex flex-none items-center justify-between gap-3 pr-2">
        <p className={`outlined min-w-0 break-words ${exits.length > 24 ? "text-base leading-[18px]" : "text-lg"}`}>{exits && `Exits: ${exits}`}</p>
        <Purse cells={run.cells} gold={run.gold} />
      </footer>
    </main>
  );
}

function Rooms({ map, here, hints }: { map: LevelMap; here: Here | undefined; hints: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const box = useSize(ref);
  const [mode, setMode] = useState<"near" | "all">("near");
  const near = box && mapView(map.rooms, here, box, "near");
  const view = box && mode === "all" ? mapView(map.rooms, here, box, "all") : near;
  return (
    <div ref={ref} data-clip className="relative min-h-0 w-full flex-1 overflow-hidden">
      {view && box && (
        <svg width={box.width} height={box.height} className="absolute inset-0">
          {map.rooms.map((room) => (
            <Openings key={room.id} room={room} view={view} unexplored={hints} />
          ))}
          {map.rooms.map((room) => (
            <RoomBox key={room.id} room={room} view={view} here={room.id === here?.room ? here : undefined} hints={hints} />
          ))}
          {here && <Hero here={here} view={view} />}
        </svg>
      )}
      {near && !near.whole && (
        <button
          type="button"
          onClick={() => setMode(mode === "near" ? "all" : "near")}
          className="outlined absolute bottom-0 right-2 min-h-touch px-3 text-lg text-accent"
        >
          {mode === "near" ? "Whole level" : "Near me"}
        </button>
      )}
    </div>
  );
}

/** Space between neighbouring rooms, in pixels, so walls read as walls. */
const GAP = 3;
const STUB = 13;

function rect(room: Room, view: View) {
  return {
    x: view.left + room.x * view.scale + GAP,
    y: view.top + room.y * view.scale + GAP,
    width: Math.max(4, room.w * view.scale - 2 * GAP),
    height: Math.max(4, room.h * view.scale - 2 * GAP),
  };
}

/** Under the rooms: a bridge to an explored neighbour, a dashed stub towards an unexplored one. */
function Openings({ room, view, unexplored }: { room: Room; view: View; unexplored: boolean }) {
  const box = rect(room, view);
  const clamp = (value: number, from: number, size: number) => Math.min(from + size - 5, Math.max(from + 5, value));
  return room.links.map(([lx, ly, known], i) => {
    if (!known && !unexplored) return null;
    const side = linkSide(room, lx, ly);
    const x = side === "left" ? box.x : side === "right" ? box.x + box.width : clamp(view.left + (room.x + lx + 0.5) * view.scale, box.x, box.width);
    const y = side === "up" ? box.y : side === "down" ? box.y + box.height : clamp(view.top + (room.y + ly + 0.5) * view.scale, box.y, box.height);
    const reach = known ? 2 * GAP + 2 : STUB;
    const dx = side === "left" ? -reach : side === "right" ? reach : 0;
    const dy = side === "up" ? -reach : side === "down" ? reach : 0;
    return (
      <line key={i} x1={x} y1={y} x2={x + dx} y2={y + dy} strokeWidth={8} stroke={known ? "#5fd0f0" : "#ffd46b"} strokeDasharray={known ? undefined : "3 3"} />
    );
  });
}

function RoomBox({ room, view, here, hints }: { room: Room; view: View; here: Here | undefined; hints: boolean }) {
  const art = useArt();
  const box = rect(room, view);
  const mark = roomMark(room.type, hints || !here);
  const picture = mark?.sprite && art.sprite(mark.sprite);
  const size = Math.min(34, box.width - 6, box.height - 6);
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  // The player's marker covers the middle of a small room: no label under it.
  const covered = here && Math.abs(view.left + (here.x + 0.5) * view.scale - cx) < (mark?.label.length ?? 0) * 5 + 11;
  const label = mark && !picture && !covered && box.width > mark.label.length * 10 && box.height > 19 ? mark.label : undefined;
  return (
    <g>
      <rect {...box} fill={here ? "#6a2418" : "#17395e"} stroke={here ? "#ffb067" : "#5fd0f0"} strokeWidth={2.5} />
      {picture && size > 9 && <image href={picture} x={cx - size / 2} y={cy - size / 2} width={size} height={size} className="pixel" />}
      {label && (
        <text x={cx} y={cy + 5.5} textAnchor="middle" fontSize={16} fill="#f3ecdd" stroke="#05101c" strokeWidth={3} paintOrder="stroke">
          {label}
        </text>
      )}
    </g>
  );
}

function Hero({ here, view }: { here: Here; view: View }) {
  const url = useArt().sprite("worldMapBeheaded0");
  const x = view.left + (here.x + 0.5) * view.scale;
  const y = view.top + (here.y + 1) * view.scale;
  if (url) return <image href={url} x={x - 11} y={y - 30} width={22} height={32} className="pixel" />;
  return <circle cx={x} cy={y - 6} r={6} fill="#ffd46b" stroke="#1c0805" strokeWidth={2} />;
}
