import { useLayoutEffect, useMemo, useRef } from "react";
import { usePicture } from "../art/files.ts";
import { spritePoints } from "../art/sprites.ts";
import type { SpriteName } from "../data/shapes.ts";
import { css, type Colour } from "../logic/colours.ts";
import { density } from "./pixels.ts";

interface Props {
  name: SpriteName;
  colour: Colour;
  /** CSS pixels per point, rounded to whole real ones. */
  size: number;
  /** Lit from above, darker below. Off for small ones. */
  lit?: boolean;
  flipped?: boolean;
  className?: string;
  label?: string;
}
/** One of the game's figures in a colour of ours: hard points, with light from above laid over them. */
export function Sprite({ name, colour, size, lit = false, flipped = false, className = "", label }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sheet = usePicture("sprites");
  const dpr = density();
  const s = Math.max(1, Math.round(size * dpr));
  const rows = useMemo(() => spritePoints(name, sheet), [name, sheet]);
  const [w, h] = [rows[0]!.length * s, rows.length * s];
  const [r, g, b] = colour;
  useLayoutEffect(() => {
    const el = canvas.current!;
    el.width = w;
    el.height = h;
    const pen = el.getContext("2d")!;
    pen.fillStyle = css([r, g, b]);
    rows.forEach((row, y) => [...row].forEach((c, x) => c === "#" && pen.fillRect(x * s, y * s, s, s)));
    if (!lit) return;
    pen.globalCompositeOperation = "source-atop";
    const shade = pen.createLinearGradient(0, 0, w * 0.35, h);
    shade.addColorStop(0, "rgb(255 255 255 / 0.5)");
    shade.addColorStop(0.35, "rgb(255 255 255 / 0)");
    shade.addColorStop(1, "rgb(0 0 20 / 0.55)");
    pen.fillStyle = shade;
    pen.fillRect(0, 0, w, h);
    // every filled point with nothing above it catches the light
    pen.fillStyle = "rgb(255 255 255 / 0.55)";
    rows.forEach((row, y) => [...row].forEach((c, x) => c === "#" && rows[y - 1]?.[x] !== "#" && pen.fillRect(x * s, y * s, s, Math.ceil(s / 4))));
  }, [rows, w, h, s, r, g, b, lit]);
  return (
    <canvas
      ref={canvas}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      className={className}
      style={{ width: w / dpr, height: h / dpr, transform: flipped ? "scaleY(-1)" : undefined }}
    />
  );
}
