import type { ReactNode } from "react";
import type { Me, World } from "../protocol.ts";
import { Backdrop } from "./backdrop.tsx";

/** A screen in front of the place the player is in. */
export const Scene = ({ me, world, dim, children }: { me?: Me | undefined; world?: World | undefined; dim: number; children: ReactNode }) => (
  <div className="relative h-full">
    <Backdrop me={me} world={world} dim={dim} />
    <div className="relative h-full">{children}</div>
  </div>
);
