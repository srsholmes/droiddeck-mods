import type { TopicData } from "@mods/kit";
import { useSize } from "@mods/ui";
import { useLayoutEffect, useMemo, useRef, type PointerEvent } from "react";
import { usePicture } from "../art/files.ts";
import { boxOf, paintMap } from "../art/paint-map.ts";
import { CREW } from "../data/crew.ts";
import { css, type Colour } from "../logic/colours.ts";
import { marksOn, PICTURE, ROOM, roomTouched, sameRoom, TOWER, type Room, type ShipMap } from "../logic/ship-map.ts";
import { CrewRow, Fact, GOLD, PALE, REAL, RED } from "../parts/figures.tsx";
import { density } from "../parts/pixels.ts";
import { Sprite } from "../parts/sprite.tsx";
import { Time } from "../parts/time.tsx";
import { Stars, Window } from "../parts/window.tsx";
import type { protocol } from "../protocol.ts";

type Topic<K extends keyof (typeof protocol)["topics"]> = TopicData<typeof protocol, K> | undefined;
interface Props {
  map: ShipMap | undefined;
  /** The room Viridian is in; none where the map does not reach. */
  here: Room | undefined;
  /** Beyond the map, in the final level. */
  final: boolean;
  me: Topic<"me">;
  run: Topic<"run">;
  seconds: number | undefined;
  colours: readonly (Colour | undefined)[];
  hints: boolean;
  picked: Room | undefined;
  onPick: (room: Room | undefined) => void;
}

/** The ship's map, always open, with the numbers of this game beside it. */
export function MapScreen({ run, seconds, ...rest }: Props) {
  return (
    <main className="flex min-h-0 flex-1 gap-[6px] p-[4px] portrait:flex-col portrait:items-center">
      <MapWindow {...rest} run={run} />
      <Window className="portrait:w-full portrait:shrink-0 landscape:flex-1" stars>
        <div className="flex h-full flex-col justify-around gap-1 px-[2px] py-2 portrait:py-3 portrait:flex-row portrait:items-center">
          {run && <CrewRow aboard={run.crew} size={4} className="grid grid-cols-3 gap-y-[10px] portrait:gap-x-4" />}
          <div className="grid gap-[10px]">
            {run && (
              <Fact sign="trinket" colour={GOLD} name="Trinkets" small>
                {run.trinkets.length}/20
              </Fact>
            )}
            {run && (
              <Fact sign="sadHead" colour={RED} name="Deaths" small>
                {run.deaths}
              </Fact>
            )}
            {seconds !== undefined && (
              <p className={`number whitespace-nowrap text-center ${seconds < 360_000 ? "t4" : "t3"}`} aria-label="Time" style={{ color: css(PALE) }}>
                <Time seconds={seconds} />
              </p>
            )}
          </div>
        </div>
      </Window>
    </main>
  );
}

function MapWindow({ map, here, final, me, run, colours, hints, picked, onPick }: Omit<Props, "seconds">) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [minimap, covered, sprites] = [usePicture("minimap"), usePicture("covered"), usePicture("sprites")];
  const size = useSize(frame);
  const dpr = density();
  // whole real pixels per point of the game's picture
  const s = size ? Math.max(1, Math.min(Math.floor((size.width * dpr - 6) / PICTURE.w), Math.floor((size.height * dpr - 6) / PICTURE.h))) : 0;
  const point = s / dpr;
  // every flip and death brings a new list of the same trinkets, and painting is dear: only what is in it counts
  const found = run?.trinkets.join() ?? "";
  const marks = useMemo(() => (map ? marksOn(map, found ? found.split(",").map(Number) : [], hints) : []), [map, found, hints]);
  const seen = map?.seen;
  useLayoutEffect(() => {
    if (canvas.current && s && seen) paintMap(canvas.current, s, { seen, marks, colours, minimap, covered, sprites });
  }, [s, seen, marks, colours, minimap, covered, sprites]);

  const touch = (e: PointerEvent<HTMLElement>) => {
    if (!map || final) return;
    const box = e.currentTarget.getBoundingClientRect();
    const room = roomTouched(map, (e.clientX - box.left) / (ROOM.w * point), (e.clientY - box.top) / (ROOM.h * point));
    onPick(sameRoom(room, picked) ? undefined : room);
  };
  return (
    <div
      ref={frame}
      className="flex shrink-0 items-center justify-center landscape:h-full landscape:w-[422px] portrait:min-h-0 portrait:w-full portrait:flex-1"
    >
      {s > 0 && (
        <Window>
          <div
            className="relative"
            data-clip
            style={{ width: PICTURE.w * point, height: PICTURE.h * point, overflow: "hidden" }}
            onPointerUp={touch}
            role="img"
            aria-label="Map"
          >
            {final || !map ? (
              <>
                <Stars />
                <p className="t6 absolute inset-0 grid place-items-center text-center text-accent">{final ? "Out of range" : "No map here"}</p>
              </>
            ) : (
              <>
                <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
                {picked && <i className="picked" style={boxOf(picked, point)} />}
                {here && (
                  <>
                    <i className="here" style={boxOf(here, point)} />
                    <Viridian room={here} me={me} point={point} />
                  </>
                )}
              </>
            )}
          </div>
        </Window>
      )}
    </div>
  );
}

/** Viridian's head where Viridian is: upside down with the gravity, sad and red after a death, as in the game. */
function Viridian({ room, me, point }: { room: Room; me: Topic<"me">; point: number }) {
  const { x, y } = me ?? {};
  if (x === undefined || y === undefined) return null;
  const tall = room[0] === TOWER ? PICTURE.h : ROOM.h;
  const top = room[0] === TOWER ? 0 : room[1] * ROOM.h;
  return (
    <span
      key={room.join()}
      className="absolute transition-transform duration-500 ease-linear"
      data-over
      data-icon
      style={{ left: 0, top: 0, transform: `translate(${(room[0] + x) * ROOM.w * point}px, ${(top + y * tall) * point}px)` }}
    >
      <span className="absolute -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_0_3px_#000]">
        <Sprite name={me?.dead ? "sadHead" : "head"} colour={me?.dead ? RED : CREW[0]!.colour} size={3 * REAL} flipped={me?.flipped} />
      </span>
    </span>
  );
}
