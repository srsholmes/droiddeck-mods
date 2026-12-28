import { useEffect, useRef, useState, type ReactNode } from "react";
import { jobLevel, jobRow, jpTo, levels, missing } from "../logic/jobs.ts";
import { called, placeName } from "../logic/label.ts";
import { BRANCHES, jobsFor, place, ROWS } from "../logic/tree.ts";
import { useNames } from "../parts/art.tsx";
import { Face } from "../parts/face.tsx";
import type { Member } from "../protocol.ts";

export function PartyScreen({ members }: { members: readonly Member[] }) {
  const names = useNames();
  const [picked, pick] = useState<number>();
  const member = members.find((m) => m.place === picked) ?? members[0];
  if (!member) return <p className="say title flex h-full items-center justify-center text-[28px]">No characters yet</p>;
  return (
    <main className="flex h-full portrait:flex-col portrait:gap-1">
      <nav
        aria-label="Party"
        className="scroll w-[182px] shrink-0 space-y-1.5 py-2 pl-1.5 pr-3 portrait:flex portrait:w-auto portrait:space-x-2.5 portrait:space-y-0 portrait:overflow-x-auto"
      >
        {members.map((m, i) => {
          const on = m === member;
          const name = called(m, names);
          return (
            <button
              key={m.place}
              type="button"
              aria-current={on || undefined}
              onClick={() => pick(m.place)}
              className={`paper flex h-[74px] w-[164px] shrink-0 items-center gap-2 px-1.5 text-left ${on ? "paper-on" : i % 2 ? "paper-row-2" : "paper-row"}`}
            >
              <Face of={m} name={name} size={64} />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[19px] font-extrabold leading-[21px]">{name}</b>
                <span className="block whitespace-nowrap text-[16px] font-bold leading-[26px]">
                  Level <span className="text-[24px] font-extrabold">{m.level}</span>
                </span>
              </span>
            </button>
          );
        })}
      </nav>
      <section aria-label={called(member, names)} className="paper paper-tall my-1.5 mr-1.5 flex min-h-0 min-w-0 flex-1 flex-col portrait:mx-3 portrait:mb-2">
        {member.jobs ? <Jobs key={member.place} member={member} /> : <NoJobs member={member} />}
      </section>
    </main>
  );
}

const CELL = 74;
const TALL = 84;
/** Middle of each column; the names are wider than the seals, so the outer columns stand further in. */
const COLUMN = [40, 107, 175, 240] as const;
const WIDE = 280;
const at = (job: number) => [COLUMN[place(job)[0]]!, place(job)[1] * TALL + 28] as const;

function Jobs({ member }: { member: Member }) {
  const names = useNames();
  const own = jobRow(member.job) ?? 0;
  const [shown, pick] = useState(own);
  const level = levels(member)!;
  const jobs = jobsFor(member);
  const open = (job: number) => missing(member, job)?.length === 0;

  /* brings the present job into view, once per character */
  const view = useRef<HTMLDivElement>(null);
  const first = useRef(own);
  useEffect(() => view.current?.scrollTo({ top: Math.max(0, at(first.current)[1] - 150) }), []);

  return (
    <>
      <div ref={view} className="scroll fades mt-1 min-h-0 flex-1 pt-1.5">
        <div className="relative mx-auto" style={{ width: WIDE, height: ROWS * TALL + 6 }}>
          <svg aria-hidden className="absolute inset-0 h-full w-full" fill="none" strokeLinecap="round">
            {BRANCHES.map(([from, to]) => {
              const [x1, y1] = at(from);
              const [x2, y2] = at(to);
              const d =
                x1 === x2
                  ? `M${x1} ${y1}C${x1 + 9} ${(y1 + y2) / 2} ${x1 - 9} ${(y1 + y2) / 2} ${x2} ${y2}`
                  : `M${x1} ${y1}C${x1 + 36} ${y1 + 3} ${x2 - 36} ${y2 - 3} ${x2} ${y2}`;
              return open(to) ? (
                <g key={to}>
                  <path d={d} stroke="#3a2a1a" strokeWidth="6" />
                  <path d={d} stroke="#a98452" strokeWidth="1.6" transform="translate(-.5 -1.2)" />
                  <path
                    d="M0 0C3 -7 10 -8 14 -5C11 1 5 3 0 0Z"
                    fill="#5d6b38"
                    stroke="#33391c"
                    transform={`translate(${(x1 + x2) / 2 - 3} ${(y1 + y2) / 2 - 3}) rotate(${-20 - to * 7})`}
                  />
                </g>
              ) : (
                <path key={to} d={d} stroke="#6b5130" strokeWidth="2.6" strokeDasharray="2 6" />
              );
            })}
          </svg>
          {jobs.map((job) => {
            const [x, y] = at(job);
            return (
              <button
                key={job}
                type="button"
                aria-current={job === shown || undefined}
                onClick={() => pick(job)}
                className="absolute flex flex-col items-center"
                style={{ left: x - CELL / 2, top: y - 24, width: CELL, height: TALL - 4 }}
              >
                <Seal level={open(job) ? level[job]! : undefined} on={job === shown} />
                <span className="relative mt-0.5 w-full whitespace-pre-line [overflow-wrap:anywhere] text-center text-[16px] font-bold leading-[15px]">
                  {open(job) && placeName(member, job, names).replace("Arithmetician", "Arithme\u00adtician").replace(" ", "\n")}
                  {job === own && <i aria-label="present job" className="absolute -bottom-[4px] left-1/2 h-[3px] w-10 -translate-x-1/2 rounded bg-[#7a2a22]" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <svg aria-hidden viewBox="0 0 264 14" className="mx-3 my-0.5 h-3.5 shrink-0">
        <path d="M2 7C50 3 90 9 122 7M142 7C174 9 214 3 262 7" stroke="#6b4a24" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M132 1L139 7L132 13L125 7Z" fill="#7a2a22" stroke="#3a1a10" />
      </svg>
      <div className="h-[98px] shrink-0 px-3">
        <Told member={member} job={shown} />
      </div>
    </>
  );
}

const arc = (i: number) => {
  const p = (deg: number) => `${(24 + 18.8 * Math.sin((deg * Math.PI) / 180)).toFixed(1)} ${(24 - 18.8 * Math.cos((deg * Math.PI) / 180)).toFixed(1)}`;
  return `M${p(i * 45 + 6)}A18.8 18.8 0 0 1 ${p(i * 45 + 39)}`;
};

/** A bronze seal with the level and one lit piece of the ring per level, or a padlock. */
function Seal({ level, on }: { level: number | undefined; on: boolean }) {
  return (
    <svg aria-hidden={level !== undefined} aria-label="closed" width="50" height="50" viewBox="-1 -1 50 50" className="shrink-0">
      {level === undefined ? (
        <>
          <circle
            cx="24"
            cy="24"
            r={on ? 23 : 20}
            fill={on ? "#efe5c6" : "#c9b98c"}
            stroke={on ? "#b07a1c" : "#3a2a1a"}
            strokeWidth={on ? 3 : 1.8}
            strokeDasharray={on ? "8 4" : "3 4"}
          />
          <path
            d="M18 23V19C18 11 30 11 30 19V23M15 23H33V34H15ZM24 27V30"
            fill="none"
            stroke="#3a2a1a"
            strokeWidth="2.2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <ellipse cx="25.500" cy="27" rx="23" ry="22" fill="#2c1808" opacity=".35" />
          <circle cx="24" cy="24" r="24" fill={on ? "#e0b660" : "#2a1b0f"} />
          <circle cx="24" cy="24" r="21.300" fill="#2a1b0f" />
          {Array.from({ length: 8 }, (_, i) => (
            <path key={i} d={arc(i)} stroke={i < level ? "#7fa8e0" : "#5b4630"} strokeWidth="3.6" fill="none" />
          ))}
          <circle cx="24" cy="24" r="15.500" fill="#4f3420" stroke="#120a05" />
          <path d="M12 20A13 13 0 0 1 24 11" stroke="#a98452" strokeWidth="1.6" fill="none" opacity=".8" />
          <text x="24" y="32" textAnchor="middle" fontSize="24" fontWeight="800" fill="#f3e9cc">
            {level}
          </text>
        </>
      )}
    </svg>
  );
}

/** What the game's own job screen tells: an open job's level and JP, and only what a closed one needs, never its name. */
function Told({ member, job }: { member: Member; job: number }) {
  const names = useNames();
  const needs = missing(member, job) ?? [];
  if (needs.length) {
    const open = (place: number) => missing(member, place)?.length === 0;
    const known = needs.filter((n) => open(n.job));
    const rest = needs.length - known.length;
    return (
      <>
        <h2 className="title text-[26px] leading-[28px]">Not open yet</h2>
        <ul className="flex flex-wrap gap-x-4 font-bold leading-[22px]">
          {known.map((n) => (
            <li key={n.job} className="whitespace-nowrap">
              {placeName(member, n.job, names)} level {n.has} of {n.level}
            </li>
          ))}
          {rest > 0 && (
            <li>
              {rest} {known.length ? "more " : ""}
              {rest === 1 ? "job" : "jobs"} not open yet
            </li>
          )}
        </ul>
      </>
    );
  }
  const { jp, total } = member.jobs![job]!;
  const now = jobLevel(total);
  return (
    <>
      <h2 className="title whitespace-nowrap text-[26px] leading-[28px]">
        {placeName(member, job, names)} <span className="text-[20px]">level {now}</span>
      </h2>
      <p className="font-bold leading-[24px]">
        <Big>{jp}</Big> JP to spend
      </p>
      <p className="font-bold leading-[24px]">{now < 8 ? `${jpTo(total, now + 1)} JP to level ${now + 1}` : "Highest level"}</p>
    </>
  );
}

const Big = ({ children }: { children: ReactNode }) => <span className="text-[24px] font-extrabold">{children}</span>;
function NoJobs({ member }: { member: Member }) {
  const names = useNames();
  const name = called(member, names);
  return (
    <div className="p-4">
      <div className="flex gap-3">
        <Face of={member} name={name} size={132} />
        <div>
          <h1 className="title text-[28px] leading-[28px]">{name}</h1>
          <p className="mt-2 font-bold leading-[27px]">
            Level <Big>{member.level}</Big>
            <br />
            Bravery <Big>{member.brave}</Big>
            <br />
            Faith <Big>{member.faith}</Big>
          </p>
        </div>
      </div>
      <p className="mt-4">{member.gender === "monster" ? "Monsters take no other jobs." : "Its jobs could not be read."}</p>
    </div>
  );
}
