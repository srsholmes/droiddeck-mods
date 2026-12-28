import type { DroidDeckBridge } from "@mods/kit";
import { openCache, type Cache } from "./cache.ts";
import { pick, type Wanted } from "./extract.ts";
import { iconFile, readNames } from "./names.ts";
import { readManifest } from "./pkg.ts";
import type { ArtPlan, Keep } from "./plan.ts";
import { decode } from "./worker.ts";

const PORTRAIT: Keep = { max: 1300 };

export type ArtStatus = { state: "off" } | { state: "loading"; have: number; want: number } | { state: "ready" } | { state: "failed"; reason: string };

/** Pictures from the player's own install, by the game's sprite names. Everything is optional: the page draws its own until one arrives. */
export class Art {
  status: ArtStatus = { state: "off" };
  private urls = new Map<string, string>();
  private asked = new Set<string>();
  private files: ReadonlyMap<string, string> = new Map();
  private stored = new Map<string, string>();
  private portraits = new Map<string, string>();
  private queue: Promise<void> = Promise.resolve();
  private listeners = new Set<() => void>();
  private cache: Promise<Cache> | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** Goes up whenever a picture arrives, for React. */
  version = 0;

  constructor(
    readonly plan: ArtPlan,
    private readonly bridge: Pick<DroidDeckBridge, "info" | "gameFileUrl">,
  ) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  /** Hundreds of pictures arrive in a row; the screen follows a few times a second. */
  private changed() {
    this.timer ??= setTimeout(() => {
      this.timer = undefined;
      this.version++;
      for (const fn of this.listeners) fn();
    }, 120);
  }

  async start(): Promise<void> {
    if (!this.bridge.info.gameFiles) return;
    try {
      this.status = { state: "loading", have: 0, want: 0 };
      const names = this.fetch(this.plan.names)
        .then((r) => r.text())
        .then((text) => {
          this.files = readNames(text);
          this.changed();
        });
      const keep = (name: string) => this.plan.keep.find(([test]) => test.test(name))?.[1];
      await this.load(this.plan.gui, keep, (have, want) => {
        this.status = { state: "loading", have, want };
      });
      await names;
      this.status = { state: "ready" };
    } catch (e) {
      console.warn(`[art] ${e}`);
      this.status = { state: "failed", reason: String(e) };
    }
    this.changed();
  }

  /** URL of a sprite, or undefined until it is there. */
  sprite(name: string | undefined): string | undefined {
    if (!name) return undefined;
    const url = this.urls.get(name);
    if (!url) this.recall(name);
    return url;
  }

  icon(icon: string | undefined): string | undefined {
    return icon ? this.sprite(iconFile(this.files, icon)) : undefined;
  }

  /** A character's full portrait, or the small one from the main package until it is there. */
  portrait(who: string): { url: string; full: boolean } | undefined {
    const source = this.plan.portrait(who);
    const key = `portrait ${who}`;
    if (!this.asked.has(key) && this.bridge.info.gameFiles && source.package) {
      this.asked.add(key);
      this.queue = this.queue.then(() => this.loadPortrait(who, source.package!, source.sprites));
    }
    const name = this.portraits.get(who) ?? (source.package ? undefined : [...this.stored.keys()].find((n) => source.sprites.some((r) => r.test(n))));
    const full = this.sprite(name);
    if (full) return { url: full, full: true };
    const small = this.sprite(this.plan.small(who));
    return small ? { url: small, full: false } : undefined;
  }

  private async loadPortrait(who: string, path: string, sprites: RegExp[]) {
    try {
      let chosen: string | undefined;
      await this.load(path, (name, all) => {
        chosen ??= sprites.map((r) => all.find((n) => r.test(n))).find(Boolean);
        return name === chosen ? PORTRAIT : undefined;
      });
      if (chosen) this.portraits.set(who, chosen);
    } catch (e) {
      console.warn(`[art] ${who}: ${e}`); // the small portrait stays
    }
    this.changed();
  }

  private async fetch(path: string): Promise<Response> {
    const r = await fetch(this.bridge.gameFileUrl(path));
    if (!r.ok || !r.body) throw new Error(`${path}: ${r.status}`);
    return r;
  }

  private async load(path: string, keep: (name: string, all: string[]) => Keep | undefined, progress?: (have: number, want: number) => void): Promise<void> {
    const manifest = new Uint8Array(await (await this.fetch(`${path}_manifest`)).arrayBuffer());
    const atlases = readManifest(manifest);
    const all = atlases.flatMap((a) => a.subs.map((s) => s.name));
    const wanted: Wanted[] = [...pick(atlases, (n) => keep(n, all)).entries()].map(([name, x]) => ({ name, keep: x.keep }));
    const stamp = stampOf(path, manifest, wanted);
    const cache = await (this.cache ??= openCache());
    for (const { name } of wanted) this.stored.set(name, stamp + name);
    if (await cache.get(`${stamp}done`)) return this.forget(wanted);

    let have = 0;
    progress?.(have, wanted.length);
    this.changed();
    const saved: Promise<void>[] = [];
    const began = performance.now();
    await decode({ manifest, wanted }, (await this.fetch(path)).body!, (name, picture) => {
      this.show(name, picture);
      saved.push(cache.put(stamp + name, picture));
      progress?.(++have, wanted.length);
    });
    console.info(`[art] ${path}: ${saved.length} pictures in ${((performance.now() - began) / 1000).toFixed(1)} s`);
    try {
      await Promise.all(saved);
      await cache.put(`${stamp}done`, new Blob(["1"]));
      await cache.dropOld(`${path}#`, stamp);
    } catch (e) {
      console.warn(`[art] ${path} is not remembered: ${e}`); // no room: it is read again next time
    }
  }

  /** Sprites that were asked for before their place was known get another chance. */
  private forget(wanted: Wanted[]) {
    for (const { name } of wanted) this.asked.delete(name);
    this.changed();
  }

  private recall(name: string) {
    const key = this.stored.get(name);
    if (!key || this.asked.has(name)) return;
    this.asked.add(name);
    this.cache?.then((c) => c.get(key)).then((picture) => picture && this.show(name, picture));
  }

  private show(name: string, picture: Blob) {
    if (this.urls.has(name)) return;
    this.urls.set(name, URL.createObjectURL(picture));
    this.changed();
  }
}

/** Names one reading of a package: another game version, or a page that wants other pictures or sizes, reads it again. */
export const stampOf = (path: string, manifest: Uint8Array, wanted: Wanted[]): string =>
  `${path}#${hash(manifest)}-${hash(new TextEncoder().encode(JSON.stringify(wanted)))}#`;

/** FNV-1a: tells one game version's package list from another's. */
export function hash(bytes: Uint8Array): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i]!, 0x01000193);
  return (h >>> 0).toString(16);
}
