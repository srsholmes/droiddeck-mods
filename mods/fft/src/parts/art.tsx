import { createContext, use, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { rgbaToUrl } from "@mods/art";
import { usePiece } from "@mods/art/react";
import { open } from "../archive/source.ts";
import { createArchives, type Archives, type Missing, type Names } from "../archive/store.ts";
import type { Picture } from "../archive/tex.ts";
import { faceOf } from "../logic/faces.ts";
import type { Member, Unit } from "../protocol.ts";

const Context = createContext<ReturnType<typeof createArchives> | undefined>(undefined);

const paint = (p: Picture) => rgbaToUrl(p.rgba, p.width, p.height);

/** Gives the page the names and portraits of the player's own game. Each time `ready` begins, what is not there yet is tried. */
export function Art({ ready, missing, children }: { ready: boolean; missing: readonly Missing[] | undefined; children: ReactNode }) {
  const [archives] = useState(() => createArchives({ open: (path) => open(window.droiddeck.gameFileUrl(path)), paint }));
  useEffect(() => {
    if (ready) archives.start(missing);
  }, [ready, missing, archives]);
  return <Context value={archives}>{children}</Context>;
}

function useStore() {
  const store = use(Context);
  if (!store) throw new Error("no <Art> around this");
  return store;
}
export function useArt(): Archives {
  const store = useStore();
  return useSyncExternalStore(store.subscribe, store.get);
}
export const useNames = (): Names => useArt().names;

/** Address of a portrait, once it is there. */
export const useFace = (of: Unit | Member): string | undefined => usePiece(useStore().shelf, faceOf(of));
