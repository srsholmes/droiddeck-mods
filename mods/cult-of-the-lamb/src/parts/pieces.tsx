import { useRef, type ReactNode } from "react";
import { usePicture } from "../art/pictures.tsx";
import type { Follower } from "../protocol.ts";
import { HoodSign } from "./icons.tsx";

/** How full something is, as a groove with paint in it. Red when low. */
export function Groove({ name, value, color, className = "" }: { name: string; value: number; color: string; className?: string }) {
  const low = value <= 0.25;
  return (
    <span
      role="meter"
      aria-label={name}
      aria-valuenow={Math.round(value * 100)}
      className={`block h-3.5 rounded-[7px_5px_8px_4px] border-2 border-[#12050a] bg-[#3a1520] shadow-[inset_0_2px_3px_rgb(0_0_0/0.6)] ${className}`}
    >
      <span
        className="block h-full rounded-[5px_3px_6px_3px] shadow-[inset_0_2px_0_rgb(255_255_255/0.35),inset_0_-2px_0_rgb(0_0_0/0.25)]"
        style={{ width: `${value * 100}%`, background: low ? "#ff4a3d" : color }}
      />
    </span>
  );
}

/** A follower's face in a ring; the ring is red when they are in trouble. */
export function Face({ of, size, bad = false }: { of: Follower; size: number; bad?: boolean }) {
  // A new look is a new picture. Until that is copied, the last one is better than none.
  const last = useRef<{ id: number; url: string }>(undefined);
  const url = usePicture(of.pic);
  if (url) last.current = { id: of.id, url };
  const shown = last.current?.id === of.id ? last.current.url : undefined;
  return (
    <span
      data-icon
      className={`nook relative grid shrink-0 place-items-center ${bad ? "nook-bad" : ""} ${of.away ? "opacity-60" : ""}`}
      style={{ width: size, height: size }}
    >
      {shown ? <img src={shown} alt="" draggable={false} className="h-[84%] w-[84%] rounded-full object-contain" /> : <HoodSign size={size * 0.6} />}
    </span>
  );
}

/** A word on a strip of red cloth. */
export const Cloth = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <span className={`cloth inline-block whitespace-nowrap px-1.5 py-0.5 font-extrabold text-[#fff4e0] ${className}`}>{children}</span>
);

/** Parts of a screen that have turned themselves off. */
export const Off = ({ parts }: { parts: string[] }) =>
  parts.length > 0 && <p className="shade-text shrink-0 px-1 text-[18px] text-danger">Off: {parts.join(", ")}. Setup says why.</p>;

/** One calm message in the middle: title screen, nothing to show, a part that is off. */
export function Quiet({ title, text }: { title: string; text: string }) {
  return (
    <section className="hall shade-text grid h-full place-content-center justify-items-center gap-3 px-8 text-center">
      <h1 className="font-display text-[34px] leading-none">{title}</h1>
      <p className="max-w-[24rem] text-[19px]">{text}</p>
    </section>
  );
}
