import { clock } from "../logic/time.ts";

/** A time with its colons drawn closer: in a font where all letters are as wide, they tear it apart. */
export const Time = ({ seconds }: { seconds: number }) => (
  <time>
    {clock(seconds)
      .split(/(\d:)/)
      .map((part, i) =>
        i % 2 ? (
          <span key={i} className="tracking-[-0.25em]">
            {part}
          </span>
        ) : (
          part
        ),
      )}
  </time>
);
