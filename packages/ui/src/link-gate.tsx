import type { LinkState } from "@mods/kit";
import type { ReactNode } from "react";
import { Notice } from "./notice.tsx";

/** Shows the connection's own screens until the game is talking, and marks old data when it stops. */
export function LinkGate({ link, game, children }: { link: LinkState; game: string; children: ReactNode }) {
  if (link === "port_busy") return <Notice title="Another app is using this companion's port" text={`Close other companion apps, then restart ${game}.`} />;
  if (link === "waiting") return <Notice title={`Waiting for ${game}`} text="Start the game with this companion turned on." />;
  return (
    <div className="relative h-full">
      {children}
      {link === "stale" && <p className="absolute inset-x-0 bottom-0 bg-danger p-1 text-center">The game has stopped sending. This may be old.</p>}
    </div>
  );
}
