import type { ReactNode } from "react";
import { Pic } from "../art/pictures.tsx";

/** The game's colours for how rare a thing is. */
const RARITY: Record<string, string> = {
  "-13": "#ff9c3c",
  "-12": "#ffb4f0",
  "-11": "#ffaf00",
  "-1": "#a8a8a8",
  "1": "#9696ff",
  "2": "#96ff96",
  "3": "#ffc896",
  "4": "#ff9696",
  "5": "#ff96ff",
  "6": "#d2a0ff",
  "7": "#96ff0a",
  "8": "#ffff0a",
  "9": "#05c8ff",
  "10": "#ff2864",
  "11": "#c060ff",
};
export const rarityColor = (r: number): string => RARITY[r] ?? "#ffffff";

interface Shown {
  id: number;
  f?: number | undefined;
  n?: string | undefined;
}

/** An item's own picture. Without pictures: the start of its name. */
export const ItemPic = ({ item, size }: { item: Shown; size: number }) => (
  <Pic name={`Item_${item.id}`} frames={item.f} size={size}>
    <span className="overflow-hidden text-[15px] font-semibold text-muted">{item.n?.slice(0, 2)}</span>
  </Pic>
);

export function Slot({
  item,
  size,
  count,
  className = "",
  children,
}: {
  item?: Shown | undefined;
  size: number;
  count?: number | undefined;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <span className={`slot shrink-0 ${item ? "" : "empty"} ${className}`} style={{ width: size, height: size }}>
      {item && <ItemPic item={item} size={size * 0.8} />}
      {count !== undefined && <span className="absolute bottom-0 right-0.5 text-[15px] leading-none">{count}</span>}
      {children}
    </span>
  );
}
