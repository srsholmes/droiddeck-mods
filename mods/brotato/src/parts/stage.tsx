import type { ReactNode } from "react";
import { PAINTING, usePicture } from "../art/art.ts";

/** The painting of the game's title screen, dark and out of the way, with the page on it. */
export function Stage({ children }: { children: ReactNode }) {
  return (
    <div className="relative h-full overflow-hidden">
      <div className="stage" aria-hidden>
        <Layer path={PAINTING.back} className="stage-back" />
        <Layer path={PAINTING.mist} className="stage-mist" />
        <Layer path={PAINTING.light} className="stage-light" />
        <i className="stage-edge" />
      </div>
      <div className="relative h-full">{children}</div>
    </div>
  );
}

function Layer({ path, className }: { path: string; className: string }) {
  const url = usePicture(path);
  return url ? <i className={className} style={{ backgroundImage: `url(${url})` }} /> : null;
}
