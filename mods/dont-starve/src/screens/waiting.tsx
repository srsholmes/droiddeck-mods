import type { LinkState } from "@mods/kit";
import { useLinkWords } from "@mods/ui";
import { usePicture } from "../art/library.ts";
import { Lettering } from "../parts/lettering.tsx";
import type { Hello } from "../protocol.ts";

/** Before there is anything to show: how far it got, in three steps, so one look tells what is missing. */
export function WaitingScreen({ link, hello }: { link: LinkState; hello: Hello | undefined }) {
  const logo = usePicture("fepanels", "panel_shield");
  const words = useLinkWords(link, "Don't Starve");
  const wrong = words?.kind === "busy" || words?.kind === "other-version";
  const steps = [
    { done: !!hello, text: hello ? `Mod in the game: ${hello.exporter}` : "Mod in the game: no word yet" },
    { done: !!hello?.game, text: hello?.game ? `Game version: ${hello.game}` : "Game version: not known yet" },
    { done: hello?.stage === "world", text: hello?.stage === "menu" ? "Load a world to begin" : "First look at your world" },
  ];
  return (
    <main className="flex h-full items-center justify-end gap-4 p-4 portrait:justify-center portrait:flex-col">
      {logo ? <img src={logo} alt="Don't Starve" className="hidden h-[210px] object-contain portrait:block" /> : null}
      <div className="plate flex min-w-0 max-w-[290px] flex-col gap-3 p-4 portrait:max-w-none">
        <Lettering text={wrong || !hello ? (words?.title ?? "Waiting for Don't Starve") : "Almost there"} size={48} colour="#ffd98c" />
        {wrong && <p className="inked text-[17px] font-bold text-[#ff9b7a]">{words.text}</p>}
        <ol className="inked flex flex-col gap-2 text-[17px] leading-tight">
          {steps.map((s, i) => (
            <li key={i} className={s.done ? "text-[#c5e394]" : "text-ink"}>
              <span className="mr-2 font-bold">{s.done ? "✓" : `${i + 1}.`}</span>
              {s.text}
            </li>
          ))}
        </ol>
        {!hello && (
          <p className="inked text-[15px] leading-snug text-muted">
            Start the game with this companion turned on. It may say at its start that a mod is switched on. That is this companion: tap "I understand".
          </p>
        )}
      </div>
    </main>
  );
}
