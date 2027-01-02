import { useEffect, useRef, useState } from "react";
import { between, type Spot3 } from "../logic/place.ts";

/** The helper says where he is twice a second. */
const LONG_MS = 500;
/** So often the map is drawn on the way there. Not in every frame: each picture costs the handheld something while the game runs. */
const STEP_MS = 100;
/** Farther than this in one go, in metres, is a jump and not a ride. */
const JUMP = 20;

const calm = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Where he is, in small steps from one place to the next. The same object as long as he stands still. */
export function useSteps(told: Spot3 | undefined): Spot3 | undefined {
  const [, again] = useState(0);
  const at = useRef(told);
  const here = at.current;
  const to = here && told && Math.abs(here[0] - told[0]) < 0.03 && Math.abs(here[1] - told[1]) < 0.03 ? here : told;
  const way = useRef({ from: to, to, began: 0 });
  if (way.current.to !== to) {
    const rides = here && to && !calm() && Math.hypot(to[0] - here[0], to[1] - here[1]) < JUMP;
    way.current = { from: rides ? here : to, to, began: performance.now() };
  }
  const { from, began } = way.current;
  at.current = from && to && from !== to ? between(from, to, (performance.now() - began) / LONG_MS) : to;
  useEffect(() => {
    if (from === to) return;
    const timer = setInterval(() => {
      again((n) => n + 1);
      if (performance.now() - began >= LONG_MS) clearInterval(timer);
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [way.current]);
  return at.current;
}
