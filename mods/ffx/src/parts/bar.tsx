import type { ReactNode } from "react";
import { usePicture } from "./art.tsx";

/** One of the game's long menu bars: a dark end that keeps its slant, and a pale end that stretches. */
export function Bar({ look, dark, className = "", children }: { look: "bright" | "dark" | "darker"; dark: number; className?: string; children: ReactNode }) {
  const left = usePicture(`bar:${look}:l`);
  const right = usePicture(`bar:${look}:r`);
  return (
    <div className={`relative flex items-center drop-shadow-bar ${className}`}>
      {left && right ? (
        <>
          <img src={left} alt="" className="absolute left-0 top-0 h-full" style={{ width: dark }} />
          <img src={right} alt="" className="absolute right-0 top-0 h-full" style={{ left: dark - 0.5, width: `calc(100% - ${dark - 0.5}px)` }} />
        </>
      ) : (
        <div className={`plain-bar absolute inset-0 ${look === "bright" ? "plain-bar-bright" : ""}`} style={{ ["--dark" as string]: `${dark}px` }} />
      )}
      <div className="relative flex w-full min-w-0 items-center">{children}</div>
    </div>
  );
}

/** One of the game's purple stone panels. */
export function Panel({ n, className = "", children }: { n: number; className?: string; children: ReactNode }) {
  const src = usePicture(`panel:${n}`);
  return (
    <div className={`plain-panel drop-shadow-bar ${className}`} style={src ? { background: `url(${src}) 0 0 / 100% 100%`, border: 0 } : undefined}>
      {children}
    </div>
  );
}

/** Who says so: the game itself, or us. Never mixed in one block. */
export function Tag({ kind }: { kind: "game" | "tip" }) {
  return <span className={`tag ${kind === "tip" ? "tag-pale" : ""}`}>{kind === "game" ? "From the game" : "Tip"}</span>;
}
