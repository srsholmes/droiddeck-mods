import type { ReactNode } from "react";
import { dollars, number } from "../logic/number.ts";
import type { Table } from "../protocol.ts";

/** What you are up against, and what you have left. On every screen of a run. */
export function TopLine({ table }: { table: Table }) {
  return (
    <header className="flex min-h-9 shrink-0 flex-wrap items-center gap-2 bg-black/25 px-3 py-1 text-[20px] leading-none">
      <span className="flex min-w-0 flex-1 gap-2 portrait:basis-full">
        <span className="min-w-0 truncate">{table.blind ?? (table.ante !== undefined ? `Ante ${table.ante}` : "")}</span>
        {table.need !== undefined && (
          <span className="shrink-0 text-danger">
            {number(table.have ?? 0, 1e9)} / {number(table.need, 1e9)}
          </span>
        )}
      </span>
      {table.hands !== undefined && <Count colour="bg-[#009dff]" value={table.hands} label="hands" />}
      {table.discards !== undefined && <Count colour="bg-danger" value={table.discards} label="discards" />}
      {table.money !== undefined && <span className="text-[24px] text-[#f3b958]">{dollars(table.money)}</span>}
    </header>
  );
}

const Count = ({ colour, value, label }: { colour: string; value: ReactNode; label: string }) => (
  <span aria-label={`${label} left`} className="flex shrink-0 items-center gap-1">
    <b className={`rounded px-1.5 text-[22px] font-normal ${colour}`}>{value}</b>
    <span className="text-[17px] text-muted">{label}</span>
  </span>
);
