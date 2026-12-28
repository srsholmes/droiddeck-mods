import { useEffect, useSyncExternalStore } from "react";
import type { Shelf } from "./shelf.ts";

/** A piece of a shelf, once it is there; showing the component is what asks for it. */
export function usePiece<T>(shelf: Shelf<T>, name: string | undefined): T | undefined {
  useEffect(() => {
    if (name !== undefined) shelf.want(name);
  }, [shelf, name]);
  return useSyncExternalStore(shelf.subscribe, () => (name === undefined ? undefined : shelf.get(name)));
}
