import type { CSSProperties, ReactNode } from "react";
import { usePicture } from "../art/library.ts";

/** The game's carved walnut frame around something. Without the picture: a drawn wooden edge. */
export function Frame({ children, className = "", width = 14 }: { children: ReactNode; className?: string; width?: number }) {
  const url = usePicture("hud", "inventory_bg_single");
  const style: CSSProperties = url
    ? {
        border: `${width}px solid transparent`,
        borderImage: `url(${url}) 27 / ${width}px / 3px stretch`,
        background: "linear-gradient(rgb(48 35 24), rgb(32 23 16)) padding-box",
        boxShadow: "inset 0 0 26px rgb(0 0 0 / 0.65)",
      }
    : { border: `${Math.round(width / 2)}px solid rgb(84 57 34)`, padding: Math.round(width / 2), background: "rgb(30 21 15 / 0.92)", borderRadius: 6 };
  return (
    <div className={`relative ${className}`} style={{ filter: "drop-shadow(0 4px 8px rgb(0 0 0 / 0.7))", ...style }}>
      {children}
    </div>
  );
}

/** The game's black panel with thorns and a thin bone line. */
export function Thorns({ children, className = "" }: { children: ReactNode; className?: string }) {
  const url = usePicture("globalpanels", "small_dialog");
  const style: CSSProperties = url
    ? { backgroundImage: `url(${url})`, backgroundSize: "100% 100%" }
    : { background: "rgb(8 6 5 / 0.92)", border: "2px solid rgb(150 128 92)", borderRadius: 10 };
  return (
    <div className={`relative ${className}`} style={{ filter: "drop-shadow(0 4px 8px rgb(0 0 0 / 0.6))", ...style }}>
      {children}
    </div>
  );
}
