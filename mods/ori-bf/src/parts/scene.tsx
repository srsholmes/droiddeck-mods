import { type ReactNode, useMemo } from "react";
import { lightOf } from "../data/areas.ts";
import { Forest } from "./forest.tsx";

/** Night blue. Behind the map the area's own painting, out of focus; behind the other pages (`soft`) a wood in its light. */
export function Scene({ painting, area, soft, children }: { painting?: HTMLCanvasElement | undefined; area?: string; soft?: boolean; children?: ReactNode }) {
  // A thumbnail is enough: it is blurred until no room can be made out.
  const far = useMemo(() => {
    if (!painting) return undefined;
    const small = document.createElement("canvas");
    [small.width, small.height] = [256, Math.round((256 * painting.height) / painting.width)];
    small.getContext("2d")!.drawImage(painting, 0, 0, small.width, small.height);
    return `url(${small.toDataURL()})`;
  }, [painting]);
  return (
    <div className="scene" style={{ "--light": lightOf(area) } as React.CSSProperties}>
      <div className="absolute inset-0 overflow-hidden" data-clip>
        {soft ? <Forest /> : far && <div className="far" style={{ backgroundImage: far }} />}
        <div className="dusk" />
        <div className="motes" />
      </div>
      {children}
    </div>
  );
}
