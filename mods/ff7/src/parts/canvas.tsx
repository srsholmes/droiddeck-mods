import { useLayoutEffect, useRef, type CSSProperties } from "react";
import type { Painting } from "../logic/painting.ts";
import { Night } from "./night.tsx";

export function PaintingCanvas({ painting, className, style }: { painting: Painting; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    ref.current?.getContext("2d")?.putImageData(new ImageData(painting.pixels, painting.width, painting.height), 0, 0);
  }, [painting]);
  return <canvas ref={ref} width={painting.width} height={painting.height} className={className} style={style} aria-hidden />;
}

/** The painting as a backdrop behind words, or the night sky while there is none. */
export function Backdrop({ painting, url, className = "" }: { painting?: Painting; url?: string; className?: string }) {
  const fill = `absolute inset-0 h-full w-full object-cover ${className}`;
  if (painting) return <PaintingCanvas painting={painting} className={fill} />;
  if (url) return <img src={url} alt="" className={fill} />;
  return <Night />;
}
