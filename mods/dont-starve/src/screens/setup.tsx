import type { ReactNode } from "react";
import { useLink } from "../companion.ts";
import { Frame } from "../parts/frame.tsx";
import { Lettering } from "../parts/lettering.tsx";
import type { Hello } from "../protocol.ts";
import { change, useSettings } from "../settings.ts";

/** The hints switch, and which versions talk to each other. */
export function SetupScreen({ hello }: { hello: Hello }) {
  const { hints } = useSettings();
  const link = useLink();
  return (
    <main className="flex h-full min-h-0 flex-col gap-1 px-3 pt-2">
      <Lettering text="Setup" size={50} colour="#ffd98c" />
      <Frame className="min-h-0 flex-1" width={16}>
        <div className="h-full overflow-y-auto px-1">
          <button
            type="button"
            role="switch"
            aria-checked={hints}
            aria-label="Hints"
            onClick={() => change({ hints: !hints })}
            className="flex min-h-touch w-full items-center justify-between"
          >
            <Lettering text="Hints" size={38} />
            <span className={`flex h-8 w-16 items-center rounded-full border-2 border-black px-1 ${hints ? "justify-end bg-accent" : "bg-ground"}`}>
              <i className={`h-5 w-5 rounded-full ${hints ? "bg-ink" : "bg-muted/60"}`} />
            </span>
          </button>
          <p className="text-[16px] leading-snug text-muted">
            The one thing to deal with next, how long your food and the season last, what to pack for the next season, and what to cook.
          </p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-[#6b4a2c]/60 pt-3 text-[16px] leading-tight">
            <Fact name="Link">{link === "stale" ? "no signal" : "connected"}</Fact>
            <Fact name="Game">{hello.game ?? "unknown version"}</Fact>
            <Fact name="Mod in the game">{hello.exporter}</Fact>
            {hello.dlc && <Fact name="Expansion">switched on</Fact>}
            <Fact name="Log">Documents/Klei/DoNotStarve/log.txt</Fact>
          </dl>
        </div>
      </Frame>
    </main>
  );
}

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <>
    <dt className="text-muted">{name}</dt>
    <dd className="[overflow-wrap:anywhere]">{children}</dd>
  </>
);
