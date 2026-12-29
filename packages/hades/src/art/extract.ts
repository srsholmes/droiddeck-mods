import { readManifest, readPackage, type Atlas, type ByteReader, type Sprite } from "./pkg.ts";
import type { Keep } from "./plan.ts";

export interface Wanted {
  name: string;
  keep: Keep;
}

/** The largest stored copy of each wanted sprite. A package may hold several smaller ones under the same name. */
export function pick(atlases: Atlas[], keep: (name: string) => Keep | undefined): Map<string, { atlas: string; sprite: Sprite; keep: Keep }> {
  const best = new Map<string, { atlas: string; sprite: Sprite; keep: Keep }>();
  for (const { name: atlas, subs } of atlases) {
    for (const sprite of subs) {
      const rule = keep(sprite.name);
      const old = best.get(sprite.name);
      if (rule && (!old || sprite.w * sprite.h > old.sprite.w * old.sprite.h)) best.set(sprite.name, { atlas, sprite, keep: rule });
    }
  }
  return best;
}

/** Size of the finished picture, and where the stored pixels go in it. */
export function layout(s: Sprite, keep: Keep): { width: number; height: number; x: number; y: number; w: number; h: number } {
  const full = keep.pad ? { w: s.ow, h: s.oh, x: s.left * s.sx, y: s.top * s.sy } : { w: s.w * s.sx, h: s.h * s.sy, x: 0, y: 0 };
  const scale = Math.min(1, keep.max / Math.max(full.w, full.h));
  return {
    width: Math.max(1, Math.round(full.w * scale)),
    height: Math.max(1, Math.round(full.h * scale)),
    x: full.x * scale,
    y: full.y * scale,
    w: s.w * s.sx * scale,
    h: s.h * s.sy * scale,
  };
}

async function toBlob(s: Sprite, keep: Keep, rgba: Uint8ClampedArray): Promise<Blob> {
  const stored = new OffscreenCanvas(s.w, s.h);
  stored.getContext("2d")!.putImageData(new ImageData(rgba as Uint8ClampedArray<ArrayBuffer>, s.w, s.h), 0, 0);
  const l = layout(s, keep);
  const out = new OffscreenCanvas(l.width, l.height);
  const g = out.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(stored, l.x, l.y, l.w, l.h);
  return out.convertToBlob({ type: "image/webp", quality: 0.88 });
}

/** Decodes the wanted sprites of one package, handing over each as soon as it is ready. */
export async function extract(
  manifest: Uint8Array,
  reader: ByteReader,
  wanted: readonly Wanted[],
  onPicture: (name: string, picture: Blob) => void,
): Promise<void> {
  const rules = new Map(wanted.map((x) => [x.name, x.keep]));
  const byAtlas = new Map<string, Sprite[]>();
  for (const { atlas, sprite } of pick(readManifest(manifest), (n) => rules.get(n)).values()) {
    const list = byAtlas.get(atlas);
    if (list) list.push(sprite);
    else byAtlas.set(atlas, [sprite]);
  }
  await readPackage(reader, byAtlas, async (sprite, rgba) => onPicture(sprite.name, await toBlob(sprite, rules.get(sprite.name)!, rgba)));
}
