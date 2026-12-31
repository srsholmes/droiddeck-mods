import { usePiece } from "@mods/art/react";
import { useEffect, useSyncExternalStore, type CSSProperties } from "react";
import { createArt, SAMPLE } from "../art/store.ts";
import { useGameFile } from "../companion.ts";
import { fromId } from "../logic/words.ts";
import { PIECES, type Piece } from "./pieces.ts";

const art = createArt();

/** Tells the loader where the player's files are, when the page may read them. Render once. */
export function ArtLoader({ playing }: { playing: boolean }) {
  const sample = useGameFile(SAMPLE);
  useEffect(() => {
    if (!window.droiddeck.info.gameFiles) return;
    art.from(sample);
    art.shelf.want("letters");
  }, [sample]);
  // what could not be read once may be readable after the next loading screen
  useEffect(() => {
    if (playing) art.shelf.again();
  }, [playing]);
  return null;
}
/** The rooms of a level: undefined while they are read, null when that failed. */
export function useRooms(level: string) {
  usePiece(art.shelf, `map:${level}`);
  const rooms = useSyncExternalStore(art.shelf.subscribe, () => art.rooms(level));
  const failed = useSyncExternalStore(art.shelf.subscribe, () => art.shelf.failed(`map:${level}`));
  return rooms ?? (failed || !window.droiddeck.info.gameFiles ? null : undefined);
}
/** What could not be read, for the Setup screen. */
export const useArtFailures = () => useSyncExternalStore(art.shelf.subscribe, art.shelf.failures);
export const useLetters = () => useSyncExternalStore(art.shelf.subscribe, art.letters);
export const whyArt = (name: string) => art.shelf.why(name) ?? "can't be read";

/** A piece of the game's own screens as the variable `--art` of a style; main.css draws brass and glass where it is missing. */
export function useArt(piece: Piece): CSSProperties | undefined {
  const url = usePiece(art.shelf, `${piece === "frame" ? "frame" : "pic"}:${PIECES[piece]}`);
  return url ? ({ "--art": `url(${url})` } as CSSProperties) : undefined;
}

/** The round picture of a thing, by its name in the game's files. Until it is there, or when it isn't, its first letter on brass. */
export function Icon({ id, size, lit = false, dim = false }: { id: string; size: number; lit?: boolean; dim?: boolean }) {
  const src = usePiece(art.shelf, `pic:${id}`);
  const ring = useArt("ring");
  return (
    <span data-icon className={`relative inline-block shrink-0 rounded-full ${dim ? "opacity-50" : ""}`} style={{ width: size, height: size }}>
      {src ? (
        <img src={src} alt="" draggable={false} className="h-full w-full rounded-full" />
      ) : (
        <span className="seal" style={{ fontSize: size * 0.5 }}>
          {fromId(id)[0]}
        </span>
      )}
      {lit && <span className="halo" style={ring} />}
    </span>
  );
}
