import type { LinkState } from "@mods/kit";
import type { Hello } from "../logic/gear.ts";
import { hint, steps } from "../logic/steps.ts";

/** How far the connection has come, and what to do. */
export function WaitingScreen({ link, hello }: { link: LinkState; hello?: Hello }) {
  return (
    <section className="mt-auto flex flex-col gap-1.5">
      <h1 className="shade px-1 font-display text-[25px]">Vampire Survivors</h1>
      <div className="window px-3 py-2">
        <ol className="text-[17px] leading-[25px]">
          {steps(link, hello?.stage).map(({ text, state }) => (
            <li key={text} className={state === "later" ? "text-muted" : state === "now" ? "text-accent" : ""}>
              <i className={`lamp ${state === "done" ? "lamp-on" : state === "now" ? "lamp-now" : ""}`} /> {text}
            </li>
          ))}
        </ol>
        <p className="mt-1.5 text-[17px] leading-tight">{hint(link, hello?.stage, hello?.brake)}</p>
        {hello && (
          <p className="mt-1.5 text-[14px] leading-tight text-muted">
            {hello.game ? `Game: ${hello.game}, a known version.` : hello.stage >= 2 && UNKNOWN} Companion {hello.mod}.
            {hello.off.length > 0 && ` Not found: ${hello.off.join("; ")}.`}
          </p>
        )}
      </div>
    </section>
  );
}

export const UNKNOWN = "This version of the game has not been checked with the companion. It shows what it can find.";
