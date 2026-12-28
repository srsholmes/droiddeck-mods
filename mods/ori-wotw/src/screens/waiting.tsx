import type { Words } from "../logic/words.ts";
import type { Art } from "../art/use-art.ts";
import { Icon } from "../parts/icon.tsx";

export function WaitingScreen({ art, words, onSetup }: { art: Art; words: Words; onSetup: (() => void) | undefined }) {
  return (
    <main className="absolute inset-0 grid place-content-center justify-items-center gap-4 p-8 text-center">
      <div className="relative mb-4 h-[84px] w-[84px]">
        <div className="marker !left-[10px] !top-[10px]" />
        <Icon art={art} texture="worldMapPlayerMarker" glyph="ori" className="relative h-[84px] w-[84px]" />
      </div>
      <h1 className="name shade">{words.title}</h1>
      <p className="shade max-w-[380px] text-[18px] leading-snug text-muted">{words.text}</p>
      {onSetup && (
        <button type="button" onClick={onSetup} className="shade min-h-touch px-4 font-extrabold text-accent">
          Setup
        </button>
      )}
    </main>
  );
}
