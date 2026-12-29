import { PlacePicker } from "@mods/ui";
import { useEffect, useState, type ReactNode } from "react";
import { useLink } from "../companion.ts";
import { stillAbove } from "../logic/places.ts";
import { Frame } from "../parts/frame.tsx";
import { Lettering } from "../parts/lettering.tsx";
import type { Hello, Time } from "../protocol.ts";
import { change, places, useSettings } from "../settings.ts";

const LABELS = { clock: "Clock", meters: "Health, hunger, sanity" };

/** The hints switch, what shows where, and which versions talk to each other. */
export function SetupScreen({ hello, time }: { hello: Hello; time: Time }) {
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
          <Where hello={hello} time={time} />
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

function Where({ hello, time }: { hello: Hello; time: Time }) {
  const above = stillAbove(places.useHiddenAbove(), hello, time);
  return (
    <section className="mt-3 border-t border-[#6b4a2c]/60 pt-2">
      <Lettering text="Where to show it" size={38} />
      <p className="mb-2 text-[16px] leading-snug text-muted">Bottom hides it on the game’s screen while this page is connected.</p>
      <PlacePicker
        places={places}
        labels={LABELS}
        label="text-[18px]"
        button={(on) =>
          `plank border-2 border-black text-[16px] font-bold ${on ? "text-[#fff3d6] brightness-[1.45] saturate-[1.15]" : "text-[#c9b48c] brightness-[0.8]"}`
        }
      />
      {above.length > 0 && <Still key={above.join()} text={above.map((part) => LABELS[part]).join(", ")} />}
    </section>
  );
}

/** Said only after a moment: the game needs one to do it. */
function Still({ text }: { text: string }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 2000);
    return () => clearTimeout(timer);
  }, []);
  return late && <p className="mt-2 text-[16px] text-accent">The game still shows this on top too: {text}.</p>;
}
