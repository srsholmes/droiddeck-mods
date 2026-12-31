import type { ReactNode } from "react";
import { CREW } from "../data/crew.ts";
import type { SpriteName } from "../data/shapes.ts";
import type { Colour } from "../logic/colours.ts";
import { Sprite } from "./sprite.tsx";

export const GOLD: Colour = [254, 240, 88];
export const RED: Colour = [255, 96, 96];
export const PALE: Colour = [170, 196, 255];
export const DARK: Colour = [44, 52, 78];
export const GREY: Colour = [96, 110, 160];
/** Real pixels to CSS pixels on the Thor: sizes of sprites are chosen in real ones. */
export const REAL = 538 / 1240;

/** A number with its sign before it. */
export function Fact({
  sign,
  colour,
  name,
  small = false,
  children,
}: {
  sign: SpriteName;
  colour: Colour;
  name: string;
  small?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`flex items-center ${small ? "gap-[5px]" : "gap-2"}`} aria-label={name}>
      <span className="grid w-[21px] shrink-0 place-items-center" data-icon>
        <Sprite name={sign} colour={colour} size={3 * REAL} />
      </span>
      <span className={`number whitespace-nowrap ${small ? "t4" : "t5"}`}>{children}</span>
    </div>
  );
}

/** All six in their colours; who is not aboard is a dark shape. */
export const CrewRow = ({ aboard, size = 3, className = "" }: { aboard: readonly boolean[]; size?: number; className?: string }) => (
  <div className={className} role="img" aria-label={`${aboard.filter(Boolean).length} of 6 aboard`}>
    {CREW.map(({ name, colour }, i) => (
      <span key={name} data-icon className="grid place-items-center">
        <Sprite name="happy" colour={aboard[i] ? colour : DARK} size={size * REAL} />
      </span>
    ))}
  </div>
);
