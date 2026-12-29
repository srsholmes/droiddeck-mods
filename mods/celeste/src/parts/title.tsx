import type { ReactNode } from "react";
import { useGameFile } from "../companion.ts";
import { useGallery } from "./pics.tsx";
import { Sky } from "./sky.tsx";

/** Behind the menu and the waiting page: the game's own cover painting. */
export function Title({ children }: { children: ReactNode }) {
  const cover = useGameFile("Content/Graphics/SplashScreen.png");
  const open = useGallery().open;
  return (
    <div className="relative h-full overflow-hidden">
      <Sky dim={0} />
      {open && (
        <div
          aria-hidden
          className="absolute inset-0 bg-cover bg-[position:52%_30%]"
          style={{ backgroundImage: `linear-gradient(rgb(12 10 34 / 0.05) 30%, rgb(12 10 34 / 0.75)), url("${cover}")` }}
        />
      )}
      <div className="absolute inset-0">{children}</div>
    </div>
  );
}
