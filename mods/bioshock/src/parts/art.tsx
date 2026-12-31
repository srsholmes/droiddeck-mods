import { usePiece } from "@mods/art/react";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { type Piece, PIECES } from "../art/pieces.ts";
import { sameMap } from "../logic/map.ts";
import { createArt, type Room, SAMPLE } from "../art/store.ts";
import { useGameFile } from "../companion.ts";

const art = createArt();

/** Tells the loader where the player's files are, when the page may read them, and hands the frames to main.css. Render once. */
export function ArtLoader({ playing }: { playing: boolean }) {
  const sample = useGameFile(SAMPLE);
  useEffect(() => {
    if (!window.droiddeck.info.gameFiles) return;
    art.from(sample);
    art.pictures.want("lettering");
    const wanted = Object.keys(PIECES) as Piece[];
    for (const name of wanted) art.pictures.want(`piece:${name}`);
    const dress = () => {
      const { style, classList } = document.documentElement;
      if (art.pictures.get("lettering")) classList.add("lettered");
      for (const name of wanted) {
        const url = art.pictures.get(`piece:${name}`);
        if (!url || style.getPropertyValue(`--art-${name}`)) continue;
        style.setProperty(`--art-${name}`, `url("${url}")`);
        style.setProperty(`--bare-${name}`, "none"); // what was drawn in its place goes
      }
    };
    dress();
    return art.pictures.subscribe(dress);
  }, [sample]);
  // what could not be read once may be readable after the next loading screen
  useEffect(() => {
    if (playing) art.again();
  }, [playing]);
  return null;
}
/** What could not be read, for the Setup screen. */
export function useArtState(): { failed?: string; read: boolean } {
  const failures = useSyncExternalStore(art.pictures.subscribe, art.pictures.failures);
  const read = useSyncExternalStore(art.pictures.subscribe, () => art.pictures.get("piece:tab") !== undefined);
  const missing = useSyncExternalStore(art.rooms.subscribe, art.rooms.failures);
  const failed = failures[0] !== undefined ? art.pictures.why(failures[0]) : missing[0] !== undefined ? art.rooms.why(missing[0]) : undefined;
  return failed === undefined ? { read } : { failed, read };
}

/** The drawings of these rooms, as far as they are read (the same object until one more is), and whether more may come. */
export function useRooms(names: readonly string[]): { rooms: ReadonlyMap<string, Room>; busy: boolean } {
  const last = useRef<ReadonlyMap<string, Room>>(new Map());
  const key = names.join("|");
  useEffect(() => {
    for (const name of key ? key.split("|") : []) art.rooms.want(name);
  }, [key]);
  const busy = useSyncExternalStore(art.rooms.subscribe, () => names.some((n) => art.rooms.busy(n)));
  const rooms = useSyncExternalStore(art.rooms.subscribe, () => {
    const now = new Map<string, Room>();
    for (const n of names) {
      const room = art.rooms.get(n);
      if (room) now.set(n, room);
    }
    if (!sameMap(now, last.current)) last.current = now;
    return last.current;
  });
  return { rooms, busy };
}

/** One of the game's round pictures; until it is there, or when it isn't, its first letter in a ring of brass. */
export function Icon({ name, label, size, className = "" }: { name: string; label: string; size: number; className?: string }) {
  const src = usePiece(art.pictures, name);
  return (
    <span data-icon className={`inline-flex shrink-0 items-center justify-center ${className}`} style={{ width: size, height: size }}>
      {src ? (
        <img src={src} alt="" draggable={false} className="h-full w-full rounded-full" />
      ) : (
        <span className="ring-letter" style={{ fontSize: size * 0.5 }}>
          {label.trim()[0]}
        </span>
      )}
    </span>
  );
}

/** The one who speaks, in the frame the game gives them. Nothing when the game has no picture. */
export function Portrait({ name, height }: { name: string | undefined; height: number }) {
  const src = usePiece(art.pictures, name && `face:${name}`);
  if (!src) return null;
  return (
    <span data-icon data-clip className="photo relative block shrink-0" style={{ width: height * 0.79, height }}>
      <img src={src} alt="" draggable={false} className="h-full w-full object-cover" />
    </span>
  );
}

export const usePicture = (name: string) => usePiece(art.pictures, name);
