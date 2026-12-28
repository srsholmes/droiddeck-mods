import { useSize } from "@mods/ui";
import { useEffect, useMemo, useRef } from "react";
import type { LoadedRoom } from "../art/hooks.ts";
import { paintRegion, paintScene } from "../art/paint.ts";
import { camera } from "../logic/camera.ts";
import { doors, inside, region, type Frame } from "../logic/room.ts";
import { Face } from "./sprite.tsx";

const TOP = 58;
const BOTTOM = 118;

/** The room, lit, with the leader's portrait where the party stands. */
export function RoomView({
  room,
  frame,
  player,
  leader,
  whole,
  isOpen,
}: {
  room: LoadedRoom;
  frame: Frame;
  player?: { x: number; y: number };
  leader?: { id: number; name?: string };
  whole: boolean;
  isOpen: (flag: number) => boolean | undefined;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = useSize(canvas);

  const ratio = window.devicePixelRatio || 1;
  const cam =
    size &&
    camera(
      { width: Math.round(size.width * ratio), height: Math.round(size.height * ratio), top: TOP * ratio, bottom: BOTTOM * ratio },
      frame,
      player,
      whole,
      Math.round(1.75 * ratio),
    );
  const part = region(room.map, player?.x ?? frame.x + frame.w / 2, player?.y ?? frame.y + frame.h / 2);
  const painted = useMemo(() => paintRegion(room.map, room.sheets, part, room.sea), [room.map, room.sheets, part.x, part.y, part.w, part.h]);

  useEffect(() => {
    const el = canvas.current!;
    if (!size || !cam) return;
    el.width = Math.round(size.width * ratio);
    el.height = Math.round(size.height * ratio);
    paintScene(el, {
      region: painted,
      part,
      frame,
      camera: cam,
      player,
      chests: room.map.chests.filter((c) => inside(frame, c)).map((c) => ({ x: c.x, y: c.y, open: isOpen(c.flag) })),
      exits: doors(room.map.exits).filter((e) => inside(frame, e)),
    });
  });

  return (
    <>
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      {cam && player && leader && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full pb-1"
          style={{ left: (cam.x + (player.x + 0.5) * 16 * cam.scale) / ratio, top: (cam.y + (player.y + 0.5) * 16 * cam.scale) / ratio }}
        >
          <Face id={leader.id} name={leader.name} className="h-11 w-11" />
          <div className="mx-auto h-0 w-0 border-x-[7px] border-t-[9px] border-x-transparent border-t-[#e4e8f4]" />
        </div>
      )}
    </>
  );
}
