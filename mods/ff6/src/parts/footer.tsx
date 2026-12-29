import type { ReactNode } from "react";

/** The bottom row: what to do now on the left, the menu on the right. */
export function Footer({ menu, children }: { menu: ReactNode; children?: ReactNode }) {
  return (
    <footer className="flex items-stretch gap-3">
      <div className="window flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-3 py-1.5">{children}</div>
      {menu}
    </footer>
  );
}

export const Gold = ({ children }: { children: ReactNode }) => <p className="text-[21px] leading-[1.08] text-accent">{children}</p>;
export const Quiet = ({ children }: { children: ReactNode }) => <p className="text-[17px] text-muted">{children}</p>;
export const Alarm = ({ children }: { children: ReactNode }) => <p className="text-[17px] text-danger">{children}</p>;
