import { createShelf, rgbaToUrl, unpack } from "@mods/art";
import { readWords, type Words } from "../logic/words.ts";
import { pictures } from "./package.ts";

/**
 * The game's own pictures and texts, read from the player's install when a screen first shows them. Nothing of them is in
 * this package. Everything may be missing: each screen reads well without.
 */
const PACKAGES = { power: "UI_Powers_Large", item: "UI_ItemIcons_Large", mission: "UI_Mission_Large" } as const;
export type Kind = keyof typeof PACKAGES;
/** About powers and ammunition; and the names of the maps. */
const WORDS = { words: "DishonoredGame/Localization/INT/RPG.int", maps: "DishonoredGame/Localization/INT/DishonoredGame.int" } as const;
/** Where all of them are: the store puts another name in the last place. */
export const SAMPLE = "DishonoredGame/CookedPCConsole/PACKAGE.upk";

export function createArt() {
  let address: string | undefined;
  let words: Words | undefined;
  const open = new Map<Kind, Promise<ReturnType<typeof pictures>>>();

  async function read(url: string) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`the file can't be read (${r.status})`);
    return r.arrayBuffer();
  }
  function opened(kind: Kind) {
    let p = open.get(kind);
    if (!p) {
      p = read(address!.replace("PACKAGE", PACKAGES[kind])).then(pictures);
      open.set(kind, p);
      const forget = () => open.get(kind) === p && open.delete(kind);
      p.catch(forget); // so that shelf.again() reads it once more
      if (kind !== "item") setTimeout(forget, 20_000); // a few megabytes; the finished pictures stay
    }
    return p;
  }
  const shelf = createShelf<string>({
    ready: () => address !== undefined,
    async make(key) {
      if (key === "words" || key === "maps") {
        words = new Map([...(words ?? []), ...readWords(await read(address!.replace(SAMPLE, WORDS[key])))]);
        return "read";
      }
      const [kind, name] = key.split(":") as [Kind, string];
      const all = await opened(kind);
      const get = all.get(`${name}_large`) ?? all.get(name);
      if (!get) return undefined; // things of later campaigns have their pictures elsewhere
      const p = get();
      return rgbaToUrl(unpack(p), p.width, p.height);
    },
  });
  return {
    shelf,
    words: () => words,
    /** The address SAMPLE has on this page. */
    from(sample: string) {
      if (address === sample) return;
      address = sample;
      shelf.again();
    },
  };
}
