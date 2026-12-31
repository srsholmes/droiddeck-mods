import type { ReactNode } from "react";
import { usePicture } from "../art/art.ts";

/** One of the game's pictures, or what to show without it. `over`: it lies on another one on purpose. */
export function Picture({ path, className, over, instead = null }: { path: string | undefined; className: string; over?: boolean; instead?: ReactNode }) {
  const url = usePicture(path);
  return url ? <img data-icon={over ? undefined : true} src={url} alt="" draggable={false} className={`shade object-contain ${className}`} /> : instead;
}

/** A thing in the light of its tier. Without its picture, its first letter. */
export function Lit({ path, name, className, size }: { path: string | undefined; name: string; className: string; size: string }) {
  return (
    <div className={`relative grid place-items-center overflow-hidden ${className}`}>
      <i className="glow" />
      <i className="rays" />
      <Picture path={path} className={`relative ${size}`} instead={<b className="outlined relative text-[34px] font-extrabold">{[...name][0]}</b>} />
    </div>
  );
}
