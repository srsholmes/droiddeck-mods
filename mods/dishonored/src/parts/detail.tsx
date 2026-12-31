import type { ReactNode } from "react";

/** The sheet of paper at the bottom of a screen with what was tapped. */
export function Detail({ title, note, children }: { title: string; note?: string | undefined; children: ReactNode }) {
  return (
    <section className="sheet flex min-h-0 flex-col px-5 pb-1.5 pt-3">
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[28px] uppercase leading-[30px]">{title}</h2>
        {note && <p className="shrink-0 font-display text-[21px]">{note}</p>}
      </header>
      <div className="scroll fade min-h-0 pb-5 text-[18px] leading-[21px]">{children}</div>
    </section>
  );
}
