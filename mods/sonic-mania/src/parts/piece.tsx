import { createContext, useContext, useLayoutEffect, useRef, type ReactNode } from "react";
import type { Piece as Points } from "../art/pieces.ts";

/** The pictures cut from the player's own game; empty until they are read, or for ever. */
export const Pieces = createContext<ReadonlyMap<string, Points>>(new Map());

/** One of them, `size` points of the screen for each of its own. `plain` is drawn while it is missing. */
export function Piece({ name, size = 2, plain = null, label }: { name: string; size?: number; plain?: ReactNode; label?: string }) {
  const piece = useContext(Pieces).get(name);
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (piece) canvas.current?.getContext("2d")?.putImageData(new ImageData(piece.rgba, piece.width, piece.height), 0, 0);
  }, [piece]);
  if (!piece) return plain;
  const scale = size / (window.devicePixelRatio || 1);
  return (
    <canvas
      ref={canvas}
      className="piece"
      data-icon
      width={piece.width}
      height={piece.height}
      style={{ "--w": piece.width * scale, "--h": piece.height * scale } as React.CSSProperties}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    />
  );
}

/** Words in the letters of the title card, or in the page's own while there are none. */
export function Title({ text, size = 2 }: { text: string; size?: number }) {
  const pieces = useContext(Pieces);
  const letters = [...text.toUpperCase()];
  if (letters.some((c) => c !== " " && !pieces.has(c)))
    return <span className={size > 2 ? "text-[34px] leading-none" : "text-[24px] leading-none"}>{text}</span>;
  return (
    <span role="img" aria-label={text} className="flex" style={{ gap: size / 2.3 }}>
      {letters.map((c, i) => (c === " " ? <i key={i} style={{ width: 3.5 * size }} /> : <Piece key={i} name={c} size={size} />))}
    </span>
  );
}

/** A number in the digits of the game's own display. */
export function Digits({ value, size = 2 }: { value: number; size?: number }) {
  const pieces = useContext(Pieces);
  const digits = [...String(value)];
  if (digits.some((c) => !pieces.has(c))) return <span className={size > 2 ? "text-[24px] leading-none" : "text-[19px] leading-none"}>{value}</span>;
  return (
    <span role="img" aria-label={String(value)} className="flex">
      {digits.map((c, i) => (
        <Piece key={i} name={c} size={size} />
      ))}
    </span>
  );
}
