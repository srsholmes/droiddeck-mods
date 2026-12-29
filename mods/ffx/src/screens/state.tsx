import type { ReactNode } from "react";
import { Painting } from "../parts/art.tsx";

/** The whole screen for one message: waiting, another game, a version we don't know. */
export function StateScreen({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <main className="absolute inset-0">
      <Painting place="zanarkand" shade="linear-gradient(#070d2400 35%,#070d24d8 82%)" className="brightness-125" />
      <div className="absolute inset-x-0 bottom-0 p-6">
        <h1 className="say max-w-[420px] text-[34px] leading-[40px]">{title}</h1>
        <p className="say mt-1.5 text-muted">{text}</p>
        {children && <div className="mt-4 flex gap-3">{children}</div>}
      </div>
    </main>
  );
}

export function PlainButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="say min-h-touch border border-[#9fb2ff] bg-[#1b2763cc] px-5 text-[18px]">
      {children}
    </button>
  );
}
