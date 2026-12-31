import { useSize } from "@mods/ui";
import { useLayoutEffect, useRef } from "react";
import { drawWhole, type Ground } from "../art/ground.ts";
import { fold, folded } from "../logic/fold.ts";
import type { At, Point } from "../logic/follow.ts";
import type { Seen } from "../logic/seen.ts";
import type { Act } from "../logic/view.ts";
import { paintPlayer, paintThings, paintUnseen, PIN, toCanvas, type Marked, type Sprites } from "../parts/paint.ts";
import { Switch, WordButton } from "../parts/plates.tsx";

interface Props {
  act: Act;
  ground: Ground | undefined;
  sprites: Sprites;
  marked: Marked;
  seen: Seen | undefined;
  at: At | undefined;
  who: number;
  all: boolean;
  onAll: (all: boolean) => void;
  onBack: () => void;
}

/** The act made small, once for each act: it takes a moment. */
const pictures = new WeakMap<Ground, HTMLCanvasElement>();
function pictureOf(ground: Ground): HTMLCanvasElement {
  const picture = pictures.get(ground) ?? toCanvas(drawWhole(ground));
  pictures.set(ground, picture);
  return picture;
}

/** The whole act at once, in lines read like a text. */
export function WholeScreen({ act, ground, sprites, marked, seen, at, who, all, onAll, onBack }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = useSize(box);
  const dpr = window.devicePixelRatio || 1;
  const picture = ground && pictureOf(ground);
  const [width, height] = [act.width ?? 1, act.height ?? 1];

  useLayoutEffect(() => {
    const pen = canvas.current?.getContext("2d");
    if (!pen || !size) return;
    pen.clearRect(0, 0, pen.canvas.width, pen.canvas.height);
    const edgeRoom = 22; // for the heads and rings at the ends
    const room = { width: size.width * dpr - 2 * edgeRoom, height: size.height * dpr - 2 * edgeRoom };
    const f = fold({ width, height }, room, 14 * dpr);
    const place = (p: Point) => {
      const { x, y } = folded(f, p);
      return { x: x + edgeRoom, y: y + edgeRoom };
    };
    for (let line = 0; line < f.lines; line++) {
      const [x, y] = [f.left + edgeRoom, f.top + edgeRoom + line * (f.height + f.gap)];
      const sky = pen.createLinearGradient(0, y, 0, y + f.height);
      sky.addColorStop(0, "#1a2a6c");
      sky.addColorStop(1, "#2f5aa8");
      pen.fillStyle = sky;
      pen.fillRect(x, y, f.width, f.height);
      if (picture) pen.drawImage(picture, (line * picture.width) / f.lines, 0, picture.width / f.lines, picture.height, x, y, f.width, f.height);
      if (seen) paintUnseen(pen, seen, { x: line * f.part, y: 0, width: f.part, height }, { x, y }, f.scale, "#151c49");
      pen.strokeStyle = "#f4f4f0";
      pen.lineWidth = 3;
      pen.strokeRect(x, y, f.width, f.height);
    }
    paintThings(pen, sprites, marked, place, 1.5);
    if (at) {
      const p = place(at);
      paintPlayer(pen, sprites, who, p, p.y >= PIN);
    }
  });

  return (
    <div className="flex h-full flex-col bg-ground pt-[58px]">
      <div ref={box} className="relative min-h-0 flex-1">
        {size && <canvas ref={canvas} width={Math.round(size.width * dpr)} height={Math.round(size.height * dpr)} className="absolute inset-0 h-full w-full" />}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 py-2">
        <span className="plate -ml-7 pl-8 pr-4">
          <Switch name="Show all" on={all} onChange={onAll} />
        </span>
        <WordButton onClick={onBack}>Back to the map</WordButton>
      </div>
    </div>
  );
}
