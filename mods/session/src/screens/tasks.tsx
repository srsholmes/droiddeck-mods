import { inGroups, type Offer, type Task } from "../logic/tasks.ts";

interface Props {
  tasks: readonly Task[];
  /** The level he is in. */
  here: string | undefined;
  nameOf: (level: string) => string;
  /** Several saves are in the profile, and which is played is a guess. */
  saves: boolean;
  /** They are not what the game says now, and why. */
  old: string | undefined;
  /** What people in this level have to give. */
  offers: readonly Offer[];
  onShow: (task: Task) => void;
  onShowOffer: (offer: Offer) => void;
}

/** What the player has to do, as the game tells it. The tracked mission first. */
export function TasksScreen({ tasks, offers, here, nameOf, saves, old, onShow, onShowOffer }: Props) {
  const [first, rest] = tasks[0]?.tracked ? [tasks[0], tasks.slice(1)] : [undefined, tasks];
  const groups = inGroups(rest);
  return (
    <main className="h-full overflow-y-auto overflow-x-hidden px-4 pb-4 pt-3">
      {old && <p className="paint px-1 pb-2 text-[20px] font-bold leading-6">{old}</p>}
      {first && <TaskCard task={first} large where={first.level && first.level !== here ? nameOf(first.level) : undefined} onShow={onShow} />}
      {groups.map(({ level, tasks: some }, i) => (
        <section key={level ?? i}>
          <h2 className="paint px-1 pb-1.5 pt-3 font-marker text-[25px] leading-8">
            {level === undefined ? "Anywhere" : level === here ? `Here in ${nameOf(level)}` : nameOf(level)}
          </h2>
          <div className="flex flex-col gap-2.5">
            {some.map((t) => (
              <TaskCard key={t.id} task={t} number={t.at && tasks.indexOf(t) + 1} onShow={onShow} />
            ))}
          </div>
        </section>
      ))}
      {offers.length > 0 && (
        <section>
          <h2 className="paint px-1 pb-1.5 pt-4 font-marker text-[25px] leading-8">You could pick up here</h2>
          <ul className="label">
            {offers.map((o) => (
              <li key={o.id} className="label-row flex items-center gap-3 py-1.5 pl-4 pr-2">
                <span className="min-w-0 flex-1 break-words">
                  <span className="block text-[22px] font-bold leading-6">{o.title}</span>
                  {o.text && <span className="block text-[18px] leading-[22px] opacity-80">{o.text}</span>}
                </span>
                <button
                  type="button"
                  aria-label={`${o.title} on the map`}
                  onClick={() => onShowOffer(o)}
                  className="chip min-h-[46px] shrink-0 px-3 text-[20px] font-bold leading-6"
                >
                  On the map
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {saves && <p className="paint px-1 pt-3 text-[19px] leading-6">You have several saves. These are of the one whose missions changed last.</p>}
    </main>
  );
}

interface CardProps {
  task: Task;
  /** On its pin on the map. */
  number?: number | undefined;
  large?: boolean;
  where?: string | undefined;
  onShow: (task: Task) => void;
}
function TaskCard({ task, number, large = false, where, onShow }: CardProps) {
  return (
    <article className="label">
      <header className="label-head flex items-center justify-between gap-3 py-1 pl-4 pr-2">
        <h1 className={`min-w-0 break-words font-bold ${large ? "text-[30px] leading-9" : "text-[24px] leading-8"}`}>
          {number !== undefined && (
            <span className="mr-2 inline-block min-w-8 rounded-full border-2 border-current px-1.5 text-center font-marker text-[20px] leading-7">
              {number}
            </span>
          )}
          {task.title}
        </h1>
        {task.at && (
          <button type="button" onClick={() => onShow(task)} className="chip min-h-[46px] shrink-0 px-3 text-[20px] font-bold leading-6">
            On the map
          </button>
        )}
      </header>
      {(task.text || where) && (
        <p className={`px-4 pt-2 ${large ? "text-[22px] leading-7" : "text-[20px] leading-6"}`}>
          {[where && `In ${where}.`, task.text].filter(Boolean).join(" ")}
        </p>
      )}
      <ol className="px-4 pb-2 pt-1.5">
        {task.steps.map((s, i) => (
          <li key={i} className={`flex items-start gap-3 py-0.5 ${large ? "text-[23px] leading-7" : "text-[20px] leading-[26px]"} ${s.now ? "font-bold" : ""}`}>
            <svg viewBox="0 0 26 26" width={large ? 27 : 23} height={large ? 27 : 23} className="shrink-0" role="img" aria-label={s.done ? "done" : "to do"}>
              <rect x="3" y="5" width="18" height="18" fill={s.now ? "#f7d774" : "none"} stroke="#3b3122" strokeWidth="2" />
              {s.done && <path d="M6 13l5 6L23 2" fill="none" stroke="#1f3f95" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />}
            </svg>
            <span className={`min-w-0 break-words ${s.done ? "line-through opacity-60" : ""}`}>{s.text}</span>
          </li>
        ))}
      </ol>
    </article>
  );
}
