import { useLayoutEffect, useSyncExternalStore } from "react";

/** Real pixels in a CSS pixel. What is drawn in points gets a whole number of real pixels per point, so that it stays crisp. */
export const density = (): number => window.devicePixelRatio || 1;
const THOR = 1240 / 538;

const watch = (fn: () => void) => {
  window.addEventListener("resize", fn);
  return () => window.removeEventListener("resize", fn);
};
/** Real pixels per point of the letters: `n` on the Thor, about as large elsewhere. */
export const perPoint = (n: number, dpr: number): number => Math.max(1, Math.round((n * dpr) / THOR));

/** Gives main.css the size of a real pixel (`--p`) and the sizes of the letters (`--t4` is 4 real pixels per point). */
export function useDensity(): number {
  const now = useSyncExternalStore(watch, density);
  useLayoutEffect(() => {
    const root = document.documentElement.style;
    root.setProperty("--p", `${1 / now}px`);
    for (const n of [3, 4, 5, 6, 8]) root.setProperty(`--t${n}`, `${(8 * perPoint(n, now)) / now}px`);
  }, [now]);
  return now;
}
