import { type ReactNode, useMemo } from "react";
import { lightOf } from "../data/areas.ts";

/** Night blue with the area's own painted map far behind it, out of focus; its light falls from above. */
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
        {far && <div className={soft ? "far far-soft" : "far"} style={{ backgroundImage: far }} />}
        <div className="dusk" />
        <div className="motes" />
      </div>
      {children}
    </div>
  );
}
