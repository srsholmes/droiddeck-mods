import type { ReactNode } from "react";
import { Painting } from "../parts/painting.tsx";

/** The whole screen for one message: waiting, a version we don't know, stopped. */
export function StateScreen({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <main className="absolute inset-0 overflow-hidden">
      <Painting name="night" shade="linear-gradient(#0a0f1600 30%,#0a0f16d9 72%,#0a0f16)" />
      <div className="absolute inset-x-0 bottom-0 p-5">
        <h1 className="title text-[32px] leading-[36px]">{title}</h1>
        <p className="soft mt-1">{text}</p>
        {children && <div className="mt-3 flex gap-3">{children}</div>}
      </div>
    </main>
  );
}

export function PlainButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="window min-h-[48px] px-4">
      {children}
    </button>
  );
}
