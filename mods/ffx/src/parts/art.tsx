import { useEffect, useSyncExternalStore, type CSSProperties } from "react";
import { createArt } from "../art/store.ts";
import { useGameFile, useTopic } from "../companion.ts";

const art = createArt();

export const useArt = () => useSyncExternalStore(art.subscribe, art.get);

/** Hands the finished cache files to the loader. Render once. */
export function ArtLoader() {
  const files = useTopic("art")?.ready;
  const core = useGameFile("FFXDS/cache/core.bin");
  useEffect(() => {
    if (files) art.offer(files, (name) => core.replace("core.bin", `${name}.bin`));
  }, [files, core]);
  return null;
}

/** The address of one of the game's pictures, once there is one. */
export function usePicture(name: string | undefined): string | undefined {
  const picture = useSyncExternalStore(art.subscribe, () => (name ? art.get().pictures.get(name) : undefined));
  useEffect(() => {
    if (name) art.want(name);
  }, [name]);
  return picture;
}

/** A picture, or nothing at all while it is missing. */
export function Pic({ name, className, style }: { name: string | undefined; className?: string; style?: CSSProperties }) {
  const src = usePicture(name);
  return src ? <img src={src} alt="" draggable={false} className={className} style={style} /> : null;
}

/** One of the game's paintings over the whole of the parent, under a shade that keeps the words readable. */
export function Painting({ place, shade, className = "" }: { place: string | undefined; shade: string; className?: string }) {
  const water = usePicture("place:water");
  const src = usePicture(place && `place:${place}`) ?? water;
  return (
    <div data-clip className="absolute inset-0 overflow-hidden bg-[radial-gradient(120%_90%_at_60%_10%,#27407f,#101c49_55%,#0a1129)]">
      {src && <img src={src} alt="" draggable={false} className={`h-full w-full scale-105 object-cover ${className}`} />}
      <div className="absolute inset-0" style={{ background: shade }} />
    </div>
  );
}
