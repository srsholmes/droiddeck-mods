import type { CSSProperties, ReactNode } from "react";
import { fraction } from "@mods/ui";
import { useCell, usePicture } from "../art/index.tsx";
import type { Enemy } from "../protocol.ts";

const url = (file: string | undefined) => (file ? `url("${file}")` : undefined);

/** The game's stone window. "hero" is the blue one: the one thing to do now, pointed at by the glove. */
export function Stone({ hero = false, className = "", children }: { hero?: boolean; className?: string; children: ReactNode }) {
  const texture = url(usePicture(hero ? "blue.png" : "stone.png"));
  const edge = url(usePicture("window.png"));
  return (
    <section className={`stone ${hero ? "hero" : ""} ${className}`} style={{ "--texture": texture, "--edge": edge } as CSSProperties}>
      <div className="face" />
      {edge && <div className="edge" />}
      <div className="relative h-full">{children}</div>
    </section>
  );
}

/** The white glove: "do this now". At most one on a screen. */
export function Glove({ className = "" }: { className?: string }) {
  const file = usePicture("glove.png");
  if (file) return <img src={file} alt="" className={`pointer-events-none absolute z-10 w-14 drop-shadow-[0_4px_4px_#000] ${className}`} />;
  return <span aria-hidden className={`absolute z-10 h-0 w-0 border-y-[11px] border-l-[18px] border-y-transparent border-l-accent ${className}`} />;
}

export function ItemIcon({ icon, className = "", faded = false }: { icon: string | undefined; className?: string; faded?: boolean }) {
  const cell = useCell("items.png", icon && `item${icon}`);
  if (!cell) return null;
  return <span aria-hidden className={`block shrink-0 ${faded ? "opacity-50 grayscale" : ""} ${className}`} style={cell.style} />;
}

/** A portrait in the game's silver ring. Without the picture: the first letter. */
export function Portrait({ face, name, className = "", ring = 13 }: { face: string | undefined; name: string; className?: string; ring?: number }) {
  const cell = useCell("faces.png", face);
  const silver = url(usePicture("ring.png"));
  return (
    <span className={`relative block shrink-0 overflow-hidden ${className}`} data-clip>
      <span className="absolute inset-[5%] grid place-items-center overflow-hidden rounded-[14%] bg-panel font-display text-3xl text-muted">
        {cell ? (
          <span className="absolute left-0 top-1/2 w-full -translate-y-1/2" style={{ ...cell.style, aspectRatio: String(cell.ratio) }} />
        ) : (
          <span aria-hidden>{name.slice(0, 1)}</span>
        )}
      </span>
      <span
        className={`absolute inset-0 ${silver ? "" : "rounded-[16%] border-4 border-[#b9c2c6]"}`}
        style={silver ? { border: `${ring}px solid transparent`, borderImage: `${silver} 30 stretch` } : undefined}
      />
    </span>
  );
}

/** A full Trance gauge. */
export const FULL_TRANCE = 255;

/** The enemy's Tetra Master card in cards.png. */
export const cardName = (enemy: Enemy | undefined) => (enemy?.card === undefined ? undefined : `card_${String(enemy.card).padStart(2, "0")}`);

export function Bar({ value, max, label, trance = false }: { value: number; max: number; label: string; trance?: boolean }) {
  return (
    <span role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className={`bar block ${trance ? "trance" : ""}`}>
      <i style={{ width: `${fraction(value, max) * 100}%` }} />
    </span>
  );
}

/** Where a line of advice comes from. */
export function Mark({ kind }: { kind: "game" | "guide" }) {
  return <p className={`text-[17px] font-medium ${kind === "guide" ? "text-[#e8c489]" : "text-[#b9c4c9]"}`}>{kind === "guide" ? "Guide tip" : "Game data"}</p>;
}

const PAINTED = 8;

/** Full-bleed painting of a character (0 Zidane to 7 Amarant) behind a screen. */
export function Backdrop({ who, dim = 0.5, position = "50% 30%" }: { who: number; dim?: number; position?: string }) {
  // The game numbers its paintings 0 Zidane, 1 Vivi, 2 Steiner, 3 Quina, 4 Dagger, 5 Freya, 6 Amarant, 7 Eiko.
  const painting = usePicture(`paint${who >= 0 && who < PAINTED ? [0, 1, 4, 2, 5, 3, 7, 6][who] : 0}.png`);
  return (
    <div
      aria-hidden
      className="absolute inset-0 -z-10 bg-ground bg-cover bg-[radial-gradient(circle_at_70%_25%,#2f5f63,#142a33_45%,#070c12)]"
      style={painting ? { backgroundImage: url(painting), backgroundPosition: position } : undefined}
    >
      <div
        className="absolute inset-0"
        style={{ background: `linear-gradient(rgb(4 6 9 / ${dim * 0.7}), rgb(4 6 9 / ${dim}) 35%, rgb(4 6 9 / ${Math.min(0.92, dim + 0.35)}))` }}
      />
    </div>
  );
}
