import type { ReactNode } from "react";
import { Footer, Quiet } from "../parts/footer.tsx";
import { Stage } from "../parts/stage.tsx";
import { Window } from "../parts/window.tsx";
import { change } from "../settings.ts";

/** The player's choice, and what this start could read. */
export function SetupScreen({ hints, mod, off, menu }: { hints: boolean; mod: string; off: string[]; menu: ReactNode }) {
  return (
    <Stage>
      <header className="flex">
        <Window>
          <h1 className="font-display text-[22px] leading-tight">Setup</h1>
        </Window>
      </header>
      <section className="window flex items-center gap-4 px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl">Hints</h2>
          <p className="mt-1 text-[18px] text-muted">
            Adds chests, exits, the whole room and last chances to the map, enemies' HP, weaknesses, steals and the best attack to fights, and who is closest to
            a spell.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={hints}
          aria-label="Hints"
          onClick={() => change({ hints: !hints })}
          className={`h-14 w-20 shrink-0 rounded-lg border-2 text-2xl ${hints ? "border-accent bg-accent/20 text-accent" : "border-[#e4e8f4] bg-black/30 text-muted"}`}
        >
          {hints ? "On" : "Off"}
        </button>
      </section>
      <Footer menu={menu}>
        <Quiet>
          Game part {mod}.{off.length > 0 && ` Not found in this game version: ${off.join("; ")}.`} The log is ff6-companion.log in the game's folder.
        </Quiet>
      </Footer>
    </Stage>
  );
}
