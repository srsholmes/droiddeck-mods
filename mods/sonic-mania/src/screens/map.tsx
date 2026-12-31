import { useSize } from "@mods/ui";
import { useEffect, useMemo, useRef } from "react";
import type { Ground } from "../art/ground.ts";
import { edge, follow, rests, type At, type Point } from "../logic/follow.ts";
import { arrowTo, nearest, type Marks } from "../logic/rings.ts";
import type { Seen } from "../logic/seen.ts";
import type { Act } from "../logic/view.ts";
import { Blocks, DARK, paintPlayer, paintThings, paintUnseen, type Marked, type Sprites } from "../parts/paint.ts";
import { PlateButton } from "../parts/plates.tsx";
import { GiantRing } from "../parts/things.tsx";

interface Props {
  act: Act;
  ground: Ground | undefined;
  /** Said over the map when there is no picture of it. */
  trouble: string | undefined;
  sprites: Sprites;
  marks: Marks | undefined;
  marked: Marked;
  /** Undefined: everything is shown. */
  seen: Seen | undefined;
  at: At | undefined;
  who: number;
  rings: boolean;
  near: boolean;
  onNear: (near: boolean) => void;
  onWhole: () => void;
}
/** Room that the heading takes, in CSS px. */
const TOP = 60;
/** The corner with the two buttons. */
const BUTTONS = { width: 150, height: 86 };

/** The act around the player. He stands in the middle of what is free, except at the act's ends. */
export function MapScreen({ act, ground, trouble, sprites, marks, marked, seen, at, who, rings, near, onNear, onWhole }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = useSize(box);
  const dpr = window.devicePixelRatio || 1;
  const per = near ? 1 : 2;
  const blocks = useMemo(() => ground && new Blocks(ground), [ground]);
  /** Where the player was drawn last, and when he was told to be at `at`. */
  const drawn = useRef<Point>(undefined);
  /** When a frame was drawn last. */
  const last = useRef(0);
  const told = useRef<{ at: At; when: number }>(undefined);
  if (at && told.current?.at !== at) told.current = { at, when: performance.now() };

  const view = (p: Point) => {
    const [width, height] = [size!.width * dpr, size!.height * dpr];
    const [w, h] = [act.width ?? 0, act.height ?? 0];
    // the act's upper end may come down below the heading, the lower one up above the buttons
    const [above, below] = [TOP * dpr * per, BUTTONS.height * dpr * per];
    return { width, height, x: edge(p.x, width * per, w), y: edge(p.y + above, height * per, h + above + below) - above };
  };

  useEffect(() => {
    const pen = canvas.current?.getContext("2d");
    if (!pen || !size) return;
    let frame = 0;
    const paint = (now: number) => {
      const news = told.current;
      let more = false;
      if (!act.width) pen.clearRect(0, 0, pen.canvas.width, pen.canvas.height);
      else if (!news) {
        pen.fillStyle = DARK;
        pen.fillRect(0, 0, pen.canvas.width, pen.canvas.height);
      } else {
        const age = Math.max(0, now - news.when);
        drawn.current = follow(drawn.current, news.at, age, Math.min(100, now - last.current));
        more = !rests(drawn.current, news.at, age);
        const v = view(drawn.current);
        pen.clearRect(0, 0, v.width, v.height);
        more = (blocks?.paint(pen, v.x, v.y, v.width, v.height, per) ?? false) || more;
        if (seen) paintUnseen(pen, seen, { x: v.x, y: v.y, width: v.width * per, height: v.height * per }, { x: 0, y: 0 }, 1 / per);
        const place = (p: Point) => ({ x: (p.x - v.x) / per, y: (p.y - v.y) / per });
        paintThings(pen, sprites, marked, place, near ? 3 : 2);
        const p = place(drawn.current);
        paintPlayer(pen, sprites, who, { x: Math.round(p.x), y: Math.round(p.y) });
      }
      last.current = now;
      if (more) frame = requestAnimationFrame(paint);
    };
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  });

  let way;
  const next = rings && at && size && act.width ? nearest(act.rings ?? [], marks, at) : undefined;
  if (next && at && size) {
    const v = view(at);
    const here = (p: Point) => ({ x: (p.x - v.x) / per / dpr, y: (p.y - v.y) / per / dpr });
    const to = here(next.ring);
    const free = { left: 30, top: TOP + 28, right: size.width - 30, bottom: size.height - (trouble ? 80 : 30) };
    const hidden = to.x > size.width - BUTTONS.width && to.y > size.height - BUTTONS.height;
    const inView = !hidden && to.x > 10 && to.x < size.width - 10 && to.y > TOP && to.y < size.height - 10;
    if (!inView) way = { ...arrowTo(here(at), to, free, { left: size.width - 270, top: size.height - BUTTONS.height }), far: next.far };
  }
  const flip = way && size ? way.x > size.width / 2 : false;
  return (
    <div ref={box} className="sky absolute inset-0" data-map>
      {size && <canvas ref={canvas} width={Math.round(size.width * dpr)} height={Math.round(size.height * dpr)} className="absolute inset-0 h-full w-full" />}
      {trouble && <p className="plate absolute bottom-3 left-0 -ml-3.5 py-1.5 pl-7 pr-5 text-[18px]">{trouble}</p>}
      {way && (
        <div
          className={`absolute flex items-center gap-1 ${flip ? "flex-row-reverse" : ""}`}
          style={{ top: way.y - 20, ...(flip ? { right: size!.width - way.x - 20 } : { left: way.x - 20 }) }}
        >
          <svg data-icon width="40" height="40" viewBox="-20 -20 40 40" aria-hidden style={{ transform: `rotate(${way.angle}deg)` }}>
            <path className="arrow" d="M17 0L-9-15-3 0-9 15z" />
          </svg>
          <span className="plate flex h-[34px] items-center gap-1.5 whitespace-nowrap pl-2 pr-3">
            <GiantRing />
            {way.far}
          </span>
        </div>
      )}
      <div className="absolute bottom-2 right-2.5 flex gap-1.5">
        {act.width !== undefined && <PlateButton shape="whole" label="Whole act" onClick={onWhole} />}
        {act.width !== undefined && <PlateButton shape={near ? "farther" : "nearer"} label={near ? "Farther" : "Nearer"} onClick={() => onNear(!near)} />}
      </div>
    </div>
  );
}
