import { SilenceNote } from "@mods/ui";

/** Over the dimmed last screen while the game sends nothing. */
export function Silence() {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65">
      <div className="window px-5 py-3 text-center">
        <SilenceNote link="stale" className="text-2xl font-bold" />
        <span className="text-lg text-muted">What you see may be old</span>
      </div>
    </div>
  );
}
