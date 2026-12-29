/** Our own simple drawings, for when the game's pictures cannot be read. */
const paths = {
  berry: "M12 7c4-3 9 0 8 5-1 5-5 9-8 10-3-1-7-5-8-10-1-5 4-8 8-5Zm-5-4c2 0 4 1 5 3 1-2 3-3 5-3-1 3-3 4-5 4S8 6 7 3Z",
  heart: "M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13Z",
  tape: "M2 5h20v14H2Zm5 5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Zm10 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z",
  skull: "M12 2a9 9 0 0 0-6 15v4h12v-4A9 9 0 0 0 12 2ZM8 9a2 2 0 1 1 0 5 2 2 0 0 1 0-5Zm8 0a2 2 0 1 1 0 5 2 2 0 0 1 0-5Z",
  peak: "M2 21 10 5l4 7 3-4 5 13Z",
  gear: "M10 2h4l1 3 3 1 3-1 1 4-2 2v2l2 2-1 4-3-1-3 1-1 3h-4l-1-3-3-1-3 1-1-4 2-2v-2L2 9l1-4 3 1 3-1Zm2 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
  book: "M4 3h15v18H6a2 2 0 0 1-2-2Zm4 4v2h8V7Zm0 4v2h8v-2Z",
  clock: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1 4h2v5.4l4 2.4-1 1.7-5-3Z",
  check: "M9.5 19 3 12.5l2.6-2.6 3.9 3.9L18.4 5 21 7.6Z",
  lock: "M7 10V7a5 5 0 0 1 10 0v3h2v11H5V10Zm2.5 0h5V7a2.5 2.5 0 0 0-5 0Z",
  bulb: "M12 2a7 7 0 0 1 4 12.7V17H8v-2.3A7 7 0 0 1 12 2ZM8.5 18.5h7V20h-7Zm1.5 2.5h4v1.5h-4Z",
} as const;
export type ShapeName = keyof typeof paths;

/** `line`: only the outline, for things not found yet. */
export function Shape({ name, size, line = false, className = "" }: { name: ShapeName; size: number; line?: boolean; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`}>
      <path
        d={paths[name]}
        fillRule="evenodd"
        fill={line ? "none" : "currentColor"}
        stroke="currentColor"
        strokeWidth={line ? 1.8 : 0}
        strokeLinejoin="round"
      />
    </svg>
  );
}
