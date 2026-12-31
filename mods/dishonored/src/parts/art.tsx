import { usePiece } from "@mods/art/react";
import { useEffect, useSyncExternalStore } from "react";
import { createArt, SAMPLE, type Kind } from "../art/store.ts";
import { useGameFile } from "../companion.ts";

const art = createArt();

/** Tells the loader where the player's files are, when the page may read them. Render once. */
export function ArtLoader({ playing }: { playing: boolean }) {
  const sample = useGameFile(SAMPLE);
  useEffect(() => {
    if (!window.droiddeck.info.gameFiles) return;
    art.from(sample);
    art.shelf.want("words");
    art.shelf.want("maps");
  }, [sample]);
  // what could not be read once may be readable after the next loading screen
  useEffect(() => {
    if (playing) art.shelf.again();
  }, [playing]);
  return null;
}
/** The game's texts about powers, ammunition and maps, as far as they are read. */
export const useWords = () => useSyncExternalStore(art.shelf.subscribe, art.words);
/** What could not be read, for the Setup screen. */
export const useArtFailures = () => useSyncExternalStore(art.shelf.subscribe, art.shelf.failures);

export const whyArt = (name: string) => art.shelf.why(name) ?? "can't be read";

export const usePicture = (kind: Kind, name: string | undefined) => usePiece(art.shelf, name && `${kind}:${name.toLowerCase().replace(/_large$/, "")}`);

/** One of the game's pictures; until it is there, or when it isn't, the first letter in a ring of ink. */
export function Picture({
  kind,
  name,
  label,
  size,
  className = "",
}: {
  kind: Kind;
  name: string | undefined;
  label: string;
  size: number;
  className?: string;
}) {
  const src = usePicture(kind, name);
  return (
    <span data-icon className={`inline-flex shrink-0 items-center justify-center ${className}`} style={{ width: size, height: size }}>
      {src ? (
        <img src={src} alt="" draggable={false} className="h-full w-full" />
      ) : (
        <span className="seal" style={{ fontSize: size * 0.52 }}>
          {label.trim()[0]}
        </span>
      )}
    </span>
  );
}
