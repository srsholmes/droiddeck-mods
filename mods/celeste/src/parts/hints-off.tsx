import { change } from "../settings.ts";

/** The same words whether or not there is more to find, so that they give nothing away. */
export const HintsOff = () => (
  <button type="button" onClick={() => change({ hints: true })} className="min-h-touch text-[16px] text-paper-muted">
    Hints are off. <span className="underline underline-offset-2">Turn on</span>
  </button>
);
