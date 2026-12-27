import type { ReactNode } from "react";
import type { Painting } from "../logic/painting.ts";
import type { Step } from "../logic/progress.ts";
import { Backdrop } from "../parts/canvas.tsx";
import { Steps } from "./status.tsx";

/** Waiting, not supported, no save loaded: the game's name over the last place seen. */
export function TitleScreen({ title, text, steps, painting, kept }: { title: string; text: ReactNode; steps?: Step[]; painting?: Painting; kept?: string }) {
  return (
    <main className="absolute inset-0">
      <div data-clip className="absolute inset-0 overflow-hidden">
        <Backdrop painting={painting} url={kept} />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent via-40% to-black/70" />
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-between p-5">
        <h1 className="text-center font-display text-[40px] font-medium leading-none tracking-wide">FINAL FANTASY VII</h1>
        <div className="window max-h-[82%] w-full max-w-[450px] overflow-y-auto px-5 py-3">
          <b className="block text-center text-2xl leading-tight">{title}</b>
          <p className="text-center text-lg leading-tight text-muted">{text}</p>
          {steps && (
            <div className="mt-2.5 border-t border-white/30 pt-2.5">
              <Steps steps={steps} />
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
