import type { Painting } from "../logic/painting.ts";
import { Backdrop } from "../parts/canvas.tsx";
import { RAIL_WIDTH } from "../parts/rail.tsx";

/** The world map itself comes in a later version. */
export function WorldScreen({ painting }: { painting?: Painting }) {
  return (
    <main className="absolute inset-0">
      <div data-clip className="absolute inset-0 overflow-hidden">
        <Backdrop painting={painting} className="scale-105 blur-[3px] brightness-75" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/60" />
      </div>
      <h1 className="absolute left-4 top-3 text-4xl font-bold leading-none">World map</h1>
      <div className="absolute inset-y-0 left-4 flex items-center justify-center" style={{ right: RAIL_WIDTH }}>
        <div className="window px-5 py-3 text-center">
          <b className="block text-2xl">Out in the open</b>
          <span className="text-lg text-muted">The painting comes back when you enter a place</span>
        </div>
      </div>
    </main>
  );
}
