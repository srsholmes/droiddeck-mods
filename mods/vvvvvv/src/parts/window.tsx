import type { ReactNode } from "react";

/** An opening in the ship's wall: a bright edge, a deep rim, and what lies behind it. */
export const Window = ({ children, className = "", stars = false }: { children: ReactNode; className?: string; stars?: boolean }) => (
  <section className={`window ${className}`}>
    {stars && <Stars calm />}
    <div className="window-in">{children}</div>
  </section>
);

/** Stars going by in three depths, as behind the ship's windows. */
export const Stars = ({ calm = false }: { calm?: boolean }) => (
  <div className={`stars ${calm ? "stars-calm" : ""}`} data-clip aria-hidden>
    <i className="stars-far" />
    <i className="stars-mid" />
    <i className="stars-near" />
  </div>
);
