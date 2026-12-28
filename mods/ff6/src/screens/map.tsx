import { useState, type ReactNode } from "react";
import type { LoadedRoom } from "../art/hooks.ts";
import { bit, type Flags } from "../logic/flags.ts";
import { anyChests, mapLine } from "../logic/map-line.ts";
import { closing } from "../logic/missables.ts";
import { frameAt, inside } from "../logic/room.ts";
import type { Room } from "../logic/tables.ts";
import type { Member } from "../logic/battle.ts";
import { Alarm, Footer, Gold, Quiet } from "../parts/footer.tsx";
import { HintsOff } from "../parts/hints.tsx";
import { PartyLine } from "../parts/party.tsx";
import { RoomView } from "../parts/room-view.tsx";
import { Stage } from "../parts/stage.tsx";
import { Window } from "../parts/window.tsx";

export interface MapProps {
  info?: Room;
  /** "failed": the game's files could not be read; undefined: still loading. */
  room?: LoadedRoom | "failed";
  player?: { x: number; y: number };
  party: Member[];
  flags?: Flags;
  hints: boolean;
  /** Opens Setup. */
  setup: ReactNode;
  menu: ReactNode;
}

export function MapScreen({ info, room, player, party, flags, hints, setup, menu }: MapProps) {
  const [whole, setWhole] = useState<string>();
  const ready = room && room !== "failed" ? room : undefined;
  const at = ready && player && player.x < ready.map.width && player.y < ready.map.height ? player : undefined;
  const frame = ready && frameAt(ready.map, at?.x, at?.y);
  const isOpen = (flag: number) => (flags ? bit(flags.treasure, flag) : undefined);
  const left = (list: number[]) => (flags && ready ? list.filter((f) => isOpen(f) === false).length : undefined);
  const here = ready && frame && left(ready.map.chests.filter((c) => inside(frame, c)).map((c) => c.flag));
  const place = ready?.placeChests && left(ready.placeChests);
  const line =
    room === "failed"
      ? { quiet: "The map could not be read from the game's folder. Fights still show up here." }
      : ready
        ? mapLine({ closing: flags && info && closing(info.area, flags), here, place, any: anyChests(ready.map.chests.length, ready.placeChests?.length) })
        : { quiet: "Unfolding the map…" };
  const title = info?.title ?? info?.areaName ?? "Unknown place";
  // The world map is too big to be useful in one piece.
  const canZoom = hints && at !== undefined && frame !== undefined && Math.max(frame.w, frame.h) <= 128;
  const zoomed = canZoom && whole === ready?.id;

  return (
    <Stage
      back={
        ready &&
        frame &&
        (at || hints) && (
          <>
            <RoomView room={ready} frame={frame} player={at} leader={party[0]} whole={zoomed} isOpen={isOpen} hints={hints} />
            {canZoom && (
              <button
                type="button"
                aria-label={zoomed ? "Follow the party" : "Show the whole room"}
                className="absolute inset-0 h-full w-full"
                onClick={() => setWhole(zoomed ? undefined : ready.id)}
              />
            )}
          </>
        )
      }
    >
      <header className="flex items-start justify-between gap-3">
        <Window className="min-w-0">
          <h1 className="font-display text-[22px] leading-tight">{title}</h1>
        </Window>
        <div className="flex items-start gap-3">
          {hints && here !== undefined && (here > 0 || (place ?? 0) > 0) && (
            <p className="shade shrink-0 pt-1 text-right text-[21px] leading-tight">
              {here > 0 ? `${here} left here` : "None left here"}
              {place !== undefined && place > here && <span className="block text-[17px] text-muted">{place} in this place</span>}
            </p>
          )}
          {setup}
        </div>
      </header>
      <Footer menu={menu}>
        {hints ? (
          <>
            {line.alarm && <Alarm>{line.alarm}</Alarm>}
            {line.gold && <Gold>{line.gold}</Gold>}
            {line.quiet && !(line.alarm && (line.gold?.length ?? 0) > 60) && <Quiet>{line.quiet}</Quiet>}
          </>
        ) : (
          <>
            {ready ? !at ? <Quiet>The game does not say where you stand.</Quiet> : <PartyLine party={party} /> : <Quiet>{line.quiet}</Quiet>}
            <HintsOff />
          </>
        )}
      </Footer>
    </Stage>
  );
}
