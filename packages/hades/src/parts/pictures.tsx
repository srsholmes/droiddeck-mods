import type { ReactNode } from "react";
import { useArt } from "../art/react.ts";
import { rarityColour, tint } from "./gods.ts";

const css = (url: string | undefined) => (url ? `url("${url}")` : undefined);

/** How strongly the game's scene shows: much text, little scene. */
const SCENE = { idle: 0.9, run: 0.75, boss: 0.6, offer: 0.45, build: 0.45 };

/** The painted ground of a screen: our light, the game's scene on it when it is there, and a dark side for the text. */
export function Backdrop({ view, biome, god }: { view: "run" | "build" | "boss" | "offer" | "idle"; biome?: string; god?: string }) {
  const art = useArt();
  const scene = art.sprite(art.plan.backdrop(view, biome));
  const [light, dark] = tint(god) ?? ["rgb(var(--glow))", "rgb(var(--ground))"];
  return (
    <div data-clip className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 80% 32%, ${light} 0, ${dark} 52%, rgb(var(--ground)) 100%)` }} />
      {scene && <div className="absolute inset-0 bg-cover bg-top" style={{ backgroundImage: css(scene), opacity: SCENE[god ? "offer" : view] }} />}
      <div
        className="absolute inset-0"
        style={{ background: "linear-gradient(90deg, rgb(var(--ground) / 0.8) 0, rgb(var(--ground) / 0.45) 50%, transparent 80%)" }}
      />
      <div className="absolute inset-0" style={{ background: "linear-gradient(0deg, rgb(var(--ground) / 0.85) 12%, transparent 60%)" }} />
    </div>
  );
}

/**
 * A character, placed by the face: `x` and `y` are where the face goes, in percent of the box.
 * `height` is the figure's height in percent of the box.
 */
export function Figure({ who, x, y, height, className = "" }: { who: string | undefined; x: number; y: number; height: number; className?: string }) {
  const art = useArt();
  const picture = who ? art.portrait(who) : undefined;
  if (!who || !picture) return null;
  const [fx, fy] = picture.full ? (art.plan.faces[who] ?? [0.5, 0.18]) : [0.5, 0.2];
  // Never so small that its lower edge shows.
  const tall = Math.max(height, (100 - y) / (1 - fy));
  return (
    <div data-clip className={`absolute inset-0 overflow-hidden ${className}`}>
      <img
        alt=""
        src={picture.url}
        className={`absolute max-w-none ${picture.full ? "" : "fade-edges"}`}
        style={{
          height: `${tall}%`,
          left: `${x}%`,
          top: `${y - tall * fy}%`,
          transform: `translateX(${-fx * 100}%)`,
          filter: "drop-shadow(0 6px 14px #000a)",
        }}
      />
    </div>
  );
}

/** A boon in its frame. Until the game's picture is there: the god's colour, a letter and the rarity as a border. */
export function BoonIcon({
  icon,
  god,
  name,
  rarity,
  size,
  className = "",
}: {
  icon?: string;
  god?: string;
  name?: string;
  rarity?: string;
  size: number;
  className?: string;
}) {
  const art = useArt();
  const picture = art.icon(icon);
  const frame = art.sprite(art.plan.frame(rarity));
  const inner = size * art.plan.iconShare;
  return (
    <span data-icon className={`relative inline-flex shrink-0 items-center justify-center ${className}`} style={{ width: size, height: size }}>
      {picture ? (
        <>
          <img alt="" src={picture} className="absolute object-contain" style={{ width: inner, height: inner }} />
          {frame && <img alt="" src={frame} className="absolute inset-0 h-full w-full" />}
        </>
      ) : (
        <span
          className="glyph flex items-center justify-center"
          style={{
            width: size * 0.8,
            height: size * 0.8,
            background: `radial-gradient(circle at 40% 35%, ${tint(god)?.[0] ?? "rgb(var(--glow))"}, ${tint(god)?.[1] ?? "rgb(var(--ground))"})`,
            ["--rarity" as string]: rarityColour(rarity),
          }}
        >
          <b style={{ font: `500 ${Math.round(size * 0.42)}px/1 "Spectral SC", serif` }}>{(name ?? god ?? "?")[0]}</b>
        </span>
      )}
    </span>
  );
}

/** A plain picture of the game, or what we draw instead. It keeps its place while there is no picture, so nothing jumps later. */
export function Sprite({ name, size, instead = null, className = "" }: { name: string | undefined; size: number; instead?: ReactNode; className?: string }) {
  const url = useArt().sprite(name);
  if (!url)
    return name || instead ? (
      <span data-icon className={`inline-flex shrink-0 items-center justify-center ${className}`} style={{ width: size, height: size }}>
        {instead}
      </span>
    ) : null;
  return <img alt="" data-icon src={url} className={`inline-block shrink-0 object-contain ${className}`} style={{ width: size, height: size }} />;
}

/** The god's symbol, or a ring with the initial. */
export function Symbol({ god, size }: { god: string; size: number }) {
  const art = useArt();
  const url = art.sprite(art.plan.symbol(god));
  // The game's file has a wide soft glow around the mark, so it is drawn larger than its place.
  if (url)
    return (
      <span data-icon className="relative inline-block shrink-0" style={{ width: size, height: size }}>
        <img
          alt=""
          src={url}
          className="absolute max-w-none"
          style={{ width: size * art.plan.symbolScale, left: (size - size * art.plan.symbolScale) / 2, top: (size - size * art.plan.symbolScale) / 2 }}
        />
      </span>
    );
  return (
    <span
      data-icon
      className="inline-flex shrink-0 items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle, ${tint(god)?.[0] ?? "#888"}, transparent 70%)`,
        font: `500 ${Math.round(size * 0.6)}px/1 "Spectral SC", serif`,
      }}
    >
      {god[0]}
    </span>
  );
}

/** Style for a row on the game's panel of that rarity. */
export function useSlab(rarity: string | undefined): React.CSSProperties {
  const art = useArt();
  const url = art.sprite(art.plan.slab(rarity));
  return url
    ? ({ "--slab": css(url) } as React.CSSProperties)
    : { ["--slab" as string]: `linear-gradient(90deg, ${rarityColour(rarity)}33, #000c 30%, rgb(var(--panel)))` };
}
