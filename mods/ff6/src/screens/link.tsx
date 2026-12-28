import type { LinkState } from "@mods/kit";
import { hint, steps } from "../logic/steps.ts";
import { Hand, Sprite } from "../ui/sprite.tsx";
import { Stage } from "../ui/stage.tsx";

/** Before a save is loaded, and when reading stopped: how far the connection has come. */
export function LinkScreen({ link, hello }: { link: LinkState; hello?: { mod: string; stage: number; off: string[]; brake?: boolean; stopped?: boolean } }) {
  return (
    <Stage>
      <header className="grid h-28 shrink-0 place-items-center">
        <h1 className="shade text-center font-display text-[30px] leading-tight">
          <Sprite
            bundle="common_title"
            file="TitleLogoImage_EN"
            alt="Final Fantasy VI"
            className="h-28 w-auto [image-rendering:auto] drop-shadow-[0_0_14px_rgb(255_170_110/0.7)]"
          />
          <span className="[img+&]:hidden">Final Fantasy VI</span>
        </h1>
      </header>
      <ol className="window mx-auto flex w-full max-w-md flex-col gap-1.5 px-4 py-3">
        {steps(link, hello?.stage).map((s) => (
          <li key={s.text} className={`flex h-7 items-center gap-2 text-[19px] ${s.state === "later" ? "text-muted opacity-70" : ""}`}>
            <span className="grid h-8 w-8 shrink-0 place-items-center text-accent">
              {s.state === "done" ? "✓" : s.state === "now" ? <Hand className="h-8 w-8" /> : ""}
            </span>
            {s.text}
          </li>
        ))}
      </ol>
      <footer className="shade text-center">
        <p className="text-[19px] text-accent">{hint(link, hello?.stage, hello)}</p>
        {hello && (
          <p className="text-[15px] text-muted">
            Game part {hello.mod}
            {hello.off.length > 0 && `. Not found in this game version: ${hello.off.join("; ")}`}
          </p>
        )}
      </footer>
    </Stage>
  );
}
