import type { Sort } from "../logic/quiz.ts";

export const SORT: Record<Sort, string> = {
  gap: "M3 6H9V11.5H15V17H21",
  rail: "M2 8H22M6 8V19M18 8V19",
  ledge: "M3 8H21V18H3ZM3 12H21",
  manual: "M3 19H21M5 13L19 6M8 14.5V15M17 9.5V10",
  bank: "M3 19L21 6V19Z",
  line: "M2 16C6 3 11 3 12 12S18 21 22 8",
  spot: "M5 5L19 19M19 5L5 19",
};
/** What a spot is, as a sign. */
export const SortIcon = ({ sort, size = 24 }: { sort: Sort; size?: number }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="3.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="shrink-0"
    aria-hidden
  >
    <path d={SORT[sort]} />
  </svg>
);
