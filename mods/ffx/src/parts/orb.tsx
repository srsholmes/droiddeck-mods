import type { Element } from "../protocol.ts";
import { usePicture } from "./art.tsx";

const COLOURS: Record<Element, string> = { fire: "#e02418", ice: "#3fd0ea", thunder: "#d8b413", water: "#1d49e0", holy: "#cfe0e6" };
export const ELEMENT_NAMES: Record<Element, string> = { fire: "Fire", ice: "Ice", thunder: "Thunder", water: "Water", holy: "Holy" };

export function Orbs({ elements }: { elements: Element[] }) {
  return (
    <span className="flex shrink-0">
      {elements.map((e, i) => (
        <Orb key={e} element={e} className={i ? "-ml-3.5" : ""} />
      ))}
    </span>
  );
}

function Orb({ element, className }: { element: Element; className: string }) {
  const src = usePicture(`orb:${element}`);
  const c = COLOURS[element];
  return (
    <span
      className={`h-[30px] w-[30px] rounded-full shadow-[0_2px_4px_#000b] ${className}`}
      style={{
        background: src ? `url(${src}) 0 0 / 100% 100%` : `radial-gradient(circle at 38% 28%, #fff 0 6%, ${c} 38%, #0a0d1c 100%)`,
        border: src ? 0 : "2px solid #0a0d1c",
      }}
    />
  );
}
