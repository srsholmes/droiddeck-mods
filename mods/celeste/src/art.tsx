import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { useTopic } from "./companion.ts";
import { Gallery } from "./game/gallery.ts";

const REMEMBER = "celeste.files";
/** The pictures every screen uses, taken out of the game's Gui sheet in one go. */
const EVERYDAY = [
  "areas/*",
  "areaselect/title",
  "areaselect/card",
  "areaselect/cardtop",

  "collectables/strawberry",
  "collectables/goldberry",
  "collectables/cassette",
  "collectables/skullblue",
  "collectables/skullred",
  "collectables/skullgold",
  "collectables/heartgem/0/spin00",
  "collectables/heartgem/1/spin00",
  "collectables/heartgem/2/spin00",
  "menu/play",
  "menu/journal",
];

const Context = createContext<Gallery | null>(null);

export function GalleryProvider({ children }: { children: ReactNode }) {
  const hello = useTopic("hello");
  const [gallery] = useState(() => new Gallery());
  // Until the game speaks, trust what it said last time, so the waiting screen has its painting.
  const open = hello ? hello.files === true : remembered();
  gallery.open = open;
  // Asked again when the game speaks: only what is still missing is read.
  useEffect(() => {
    if (open) gallery.want("Gui", EVERYDAY);
  }, [gallery, open, hello]);
  useEffect(() => {
    if (!hello) return;
    try {
      localStorage.setItem(REMEMBER, hello.files ? "yes" : "no");
    } catch {
      // Not kept: the waiting screen is plain next time.
    }
  }, [hello]);
  return <Context value={gallery}>{children}</Context>;
}

function remembered(): boolean {
  try {
    return localStorage.getItem(REMEMBER) === "yes";
  } catch {
    return false;
  }
}

/** The gallery itself; the component draws again whenever new pictures arrive. */
export function useGallery(): Gallery {
  const gallery = useContext(Context)!;
  useSyncExternalStore(gallery.subscribe, () => gallery.version);
  return gallery;
}

/** A white picture in a colour of ours, as the game tints its ribbons. */
export function useTinted(name: string, colour: string): string | undefined {
  const gallery = useGallery();
  const p = gallery.get(name);
  return useMemo(() => {
    if (!p) return undefined;
    const canvas = document.createElement("canvas");
    canvas.width = p.canvas.width;
    canvas.height = p.canvas.height;
    const to = canvas.getContext("2d")!;
    to.drawImage(p.canvas, 0, 0);
    to.globalCompositeOperation = "multiply";
    to.fillStyle = colour;
    to.fillRect(0, 0, canvas.width, canvas.height);
    to.globalCompositeOperation = "destination-in";
    to.drawImage(p.canvas, 0, 0);
    return canvas.toDataURL();
  }, [p, colour]);
}

/** One of the game's pictures in a square of `size` CSS px, or `children` when it cannot be read. Always decoration: say it in words too. */
export function Pic({ name, size, className = "", children }: { name: string; size: number; className?: string; children?: ReactNode }) {
  const url = useGallery().url(name);
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center ${className}`} style={{ width: size, height: size }}>
      {url ? <img src={url} alt="" className="max-h-full max-w-full" draggable={false} /> : children}
    </span>
  );
}
