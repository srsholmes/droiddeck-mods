import { createShelf } from "@mods/art";
import { usePiece } from "@mods/art/react";
import { useEffect, useState } from "react";
import { glyphsOf, lettersOf, makeFont } from "../logic/bitmap-font.ts";
import { takeFiles, type Packed } from "../logic/zip.ts";

const ARCHIVE = "data.zip";
const PICTURES = ["minimap", "covered", "sprites", "tiles"] as const;
export type PictureName = (typeof PICTURES)[number];
/** Its points, and the same as something to draw from. */
export interface Picture {
  data: ImageData;
  canvas: OffscreenCanvas;
}

async function picture(png: Uint8Array<ArrayBuffer>): Promise<Picture> {
  const image = await createImageBitmap(new Blob([png], { type: "image/png" }), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const canvas = new OffscreenCanvas(image.width, image.height);
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  pen.drawImage(image, 0, 0);
  return { canvas, data: pen.getImageData(0, 0, image.width, image.height) };
}
async function unpacked({ method, bytes }: Packed): Promise<Uint8Array<ArrayBuffer>> {
  const packed = new Uint8Array(bytes);
  if (method === 0) return packed;
  if (method !== 8) throw new Error(`packed in an unknown way (${method})`);
  return new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
}
/** All four pictures come by in one go through the archive, which is stopped after the last. */
async function readPictures(signal: AbortSignal): Promise<void> {
  const response = await fetch(window.droiddeck.gameFileUrl(ARCHIVE), { signal });
  if (!response.ok || !response.body) throw new Error(`${ARCHIVE} could not be opened (${response.status})`);
  const reader = response.body.getReader();
  let files: Map<string, Packed>;
  try {
    files = await takeFiles(async () => (await reader.read()).value, PICTURES.map(fileOf));
  } finally {
    void reader.cancel().catch(() => undefined);
  }
  for (const name of PICTURES) {
    const file = files.get(fileOf(name));
    if (!file) throw new Error(`${name}.png is not in ${ARCHIVE}, or it ended early`);
    shelf.put(name, await picture(await unpacked(file)));
  }
}
const fileOf = (name: PictureName) => `graphics/${name}.png`;
/** Holds the pictures. They are put here together, so it never makes one by itself. */
const shelf = createShelf<Picture>({ ready: () => false, make: async () => undefined });
export const usePicture = (name: PictureName): Picture | undefined => usePiece(shelf, name);

/** The name of the game's font on the page; main.css puts it first and has one of its own behind it. */
const FAMILY = "Game Letters";
async function readFont(): Promise<void> {
  const files = window.droiddeck;
  const [meta, png] = await Promise.all([files.readGameFile("fonts/font.fontmeta"), files.readGameFile("fonts/font.png")]);
  const letters = lettersOf(new TextDecoder().decode(meta));
  if (!letters) throw new Error("the game's font is of another kind");
  const { data } = await picture(new Uint8Array(png));
  const face = new FontFace(FAMILY, makeFont(glyphsOf(data.data, data.width, letters), FAMILY));
  document.fonts.add(await face.load());
}

export type ArtState = "waiting" | "reading" | "ready" | "failed";
const AGAIN_MS = 20_000;
const LIMIT_MS = 15_000;
const TRIES = 5;
/** Fails when it takes too long: a request that never ends must not keep the others from another try. */
async function inTime(work: (signal: AbortSignal) => Promise<void>): Promise<void> {
  const stop = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, fail) => {
    timer = setTimeout(() => (stop.abort(), fail(new Error("the game's files did not answer"))), LIMIT_MS);
  });
  try {
    await Promise.race([work(stop.signal), late]);
  } finally {
    clearTimeout(timer);
  }
}

/** Reads the game's pictures and letters once the game runs, and tries again a few times. Everything may be missing. */
export function useArt(linked: boolean): { state: ArtState; why?: string } {
  const [now, set] = useState<{ state: ArtState; why?: string }>({ state: "waiting" });
  const done = now.state === "ready";
  useEffect(() => {
    if (!linked || done || !window.droiddeck.info.gameFiles) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let gone = false;
    const missing = new Set([readPictures, readFont]);
    const attempt = async (left: number) => {
      set({ state: "reading" });
      let why: string | undefined;
      for (const work of missing)
        try {
          await inTime(work);
          missing.delete(work);
        } catch (e) {
          why ??= e instanceof Error ? e.message : String(e);
        }
      if (gone) return;
      set(why === undefined ? { state: "ready" } : { state: "failed", why });
      if (why !== undefined && left > 1) timer = setTimeout(() => void attempt(left - 1), AGAIN_MS);
    };
    void attempt(TRIES);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [linked, done]);
  return now;
}
