import type { LinkState } from "@mods/kit";
import { SilenceNote } from "@mods/ui";
import type { ReactNode } from "react";

/** Dims the last screen while the game is silent, and says for how long. */
export function Silence({ link, children }: { link: LinkState; children: ReactNode }) {
  return (
    <div className="relative h-full">
      <div className={`flex h-full flex-col ${link === "stale" ? "opacity-40" : ""}`}>{children}</div>
      <div className="pointer-events-none absolute inset-x-0 top-[42%] z-20 grid place-items-center">
        <SilenceNote link={link} className="bone px-6 py-3 text-[25px] font-extrabold" />
      </div>
    </div>
  );
}
