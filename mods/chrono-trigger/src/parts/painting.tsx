import { usePicture } from "./art.tsx";
import { Dial } from "./dial.tsx";

/** One of the game's paintings over the whole of the parent, under a shade that keeps the words readable. The clock until it is there. */
export function Painting({ name, shade, position = "50% 50%" }: { name: string; shade: string; position?: string }) {
  const p = usePicture(`painting:${name}`);
  return (
    <div data-clip className="dusk absolute inset-0 overflow-hidden">
      {p ? (
        <img src={p.src} alt="" draggable={false} className="h-full w-full object-cover" style={{ objectPosition: position }} />
      ) : (
        <Dial className="right-[14px] top-[-52px] h-[270px] w-[254px]" />
      )}
      <div className="absolute inset-0" style={{ background: shade }} />
    </div>
  );
}
