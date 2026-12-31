import { useSize } from "@mods/ui";
import { useRef } from "react";
import { fitText } from "../logic/fit.ts";
import { perPoint, useDensity } from "./pixels.ts";

interface Props {
  text: string;
  /** Smaller, behind it. */
  aside?: string;
  /** About a room picked by a tap. */
  picked?: boolean;
}
/** The strip with a name in it, as large as the name allows; the longest take two lines. */
export function TitleBar({ text, aside, picked = false }: Props) {
  const box = useRef<HTMLElement>(null);
  const width = useSize(box)?.width ?? 0;
  const dpr = useDensity();
  const free = width - 20 - (aside ? 14 + (aside.length * 8 * perPoint(4, dpr)) / dpr : 0);
  const s = fitText(text, free * dpr, perPoint(6, dpr), perPoint(4, dpr));
  return (
    <header ref={box} className={`title-bar ${picked ? "title-picked" : ""}`}>
      <h1 className="min-w-0" style={{ fontSize: (8 * s) / dpr }}>
        {text}
      </h1>
      {aside && <span className="t4 shrink-0">{aside}</span>}
    </header>
  );
}
