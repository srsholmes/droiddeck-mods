import type { LinkState, TopicData } from "@mods/kit";
import type { ReactNode } from "react";
import { Stage } from "../parts/stage.tsx";
import type { protocol } from "../protocol.ts";

interface Props {
  title: string;
  text: string;
  /** For the note that the game went quiet. */
  link?: LinkState;
  steps?: TopicData<typeof protocol, "steps">;
}

/** What is known so far, so that a silent page tells where it stopped. */
export function WaitingScreen({ title, text, link, steps }: Props) {
  return (
    <Stage link={link}>
      <main className="flex h-full flex-col justify-end gap-4 p-5">
        <div className="lift">
          <h1 className="text-[2.3rem] leading-tight">{title}</h1>
          <p className="mt-1 max-w-[28rem] text-[1.15rem]">{text}</p>
        </div>
        {steps && (
          <ol className="well flex flex-col gap-1 px-4 py-3 text-[1.1rem]">
            <Step is={steps.attached}>The game</Step>
            <Step is={steps.level}>The level</Step>
            <Step is={steps.player}>Health and ammo</Step>
          </ol>
        )}
      </main>
    </Stage>
  );
}

const WORDS = { ok: "there", waiting: "waiting", failed: "not read" };
const Step = ({ is, children }: { is: keyof typeof WORDS; children: ReactNode }) => (
  <li className={`flex items-center gap-3 ${is === "ok" ? "" : "text-muted"}`}>
    <span className={`h-3 w-3 rounded-full ${is === "ok" ? "bg-accent shadow-[0_0_10px_rgb(255_170_48/0.9)]" : "border-2 border-muted"}`} />
    <span className="flex-1">{children}</span>
    <span>{WORDS[is]}</span>
  </li>
);
