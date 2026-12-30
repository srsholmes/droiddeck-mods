import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { dragged, glide, kept, nextStep, resting, scales, whole as fitted, zoomed, type Box, type Size, type View } from "./map.ts";

type Place = { x: number; y: number };

interface Options {
  rooms: readonly (Box & { zone: string })[];
  size: Size;
  zone: string | undefined;
  /** Where the player is, when it may be shown. */
  me: Place | undefined;
  /** A place to look at instead of the player. A new object goes there again. */
  look: Place | undefined;
  /** Puts the map on the canvas, as `view` says. */
  draw: () => void;
  /** What else is on the map: drawn again when one of these changes. Always the same number of them. */
  shown: readonly unknown[];
}
/** The closest a pinch goes, CSS px per map unit. */
const CLOSEST = 150;
/** While the map glides it is drawn at most this often: the game needs the graphics card more. A little under 1/30 s, or every third frame would do. */
const FRAME_MS = 30;

/** What the map looks at: it follows the player until a finger moves it. */
export function useMapView({ rooms, size, zone, me, look, draw, shown }: Options) {
  // `whole` is a choice and not a scale: the map grows while it is shown.
  const [chosen, choose] = useState<{ free: boolean; whole: boolean; scale?: number }>({ free: false, whole: false });
  const { free, whole } = chosen;
  const steps = scales(rooms, size);
  const least = steps.at(-1)!;
  const scale = whole ? least : Math.max(least, chosen.scale ?? steps[0]!);
  const home = (whole ? fitted(rooms, size) : undefined) ?? look ?? me ?? resting(rooms, zone) ?? { x: 0, y: 0 };
  const view = useRef<View>({ ...home, scale });
  // A finger can move the map before the page has caught up with it. From then on only fingers and buttons change the view.
  const loose = useRef({ free, whole });
  useLayoutEffect(() => void (loose.current = { free, whole }));
  const latest = useRef(draw);
  latest.current = draw;

  useEffect(() => {
    if (look) choose((was) => ({ free: false, whole: false, scale: was.whole ? undefined : was.scale }));
  }, [look]);

  // Follow: glide to the player, then rest. Nothing runs while nothing moves.
  useEffect(() => {
    let frame = 0;
    let before: number | undefined;
    const tick = (now: number) => {
      const ms = before === undefined ? 16 : now - before;
      if (before !== undefined && ms < FRAME_MS) return void (frame = requestAnimationFrame(tick));
      before = now;
      if (loose.current.free) view.current = { ...view.current, scale: loose.current.whole ? least : Math.max(least, view.current.scale) };
      else {
        const next = glide(view.current, home, ms);
        view.current = { x: next.x, y: next.y, scale };
        if (!next.there) frame = requestAnimationFrame(tick);
      }
      latest.current();
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [home.x, home.y, free, scale, least, size, ...shown]);

  const take = (next: View, whole: boolean) => {
    view.current = kept(next, rooms);
    loose.current = { free: true, whole };
  };
  return {
    view,
    free,
    whole,
    onMove(dx: number, dy: number) {
      take(dragged(view.current, dx, dy), loose.current.whole);
      if (free) requestAnimationFrame(() => latest.current());
      else choose((was) => ({ ...was, free: true }));
    },
    onPinch(factor: number, x: number, y: number, dx: number, dy: number) {
      const next = zoomed(dragged(view.current, dx, dy), size, factor, x - dx, y - dy, least, CLOSEST);
      const all = next.scale <= least;
      // As far out as it goes: that is the whole map, in the middle. The fingers may go on, the map stays.
      if (all && whole && !free && !loose.current.free) return;
      take(next, all);
      choose(all ? { free: false, whole: true } : { free: true, whole: false, scale: next.scale });
    },
    /** The zoom button: a step further out, or closer when all is shown. */
    step() {
      const next = nextStep(steps, loose.current.free ? view.current.scale : scale, whole);
      if (next === least) return choose({ free: false, whole: true });
      if (loose.current.free) view.current = { ...view.current, scale: next };
      choose({ free, whole: false, scale: next });
    },
    /** Follow the player again. */
    back: () => choose((was) => ({ ...was, free: false })),
  };
}
