import type { ReactNode } from "react";
import { useGallery } from "./pics.tsx";

/** The game's own paper card, with its inked edge. The lists lie on it. */
export function Paper({ children, className = "" }: { children: ReactNode; className?: string }) {
  const card = useGallery().url("areaselect/card");
  return (
    <section
      className={`paper ${className}`}
      style={
        card
          ? {
              backgroundImage: `linear-gradient(rgb(255 250 240 / 0.12), rgb(120 80 40 / 0.16)), url("${card}")`,
              backgroundSize: "100% 100%, 108% 126%",
              backgroundPosition: "0 0, 50% 0",
            }
          : undefined
      }
    >
      {children}
    </section>
  );
}

/** A calm message, low so the painting stays free: waiting, the menu, something is wrong. alone: no tabs below it. */
export function Note({ title, alone = false, children }: { title: string; alone?: boolean; children?: ReactNode }) {
  return (
    <div className={`grid h-full items-end justify-items-center p-4 ${alone ? "" : "pb-[70px]"}`}>
      <Paper className="max-w-[440px] px-7 py-4 text-center">
        <h1 className="font-display text-[27px] leading-tight">{title}</h1>
        <div className="mt-1.5 text-[18px] text-paper-muted">{children}</div>
      </Paper>
    </div>
  );
}
