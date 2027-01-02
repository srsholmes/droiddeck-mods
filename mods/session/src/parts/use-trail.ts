import { useMemo, useRef } from "react";
import { trail, type Trail, type Way } from "../logic/way.ts";

/** The way he came, for as long as the page is open. */
export function useTrail(way: Way | undefined): Trail | undefined {
  const was = useRef<Trail>(undefined);
  return useMemo(() => (was.current = way ? trail(was.current, way) : was.current), [way]);
}
