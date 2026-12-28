import type { Step } from "../logic/progress.ts";
import type { Painting } from "../logic/painting.ts";
import { Backdrop } from "../parts/canvas.tsx";
import { HintsSwitch } from "../parts/hints.tsx";
import { HAND_WIDTH } from "../parts/rail.tsx";

/** How far this start got, for finding out what broke. */
export function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol className="space-y-1 text-[17px] leading-tight">
      {steps.map((s) => (
        <li key={s.label} className="flex items-baseline gap-2">
          <b
            className={`w-[58px] shrink-0 text-right text-[15px] ${s.state === "done" ? "text-[#8ff0a8]" : s.state === "failed" ? "text-danger" : s.state === "now" ? "text-accent" : "text-muted"}`}
          >
            {s.state === "done" ? "OK" : s.state === "failed" ? "Failed" : s.state === "now" ? "Waiting" : "Later"}
          </b>
          <span className={s.state === "later" ? "text-muted" : ""}>
            {s.label}
            {s.note && <span className="text-[15px] text-muted"> · {s.note}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function SetupScreen({ steps, painting }: { steps: Step[]; painting?: Painting }) {
  return (
    <main className="absolute inset-0">
      <div data-clip className="absolute inset-0 overflow-hidden">
        <Backdrop painting={painting} className="scale-105 blur-sm brightness-50" />
      </div>
      <div className="absolute inset-y-0 left-3 flex items-center" style={{ right: HAND_WIDTH }}>
        <div className="window max-h-full w-full overflow-y-auto px-4 py-3">
          <HintsSwitch />
          <h2 className="mb-1.5 mt-2.5 border-t border-white/30 pt-2.5 text-xl font-bold leading-none">How far it got</h2>
          <Steps steps={steps} />
          <p className="mt-2.5 text-[15px] leading-tight text-muted">The game side writes the same to ff7-companion.log in ff7/workingdir.</p>
        </div>
      </div>
    </main>
  );
}
