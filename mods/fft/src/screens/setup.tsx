import type { ReactNode } from "react";
import { useArt } from "../parts/art.tsx";
import type { Steps } from "../protocol.ts";

const STEPS = [
  ["attached", "Game found and opened"],
  ["build", "Game version known"],
  ["party", "Your characters read"],
  ["battle", "A battle read"],
] as const;
const MARK = { waiting: ["…", "Not yet", ""], ok: ["✓", "Works", "text-[#3f5f22]"], failed: ["!", "Failed", "text-[#8e2a1e]"] } as const;

/** How far the link got, in the order it happens. The lines of the helper are in FFTDS/FFTDS.log too. */
export function SetupScreen({ connected, steps, version }: { connected: boolean; steps: Steps | undefined; version: string | undefined }) {
  const art = useArt();
  return (
    <main className="h-full py-2 pl-4 pr-3 portrait:px-3">
      <div className="paper paper-tall scroll h-full px-3 py-2">
        <h1 className="title text-[28px] leading-[34px]">Link check</h1>
        <ul>
          <Step state={connected ? "ok" : "waiting"}>Companion started</Step>
          {STEPS.map(([key, words]) => (
            <Step key={key} state={steps?.[key] ?? "waiting"}>
              {words}
            </Step>
          ))}
          <Step state={art.steps.names}>Names from your game</Step>
          <Step state={art.steps.faces}>Portraits from your game</Step>
        </ul>
        {[steps?.note, art.why].map(
          (why) =>
            why && (
              <p key={why} className="mt-2 leading-[20px]">
                <b className="font-extrabold">Why:</b> {why}
              </p>
            ),
        )}
        <h2 className="title mt-3 text-[20px]">Good to know</h2>
        <p className="mt-0.5 text-[16px] leading-[19px]">
          Percentages are how often a plain attack is not evaded from that side, before the weapon’s own odds. “Best match” is the best pair of star signs, then
          the lowest health. It knows nothing of distance or height.
        </p>
        <p className="mt-2 text-[16px] leading-[19px]">
          The game is only read, never changed.
          {steps?.calls !== undefined && ` ${steps.calls} reads and ${steps.kb ?? 0} KB a second, slowest ${steps.slowest ?? 0} ms.`} Log: FFTDS/FFTDS.log
          {version && `, version ${version}`}
        </p>
      </div>
    </main>
  );
}

function Step({ state, children }: { state: keyof typeof MARK; children: ReactNode }) {
  const [mark, say, colour] = MARK[state];
  return (
    <li className="flex min-h-[31px] items-center gap-2.5 border-b border-[#6b4a2440]">
      <span aria-hidden className={`w-5 text-center font-extrabold ${colour}`}>
        {mark}
      </span>
      <span className="flex-1 font-bold">{children}</span>
      <span className={`font-bold ${colour}`}>{say}</span>
    </li>
  );
}
