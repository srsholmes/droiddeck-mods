import { readStored, writeStored } from "@mods/kit";
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { useTopic } from "../companion.ts";
import { readPicture } from "./xnb.ts";

/**
 * The game's own pictures, opened straight from the player's install: Content/Images/<name>.xnb.
 * One at a time, when first shown, and kept. A picture that cannot be read is remembered as missing and the page draws without it.
 */
export interface Picture {
  url: string;
  w: number;
  h: number;
}
/** Whether the game's folder could be read last time. */
const REMEMBER = "terraria.files";

export class Album {
  private readonly shelf = new Map<string, Picture | null>();
  private readonly wanted: string[] = [];
  private readonly listeners = new Set<() => void>();
  private busy = false;
  open = false;
  loaded = 0;
  missing = 0;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  get = (name: string) => this.shelf.get(name) ?? undefined;

  want(name: string) {
    if (!this.open || this.shelf.has(name) || this.wanted.includes(name)) return;
    this.wanted.push(name);
    void this.work();
  }

  /** A read can fail while the game starts: what is missing gets another chance when the game speaks. */
  retry() {
    const again = [...this.shelf].filter(([, picture]) => picture === null).map(([name]) => name);
    for (const name of again) this.shelf.delete(name);
    this.missing = 0;
    for (const name of again) this.want(name);
  }

  /** The large paintings take longest, so they wait until everything small is there. */
  private next(): string | undefined {
    const small = this.wanted.findIndex((name) => !name.startsWith("SplashScreens"));
    return this.wanted.splice(Math.max(0, small), 1)[0];
  }

  private async work() {
    if (this.busy) return;
    this.busy = true;
    for (let name = this.next(); name; name = this.next()) {
      if (this.shelf.has(name)) continue;
      try {
        this.shelf.set(name, await toPicture(await window.droiddeck.readGameFile(`Content/Images/${name}.xnb`)));
        this.loaded++;
      } catch (e) {
        this.shelf.set(name, null);
        this.missing++;
        console.warn(`[pictures] ${name}: ${String(e)}`);
      }
      for (const fn of this.listeners) fn();
    }
    this.busy = false;
  }
}

async function toPicture(file: ArrayBuffer): Promise<Picture> {
  const p = readPicture(file);
  const canvas = document.createElement("canvas");
  canvas.width = p.width;
  canvas.height = p.height;
  canvas.getContext("2d")!.putImageData(new ImageData(p.rgba, p.width, p.height), 0, 0);
  // The wide paintings have nothing see-through; as JPEG they take a tenth of the memory.
  const big = p.width > 1000;
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, big ? "image/jpeg" : "image/png", 0.9));
  if (!blob) throw new Error("the browser could not keep it");
  return { url: URL.createObjectURL(blob), w: p.width, h: p.height };
}

const Context = createContext<Album | null>(null);
const useAlbum = () => useContext(Context)!;

export function PicturesProvider({ children }: { children: ReactNode }) {
  const hello = useTopic("hello");
  const [album] = useState(() => new Album());
  // Until the game speaks, trust what the last game said, so the waiting screen has its painting.
  const open = hello ? hello.files === true : remembered();
  album.open = open;
  useEffect(() => {
    if (!hello) return;
    album.retry();
    writeStored(REMEMBER, hello.files === true);
  }, [album, hello]);
  return (
    <Context value={album}>
      <Opened value={open}>{children}</Opened>
    </Context>
  );
}
const Opened = createContext(false);
export const useFilesOpen = () => useContext(Opened);

// 0.1.1 and before stored the words yes and no.
const remembered = () => readStored(REMEMBER, (v) => v === true || v === "yes") ?? false;

/** Undefined while it loads, and for good when it cannot be read. */
export function usePicture(name: string | undefined): Picture | undefined {
  const album = useAlbum();
  const open = useFilesOpen();
  useEffect(() => {
    if (name && open) album.want(name);
  }, [album, name, open]);
  return useSyncExternalStore(album.subscribe, () => (name ? album.get(name) : undefined));
}

export function usePictureCount() {
  const album = useAlbum();
  const count = useSyncExternalStore(album.subscribe, () => `${album.loaded}/${album.missing}`).split("/");
  return { loaded: Number(count[0]), missing: Number(count[1]) };
}

/** Largest scale that fits, in steps of half a screen pixel per pixel of the picture, so it stays crisp. */
export function crispScale(w: number, h: number, box: number, ratio: number): number {
  const most = Math.min(box / w, box / h) * ratio;
  return (most >= 1 ? Math.floor(most * 2) / 2 : most) / ratio;
}

/**
 * One of the game's small pictures in a square of `size` CSS px, crisp.
 * `frames`: the file holds that many, one above the other; `frame` picks one.
 */
export function Pic({
  name,
  size,
  frames = 1,
  frame = 0,
  className = "",
  style,
  children,
}: {
  name: string | undefined;
  size: number;
  frames?: number | undefined;
  frame?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  const picture = usePicture(name);
  const open = useFilesOpen();
  let inside = children;
  if (picture) {
    const h = Math.floor(picture.h / frames);
    const scale = crispScale(picture.w, h, size, window.devicePixelRatio || 1);
    inside = (
      <span
        className="shrink-0 [image-rendering:pixelated]"
        style={{
          width: picture.w * scale,
          height: h * scale,
          backgroundImage: `url("${picture.url}")`,
          backgroundSize: `${picture.w * scale}px ${picture.h * scale}px`,
          backgroundPosition: `0 ${-frame * h * scale}px`,
        }}
      />
    );
  }
  // No picture will ever come and nothing stands in for it: leave no hole.
  if (!inside && !open) return null;
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center ${className}`} style={{ width: size, height: size, ...style }}>
      {inside}
    </span>
  );
}
