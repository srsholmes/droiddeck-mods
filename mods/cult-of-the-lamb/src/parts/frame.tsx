import type { ReactNode } from "react";
import type { TabKey } from "../logic/tabs.ts";
import { FlockSign, LambSign, SetupSign, SwordSign } from "./icons.tsx";

const TABS = [
  ["cult", "Cult", LambSign],
  ["flock", "Flock", FlockSign],
  ["crusade", "Crusade", SwordSign],
  ["setup", "Setup", SetupSign],
] as const;

export const Wall = ({ children }: { children: ReactNode }) => <div className="wall h-full">{children}</div>;

/** A screen above the tabs. */
export function Frame({ tab, onTab, children }: { tab: TabKey; onTab: (tab: TabKey) => void; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <main className="min-h-0 flex-1">{children}</main>
      <nav className="relative flex h-[52px] shrink-0 bg-[linear-gradient(rgb(18_5_10/0.55),rgb(18_5_10/0.94))] px-1">
        {TABS.map(([key, name, Sign]) => (
          <button
            key={key}
            type="button"
            aria-current={key === tab ? "page" : undefined}
            onClick={() => onTab(key)}
            className="flex min-w-touch flex-1 items-center justify-center p-1.5"
          >
            <span
              className={`flex h-9 w-full items-center justify-center gap-1.5 font-display text-[21px] max-[480px]:text-[19px] ${key === tab ? "cloth text-[#fff4e0]" : "text-muted"}`}
            >
              <Sign size={24} />
              {name}
            </span>
          </button>
        ))}
      </nav>
    </div>
  );
}
