import { lines } from "../logic/words.ts";
import { Picture } from "./picture.tsx";

/** "items/stats/ranged_damage.png" as "ranged damage", for a page without pictures. */
const nameOf = (path: string) => path.replace(/^.*\/|\.\w+$/g, "").replaceAll("_", " ");

/** The game's own words with its colours and little pictures. `most`: so many lines, the rest by scrolling. */
export function Words({ text, className = "", most }: { text: string; className?: string; most?: number }) {
  return (
    <div
      className={`words ${most ? "scroll shrink-0 [-webkit-box-orient:vertical] [display:-webkit-box]" : ""} ${className}`}
      style={{ WebkitLineClamp: most }}
    >
      {lines(text).map((line, i) => (
        <p key={i}>
          {line.map((piece, k) =>
            "text" in piece ? (
              <span key={k} className={piece.tone}>
                {piece.text}
              </span>
            ) : (
              <span key={k} data-over>
                <Picture path={piece.picture} className="inline h-[1.15em] w-[1.15em] align-[-0.2em]" instead={nameOf(piece.picture)} />
              </span>
            ),
          )}
        </p>
      ))}
    </div>
  );
}
