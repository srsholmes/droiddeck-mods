import { Stage } from "../parts/stage.tsx";

/** What is known so far, so that a silent page tells where it stopped. */
export function WaitingScreen({ title, text, steps }: { title: string; text: string; steps?: { log: boolean; loop: boolean; player: boolean } }) {
  return (
    <Stage place={1}>
      <main className="flex h-full flex-col justify-end gap-4 p-5">
        <div className="lift">
          <h1 className="text-[2.2rem] font-light leading-tight">{title}</h1>
          <p className="mt-1 max-w-[28rem] text-[1.1rem] text-ink/90">{text}</p>
        </div>
        {steps && (
          <ol className="glass flex flex-col gap-1 px-4 py-3 text-[1.05rem]">
            <Step on={steps.log}>The game's log</Step>
            <Step on={steps.loop}>Our questions to the game</Step>
            <Step on={steps.player}>The game's answers</Step>
          </ol>
        )}
      </main>
    </Stage>
  );
}

const Step = ({ on, children }: { on: boolean; children: React.ReactNode }) => (
  <li className={`flex items-center gap-3 ${on ? "" : "text-muted"}`}>
    <span className={`h-3 w-3 rounded-full ${on ? "bg-accent shadow-[0_0_10px_rgb(255_176_0/0.9)]" : "border-2 border-muted"}`} />
    <span className="flex-1">{children}</span>
    <span>{on ? "there" : "waiting"}</span>
  </li>
);
