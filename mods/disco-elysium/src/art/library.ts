import { createShelf, unpack, type Packed } from "@mods/art";
import { usePiece } from "@mods/art/react";
import { useSyncExternalStore } from "react";
import type { DroidDeckBridge } from "@mods/kit";
import { portraits } from "../data/portraits.ts";
import { readTextures, type Texture } from "./archive.ts";
import { uncrunch } from "./crunch.ts";
import { partReader } from "./part.ts";

/**
 * The game's paintings, out of the player's own install. None is in this package, and every screen reads well
 * without them: any failure means a plainer page.
 */
const DATA = "disco_Data/";
const SCREENS = "sharedassets1.assets";
const RESOURCES = "resources.assets";

interface Wanted {
  archive: string;
  texture: string;
  /** Width it is kept at; never bigger than it is. */
  width: number;
  /** Has see-through parts. */
  clear?: boolean;
}
/** "harbour", "cabinet", "figure", "crown", "skill:LOGIC", "thought:<the game's name for it>" */
function wanted(name: string): Wanted | undefined {
  const [kind, id] = name.split(":") as [string, string | undefined];
  if (kind === "harbour") return { archive: SCREENS, texture: "Archetype Background Tmp", width: 1776 };
  if (kind === "figure") return { archive: SCREENS, texture: "new_char", width: 856 };
  if (kind === "crown") return { archive: SCREENS, texture: "signature_crown", width: 96, clear: true };
  if (kind === "cabinet") return { archive: RESOURCES, texture: "THC2", width: 1040 };
  if (kind === "skill") return id && portraits[id] ? { archive: SCREENS, texture: portraits[id].texture, width: 368 } : undefined;
  if (kind === "thought" && id) return { archive: RESOURCES, texture: id, width: 640 };
  return undefined;
}

let bridge: DroidDeckBridge | undefined;
let started = false;
const readPart = partReader();
const indexes = new Map<string, Promise<Map<string, Texture>>>();
const read = (file: string) => (at: number, length: number) => readPart(bridge!.gameFileUrl(DATA + file), at, length);

function index(archive: string) {
  let found = indexes.get(archive);
  if (!found) {
    found = readTextures(read(archive));
    found.catch(() => indexes.delete(archive));
    indexes.set(archive, found);
  }
  return found;
}

/** Unity's numbers for the four ways these pictures are packed. */
export function packed({ format, width, height }: Pick<Texture, "format" | "width" | "height">, data: Uint8Array): Packed {
  if (format === 10 || format === 12) return { format: format === 10 ? "bc1" : "bc3", data, width, height };
  if (format === 28 || format === 29) return uncrunch(data);
  throw new Error(`packed in way ${format}, which this cannot read`);
}

async function make(name: string): Promise<string | undefined> {
  if (!bridge) throw new Error("DroidDeck does not hand out the game's files");
  const want = wanted(name);
  const texture = want && (await index(want.archive)).get(want.texture);
  if (!want) return undefined;
  // A thought may have no painting of its own; the others are always there in the versions this was made with.
  if (!texture && name.startsWith("thought:")) return undefined;
  if (!texture) throw new Error("this version of the game does not have it");
  if (!/^[\w. -]+$/.test(texture.file)) throw new Error("its points are in a place this cannot read");
  const picture = packed(texture, await read(texture.file)(texture.at, texture.length));
  const { width, height } = picture;
  const whole = new OffscreenCanvas(width, height);
  whole.getContext("2d")!.putImageData(new ImageData(unpack(picture), width, height), 0, 0);
  const scale = Math.min(1, want.width / width);
  const canvas = new OffscreenCanvas(Math.round(width * scale), Math.round(height * scale));
  const pen = canvas.getContext("2d")!;
  // Unity stores the bottom row first.
  pen.scale(1, -1);
  pen.drawImage(whole, 0, -canvas.height, canvas.width, canvas.height);
  return URL.createObjectURL(await canvas.convertToBlob(want.clear ? { type: "image/png" } : { type: "image/jpeg", quality: 0.9 }));
}

const shelf = createShelf<string>({ make, ready: () => started });

export function startArt(from: DroidDeckBridge) {
  if (from.info.gameFiles) bridge = from;
  started = true;
  shelf.again();
}

/** Address of a painting, or undefined until (or unless) it could be read. */
export const usePicture = (name: string | undefined) => usePiece(shelf, name);
/** What went wrong with the paintings, for Setup; undefined while nothing did. */
export function useArtTrouble(): string | undefined {
  const [first, ...more] = useSyncExternalStore(shelf.subscribe, shelf.failures);
  return first && `${shelf.why(first)} (${first}${more.length ? ` and ${more.length} more` : ""})`;
}
/** For a CSS background: the painting, or what we painted ourselves. */
export const backdrop = (picture: string | undefined, own: string) => ({ backgroundImage: `url(${picture ?? own})` });
