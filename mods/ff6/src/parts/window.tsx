import type { ReactNode } from "react";

/** The game's blue menu window. */
export function Window({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`window px-3 py-2 ${className}`}>{children}</div>;
}
