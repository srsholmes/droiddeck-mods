import type { TopicData } from "@mods/kit";
import { useArtState, Window } from "../parts/art.tsx";
import { Painting } from "../parts/painting.tsx";
import { change, useSettings } from "../parts/settings.ts";
import type { protocol } from "../protocol.ts";

type Data<K extends "steps" | "art" | "hello"> = TopicData<typeof protocol, K> | undefined;

const STEPS = [
  ["attached", "Game found"],
  ["build", "Version known"],
  ["save", "Party and save"],
  ["screen", "Which screen"],
  ["battle", "Battle"],
] as const;
const MARK = { waiting: ["…", "Not yet", "text-muted"], ok: ["✓", "Works", "text-[rgb(var(--green))]"], failed: ["!", "Failed", "text-danger"] } as const;

/** How far the reading got, in the order it happens, and the settings. The same lines are in CTDS/CTDS.log. */
export function SetupScreen({ steps, art, hello }: { steps: Data<"steps">; art: Data<"art">; hello: Data<"hello"> }) {
  const loading = useArtState();
  const settings = useSettings();
  const pictures = art?.state === "failed" ? "failed" : loading;
  const rows = [...STEPS.map(([key, words]) => [words, steps?.[key] ?? "waiting"] as const), ["Names and pictures", pictures] as const];
  return (
    <main className="absolute inset-0 flex flex-col gap-2 p-3">
      <Painting name="camp" shade="#080d16b0" />
      <Window className="scroll relative min-h-0 flex-1 px-2">
        <ul>
          {rows.map(([words, state]) => {
            const [mark, say, colour] = MARK[state];
            return (
              <li key={words} className="flex min-h-[30px] items-center gap-3 border-b border-white/10">
                <span className={`w-4 text-center ${colour}`}>{mark}</span>
                <span className="flex-1">{words}</span>
                <span className={`text-[17px] ${colour}`}>
                  {art?.state === "copying" && state === "waiting" && words.startsWith("Names") ? "Copying" : say}
                </span>
              </li>
            );
          })}
        </ul>
        {steps?.note && <p className="pt-1 text-[17px] leading-[20px] text-danger">Why: {steps.note}.</p>}
        <p className="soft pt-1 text-[17px] leading-[20px]">
          {steps?.calls === undefined ? "The game is only read, never changed." : `${steps.calls} reads a second, slowest ${steps.slowest ?? 0} ms.`} Log:
          CTDS/CTDS.log
          {hello && `, version ${hello.exporter}`}
        </p>
      </Window>
      <Window className="flex shrink-0 items-center gap-3 px-2 py-0.5">
        <p className="min-w-0 flex-1 text-[17px] leading-[19px]">
          <b className="block text-[21px] leading-[24px]">Hints</b>
          <span className="soft">
            Add weaknesses, the best tech and tips to fights; chests, closing places and where to go to Journey; techs to come to Party.
          </span>
        </p>
        <button
          type="button"
          role="switch"
          aria-checked={settings.hints}
          aria-label="Hints"
          onClick={() => change({ hints: !settings.hints })}
          className={`h-12 w-16 shrink-0 border-2 text-[21px] ${settings.hints ? "border-[rgb(var(--green))] text-[rgb(var(--green))]" : "border-[#8d9aa6]"}`}
        >
          {settings.hints ? "On" : "Off"}
        </button>
      </Window>
      {settings.hints && (
        <div className="relative flex gap-2">
          <Switch on={settings.health} onTap={() => change({ health: !settings.health })}>
            Always show enemy HP
          </Switch>
          <Switch on={settings.ahead} onTap={() => change({ ahead: !settings.ahead })}>
            Always say where to go next
          </Switch>
        </div>
      )}
    </main>
  );
}

function Switch({ on, onTap, children }: { on: boolean; onTap: () => void; children: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onTap}
      className={`window flex min-h-[58px] flex-1 items-center gap-2 px-2 text-left text-[18px] leading-[20px] ${on ? "lit" : ""}`}
    >
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center border-2 ${on ? "border-[rgb(var(--green))] text-[rgb(var(--green))]" : "border-[#8d9aa6]"}`}
      >
        {on && "✓"}
      </span>
      {children}
    </button>
  );
}
