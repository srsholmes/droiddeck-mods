import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { Pic } from "../art/pictures.tsx";
import type { Line } from "../logic/line.ts";
import { Diamond, Geo, Quill } from "./ornaments.tsx";

/** One line over the dark lower edge of the map: what just happened, where the shade is, or a tip. The map never changes its size for it. */
export function LineUnderMap({ line, onClick }: { line: Line | undefined; onClick: (line: Line) => void }) {
  return (
    <div role="status" className="pointer-events-none absolute inset-x-0 bottom-0 flex h-11 justify-center">
      {line && <Row key={`${line.kind} ${line.name}`} line={line} onClick={() => onClick(line)} />}
    </div>
  );
}

function Row({ line, onClick }: { line: Line; onClick: () => void }) {
  const { ref, step } = useFit();
  return (
    <button
      type="button"
      disabled={!line.to}
      onClick={onClick}
      className={`line-in flex h-11 min-w-[280px] max-w-[520px] items-center justify-center gap-2.5 px-4 ${line.to ? "pointer-events-auto" : ""} ${line.kind === "tip" ? "text-accent" : "text-ink"}`}
      style={{ background: "radial-gradient(closest-side, rgb(var(--ground) / .9), rgb(var(--ground) / .72) 55%, transparent)" }}
    >
      {line.pic && (
        <span className={`grid shrink-0 place-items-center ${line.kind === "news" ? "halo" : ""}`}>
          <Pic name={line.pic} size={line.kind === "act" ? 30 : 36}>
            {line.kind === "act" ? <Quill size={26} /> : <Diamond />}
          </Pic>
        </span>
      )}
      <span ref={ref} className={`min-w-0 truncate ${step > 1 ? "text-[17px]" : "text-xl"}`}>
        {line.before && step === 0 && <span className="text-muted">{line.before} </span>}
        {line.name}
      </span>
      {line.geo !== undefined && (
        <span className="flex shrink-0 items-center gap-1 font-display text-[21px] tabular-nums" aria-label={`${line.geo} Geo`}>
          <Pic name="ui:geo" size={20}>
            <Geo size={18} />
          </Pic>
          {line.geo.toLocaleString("en")}
        </span>
      )}
      {line.after && (
        <span className="shrink-0 whitespace-nowrap font-display text-[21px] tabular-nums text-accent">
          {line.after.split(" of ").map((part, i) => (
            <Fragment key={i}>
              {i > 0 && <span className="font-body text-xl"> of </span>}
              {part}
            </Fragment>
          ))}
        </span>
      )}
      {line.to === "undo" && <span className="shrink-0 underline underline-offset-4">Undo</span>}
      {line.to && line.to !== "undo" && (
        <svg aria-hidden viewBox="0 0 10 16" className="h-4 w-2.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M2 2l6 6-6 6" />
        </svg>
      )}
    </button>
  );
}

/** Too long: first our own words go, then the letters get smaller, then the name is cut. A number never is. */
function useFit() {
  const ref = useRef<HTMLSpanElement>(null);
  const [step, setStep] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && step < 2 && el.scrollWidth > el.clientWidth + 1) setStep(step + 1);
  }, [step]);
  return { ref, step };
}
