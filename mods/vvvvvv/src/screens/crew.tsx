import { CREW } from "../data/crew.ts";
import { css } from "../logic/colours.ts";
import { DARK, REAL } from "../parts/figures.tsx";
import { Sprite } from "../parts/sprite.tsx";
import { Window } from "../parts/window.tsx";

/** Who is aboard: each in a lit cabin; who is missing is a shape in a dark one. */
export const CrewScreen = ({ aboard }: { aboard: readonly boolean[] }) => (
  <main className="grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-[9px] p-[7px] portrait:grid-cols-2 portrait:grid-rows-3">
    {CREW.map(({ name, colour }, i) => {
      const here = aboard[i];
      return (
        <Window key={name} stars={!here}>
          <div
            className="flex h-full flex-col items-center justify-end pb-[7px]"
            style={
              here
                ? {
                    background: `radial-gradient(70% 60% at 50% 38%, ${css(colour, 0.42)}, transparent), linear-gradient(transparent 66%, ${css(colour, 0.5)} 66%, ${css(colour, 0.1)})`,
                  }
                : undefined
            }
          >
            <span data-icon className={here ? "" : "opacity-80"} style={here ? { filter: `drop-shadow(0 0 7px ${css(colour, 0.9)})` } : undefined}>
              <Sprite name={here ? "happy" : "sad"} colour={here ? colour : DARK} size={9 * REAL} lit={here} />
            </span>
            <h2 className="number t4 mt-[7px]" style={{ color: here ? css(colour) : undefined }}>
              {name}
            </h2>
            <p className="t4 text-muted">{i === 0 ? "that's you" : here ? "aboard" : "missing"}</p>
          </div>
        </Window>
      );
    })}
  </main>
);
