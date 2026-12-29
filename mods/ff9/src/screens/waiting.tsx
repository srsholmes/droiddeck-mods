import type { LinkState } from "@mods/kit";
import { linkWords, Notice, useLinkWords } from "@mods/ui";
import { usePicture } from "../art/index.tsx";
import { lastStart, stage, type Found } from "../logic/setup.ts";
import { Backdrop, Glove, Stone } from "../parts/index.tsx";

const REACHED = ["", "The mod's loader ran", "The mod loaded, then stopped", "The mod loaded but did not reach DroidDeck", "The game sent data"];

const GAME = "Final Fantasy IX";
const HOW = { start: "Press Play in Memoria's launcher.", log: "DroidDeckCompanion/companion/companion.log" };

/** Before the game speaks: a painting, or the one step that is missing. */
export function WaitingScreen({ link, found }: { link: LinkState; found: Found | null }) {
  const logo = usePicture("logo.png");
  // connected without a hello yet is still waiting
  const words = useLinkWords(link, GAME, HOW) ?? linkWords("waiting", GAME, HOW)!;
  const now = stage(found);
  if (words.kind === "busy" || words.kind === "other-version") return <Notice title={words.title} text={words.text} />;
  if (now.kind === "tick")
    return (
      <Steps
        title="Turn it on once"
        text="Memoria has this companion switched off."
        steps={["Open the FF9 launcher", "Open Mod Manager", "Tick DroidDeck Companion", "Press Play"]}
        here={2}
      />
    );
  if (now.kind === "unpatched")
    return (
      <Steps
        title="Memoria is off"
        text="Steam put the original game files back."
        steps={["Close the game", "Run Memoria's patcher again", "Start the game"]}
        here={1}
      />
    );
  if (now.kind === "no-memoria")
    return (
      <Steps
        title="Memoria is missing"
        text="This companion runs inside the Memoria mod."
        steps={["Install Memoria", "Open the FF9 launcher", "Press Play"]}
        here={0}
      />
    );

  const last = lastStart(found?.log ?? null);
  return (
    <main className="relative isolate flex h-full flex-col justify-between p-5">
      <Backdrop who={0} dim={0.15} position="60% 20%" />
      {logo ? <img src={logo} alt={GAME} className="w-4/5 max-w-[400px]" /> : <h1 className="shade font-display text-[42px] leading-none">{GAME}</h1>}
      <div className="shade">
        <p className="font-display text-[30px] leading-tight">{words.title}</p>
        <p className="text-[21px]">{words.text}</p>
        {last && last.reached > 0 && (
          <p className="mt-1 text-[18px] font-medium text-muted">
            Last start, {last.at.slice(0, 16)}: {REACHED[last.reached]}.
          </p>
        )}
        {last?.problem && (
          <p className="mt-1 line-clamp-3 break-words first-letter:uppercase text-[17px] font-medium text-[#ffb9a4]" data-clip>
            {last.problem}
          </p>
        )}
      </div>
    </main>
  );
}

function Steps({ title, text, steps, here }: { title: string; text: string; steps: string[]; here: number }) {
  return (
    <main className="relative isolate flex h-full flex-col gap-2 p-4">
      <Backdrop who={4} dim={0.45} />
      <h1 className="shade font-display text-[38px] leading-none">{title}</h1>
      <p className="shade text-[21px]">{text}</p>
      <ol className="mt-1 flex flex-col gap-2">
        {steps.map((step, i) => (
          <li key={step} style={{ marginLeft: `${i * 5}%`, width: "76%" }}>
            <Stone hero={i === here}>
              {i === here && <Glove className="-right-10 top-1/2 -translate-y-1/2 -scale-x-100" />}
              <p className="flex items-center gap-4 px-5 py-2.5 text-[21px]">
                <span className="font-display text-[27px] text-accent">{i + 1}</span>
                {step}
              </p>
            </Stone>
          </li>
        ))}
      </ol>
      <p className="shade mt-auto text-[18px] font-medium text-muted">This page moves on by itself.</p>
    </main>
  );
}
