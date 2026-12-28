import { openBundle, type Bundle, type Picture } from "../unity/bundle.ts";

/** Loads the player's own game files. Everything here can fail; callers then show words instead of pictures. */

const FOLDER = "FINAL FANTASY VI_Data/StreamingAssets/aa/StandaloneWindows64";
const KEEP = 8;

const open = new Map<string, Promise<Bundle>>();
let hashes: Record<string, string> = {};

/** The bundle list from the game part. A changed list (another game version) empties the cache. */
export function useBundleList(aa: Record<string, string>) {
  if (aa === hashes) return;
  hashes = aa;
  open.clear();
}

export function bundle(key: string): Promise<Bundle> {
  const hash = hashes[key];
  if (!hash) return Promise.reject(new Error(`${key}: not in the game's folder`));
  let found = open.get(key);
  if (!found) {
    found = window.droiddeck.readGameFile(`${FOLDER}/${key}_assets_all_${hash}.bundle`).then(openBundle);
    found.catch(() => open.delete(key));
  }
  // Newest last, so the first one is the one not used for longest.
  open.delete(key);
  open.set(key, found);
  if (open.size > KEEP) open.delete(open.keys().next().value!);
  return found;
}

/** The path of the file with this name, whatever folder it is in. */
export function path(b: Bundle, file: string): string {
  const found = b.paths.find((p) => p.toLowerCase().endsWith(`/${file.toLowerCase()}`));
  if (!found) throw new Error(`${file}: not in the bundle`);
  return found;
}

/** Unity stores ordinary pictures upside down; the game's tile sheets are the exception. */
export function toCanvas(p: Picture, flip = true): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = p.width;
  canvas.height = p.height;
  const image = new ImageData(p.width, p.height);
  const row = p.width * 4;
  for (let y = 0; y < p.height; y++) image.data.set(p.rgba.subarray(y * row, (y + 1) * row), (flip ? p.height - 1 - y : y) * row);
  canvas.getContext("2d")!.putImageData(image, 0, 0);
  return canvas;
}

const pictures = new Map<string, Promise<string>>();

/** A picture as a URL for <img> and CSS, made once per page. */
export function pictureUrl(key: string, file: string): Promise<string> {
  const id = `${key}/${file}`;
  let found = pictures.get(id);
  if (!found) {
    found = bundle(key).then(async (b) => {
      const canvas = toCanvas(b.picture(path(b, `${file}.png`)));
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done));
      if (!blob) throw new Error(`${file}: could not be drawn`);
      return URL.createObjectURL(blob);
    });
    found.catch(() => pictures.delete(id));
    pictures.set(id, found);
  }
  return found;
}
