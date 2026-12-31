import type { ReactNode } from "react";
import { useArt } from "./art.tsx";

/** Deep water behind the game's frame of green brass. */
export function Frame({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`porthole relative min-h-0 min-w-0 ${className}`}>
      {children}
      <span className="frame" style={useArt("frame")} />
    </section>
  );
}
/** A sheet of old paper, for what is to be read. It scrolls by itself. */
export function Paper({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`paper relative min-h-0 min-w-0 ${className}`} style={useArt("paper")}>
      <div className="scroll fade h-full px-4 pb-6 pt-3">{children}</div>
    </section>
  );
}
