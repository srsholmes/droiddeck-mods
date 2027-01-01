import { useEffect, useMemo, useState } from "react";
import { useTopic } from "../companion.ts";
import { chestFiles, readChests, readRoom, type RoomMap } from "../logic/room.ts";
import { readTables, type Room, type Tables } from "../logic/tables.ts";
import { keepTrying } from "./retry.ts";
import { bundle, path, pictureUrl, toCanvas, useBundleList } from "./files.ts";

/** "failed": tried and not possible so far; undefined: still loading. A late answer to an old question is thrown away. */
export function useAsync<T>(key: string | undefined, load: () => Promise<T>): T | "failed" | undefined {
  const [state, setState] = useState<{ key: string; value: T | "failed" }>();
  useEffect(() => {
    if (key === undefined) return;
    return keepTrying(load, (value, error) => {
      if (error !== undefined) console.warn(`[ff6] ${key}: ${error instanceof Error ? error.message : String(error)}`);
      setState({ key, value });
    });
    // `load` belongs to `key`.
  }, [key]);
  return state?.key === key ? state?.value : undefined;
}

const LANGUAGE = "en";

export function useTables(): Tables | "failed" | undefined {
  const aa = useTopic("files")?.aa;
  if (aa) useBundleList(aa);
  return useAsync(aa && `tables ${aa.master} ${aa.message}`, async () => {
    const [master, message] = await Promise.all([bundle("master"), bundle("message")]);
    return readTables((name) => master.text(path(master, `${name}.csv`)), message.text(path(message, `system_${LANGUAGE}.txt`)));
  });
}

/** undefined while loading and when there is none: the page is made to work without. */
export function usePicture(key?: string, file?: string): string | undefined {
  const listed = useTopic("files") !== undefined;
  const url = useAsync(listed && key && file ? `picture ${key}/${file}` : undefined, () => pictureUrl(key!, file!));
  return url === "failed" ? undefined : url;
}

export interface LoadedRoom {
  id: string;
  map: RoomMap;
  sheets: Map<string, HTMLCanvasElement>;
  /** A world map: the game draws a moving sea where the map file has nothing. */
  sea: boolean;
  /** Treasure bits of every chest in this place, this room included. Missing until counted. */
  placeChests?: number[];
}

/** The chests of each place, counted once per set of tables: every door leads back to the same few places. */
const counted = new WeakMap<Tables, Map<number, number[]>>();

/** The room's map and tiles from the player's files. */
export function useRoom(room: Room | undefined, tables?: Tables): LoadedRoom | "failed" | undefined {
  const others = useMemo(
    () => (room && tables ? [...tables.rooms.values()].filter((r) => r.area === room.area && r.bundle.startsWith("map_")) : []),
    [room, tables],
  );
  const loaded = useAsync(room && `room ${room.room}`, async () => {
    const b = await bundle(room!.bundle);
    const read = (file: string) => b.text(path(b, `${room!.room}/${file}`));
    const story = chestFiles(b.paths, [room!.room]).filter((p) => !/entity_default\.json$/i.test(p));
    const map = readRoom(
      read("tilemap.json"),
      read("entity_default.json"),
      story.map((p) => b.text(p)),
    );
    const sheets = new Map<string, HTMLCanvasElement>();
    for (const s of map.sheets) {
      // One missing sheet leaves holes in the picture, not a missing room.
      const file = b.paths.find((p) => p.toLowerCase().endsWith(`/${s.image.toLowerCase()}`));
      if (file) sheets.set(s.image, toCanvas(b.picture(file), false));
      await new Promise((r) => setTimeout(r));
    }
    return { id: room!.room, map, sheets, sea: /^map_100\d\d$/.test(room!.bundle) };
  });
  // Counting a whole town opens several files, so it comes after the room itself.
  const chests = useAsync(loaded && loaded !== "failed" && room ? `chests ${room.area}` : undefined, async () => {
    const places = counted.get(tables!) ?? new Map<number, number[]>();
    counted.set(tables!, places);
    const known = places.get(room!.area);
    if (known) return known;
    const flags = new Set<number>();
    for (const key of new Set(others.map((r) => r.bundle))) {
      // A file that can't be read fails the count: too few chests would read as "every chest here is open".
      const b = await bundle(key);
      const files = chestFiles(
        b.paths,
        others.map((r) => r.room),
      );
      for (const p of files) for (const c of readChests(b.text(p))) flags.add(c.flag);
      await new Promise((r) => setTimeout(r));
    }
    places.set(room!.area, [...flags]);
    return [...flags];
  });
  return useMemo(() => (!loaded || loaded === "failed" ? loaded : { ...loaded, placeChests: chests === "failed" ? undefined : chests }), [loaded, chests]);
}
