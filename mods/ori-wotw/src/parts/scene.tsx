import type { ReactNode } from "react";
import type { Art } from "../art/use-art.ts";
import { areas } from "../data/areas.ts";

/** Night blue with the area's own painting far behind it, out of focus; its light falls from above. */
export function Scene({ art, area, soft, children }: { art: Art; area?: number | undefined; soft?: boolean; children?: ReactNode }) {
  const place = area === undefined ? undefined : areas[area];
  const painting = place && art.url(place.painting);
  return (
    <div className="scene" style={{ "--light": place?.light ?? "#4f8fd0" } as React.CSSProperties}>
      <div className="absolute inset-0 overflow-hidden" data-clip>
        {painting && <div className={soft ? "far far-soft" : "far"} style={{ backgroundImage: `url(${painting})` }} />}
        <div className="dusk" />
        <div className="motes" />
      </div>
      {children}
    </div>
  );
}
