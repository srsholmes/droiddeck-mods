import { usePicture } from "../game/hooks.ts";

/** One of the game's pictures with crisp pixels. Draws nothing until it is there. */
export function Sprite({ bundle, file, className = "", alt = "" }: { bundle?: string; file?: string; className?: string; alt?: string }) {
  const url = usePicture(bundle, file);
  return url ? <img src={url} alt={alt} draggable={false} className={`pixel ${className}`} /> : null;
}

/** A character's portrait in a small frame; the first letter of the name when there is no picture. */
export function Face({ id, name, className = "" }: { id: number; name?: string; className?: string }) {
  const url = usePicture(`fa_ff6_p${String(id).padStart(3, "0")}`, "Default_00");
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded border-2 border-[#e4e8f4] bg-[#15133f] font-display text-xl shadow-[0_3px_8px_#000] ${className}`}
      data-clip
    >
      {url ? <img src={url} alt="" draggable={false} className="pixel h-full w-full object-cover" /> : (name?.[0] ?? "?")}
    </span>
  );
}

/** The game's pointing hand, or a plain arrow. */
export function Hand({ className = "" }: { className?: string }) {
  const url = usePicture("common", "UI_Common_Cursor01");
  return url ? (
    <img src={url} alt="" draggable={false} className={`pixel ${className}`} />
  ) : (
    <span aria-hidden className={`grid place-items-center text-lg leading-none ${className}`}>
      ▶
    </span>
  );
}
