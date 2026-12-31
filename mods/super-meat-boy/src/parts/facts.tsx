import type { ReactNode } from "react";

/** A word and its value, the value large. */
export function Fact({ word, children, tone = "" }: { word: string; children: ReactNode; tone?: string }) {
  return (
    <div>
      <dt className="text-[17px] leading-tight text-muted">{word}</dt>
      <dd className={`text-[27px] leading-tight ${tone}`}>{children}</dd>
    </div>
  );
}
