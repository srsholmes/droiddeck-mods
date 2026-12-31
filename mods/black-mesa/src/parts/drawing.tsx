import type { CSSProperties } from "react";
import { FIGURE, useDrawing } from "../art/library.ts";
import { AMMO_INFO } from "../data/ammo.ts";
import type { Weapon } from "../logic/weapon.ts";
import type { Ammo } from "../protocol.ts";
import { AmmoSketch, SUIT_PATH } from "./sketch.tsx";

/** The game's drawings are white shapes; the light comes from the class "hot", which the shape cuts out. */
const cutOut = (url: string, at = "center"): CSSProperties => ({ WebkitMaskImage: `url(${url})`, WebkitMaskPosition: at });

/** Always next to its number, so it is not named again for a screen reader. */
export function AmmoIcon({ ammo, className, cold }: { ammo: Ammo; className: string; cold?: boolean }) {
  const url = useDrawing(AMMO_INFO[ammo].icon);
  return (
    <span data-icon className={`block shrink-0 ${cold ? "text-danger" : "halo text-accent"} ${className}`}>
      {url ? (
        <span className={`cut block h-full w-full ${cold ? "bg-danger" : "hot"}`} style={cutOut(url)} />
      ) : (
        <AmmoSketch ammo={ammo} className="h-full w-full" />
      )}
    </span>
  );
}

/** The weapon in hand: the game's drawing of it, or its name in large letters. */
export function WeaponPicture({ weapon, className, cold }: { weapon: Weapon; className: string; cold: boolean }) {
  const url = useDrawing(weapon.icon);
  if (!url)
    return <p className={`flex items-center whitespace-nowrap text-[2.4rem] leading-none ${cold ? "red" : "glow text-accent"} ${className}`}>{weapon.name}</p>;
  return (
    <div data-icon role="img" aria-label={weapon.name} className={`halo ${className}`}>
      <span className={`cut block h-full w-full ${cold ? "bg-danger" : "hot"}`} style={cutOut(url, "left center")} />
    </div>
  );
}

/** The HEV suit, lit from the feet up as far as the health goes. */
export function SuitFigure({ health, low, className }: { health: number; low: boolean; className: string }) {
  const url = useDrawing(FIGURE);
  const lit = { clipPath: `inset(${100 - Math.min(100, health)}% 0 0 0)` };
  const light = low ? "bg-danger" : "hot";
  return (
    <div data-icon className={`relative ${className}`} aria-hidden>
      {url ? (
        <>
          <span className="cut absolute inset-0 bg-[#cdb88c] opacity-75" style={{ ...cutOut(url), WebkitMaskSize: "100% 100%" }} />
          <div className="halo absolute inset-0">
            {/* The drawing is see-through; twice makes it glow. */}
            {[0, 1].map((n) => (
              <span key={n} className={`cut absolute inset-0 ${light}`} style={{ ...cutOut(url), WebkitMaskSize: "100% 100%", ...lit }} />
            ))}
          </div>
        </>
      ) : (
        <svg viewBox="0 0 112 214" className="h-full w-full">
          <path d={SUIT_PATH} className="fill-ink/10 stroke-ink/40" />
          <path d={SUIT_PATH} className={low ? "fill-danger/70" : "fill-accent/70"} style={lit} />
        </svg>
      )}
    </div>
  );
}
