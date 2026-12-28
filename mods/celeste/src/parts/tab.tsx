import { Pic } from "./pics.tsx";
import { Shape, type ShapeName } from "./shapes.tsx";

/** One button of the row below. `small`: only its picture shows, the name is for screen readers. */
export function Tab({
  label,
  pic,
  shape,
  on,
  onClick,
  small = false,
}: {
  label: string;
  pic: string;
  shape: ShapeName;
  on: boolean;
  onClick: () => void;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      aria-current={on ? "page" : undefined}
      onClick={onClick}
      className={`tab flex min-w-[48px] items-center justify-center gap-1 min-[460px]:gap-1.5 font-display text-[16px] min-[460px]:text-[19px] ${on ? "on" : ""} ${small ? "" : "flex-1"}`}
    >
      <Pic name={pic} size={28}>
        <Shape name={shape} size={22} />
      </Pic>
      {small ? (
        <span className="sr-only" data-clip>
          {label}
        </span>
      ) : (
        label
      )}
    </button>
  );
}
