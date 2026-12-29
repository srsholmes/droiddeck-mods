import { useState } from "react";
import { Pic } from "../art/pictures.tsx";
import { grouped, progress, type Task } from "../logic/tasks.ts";
import { Diamond, Fleur, PinSign } from "../parts/ornaments.tsx";
import type { Tasks } from "../protocol.ts";

interface Props {
  tasks: Tasks;
  /** Chosen when the screen opens. */
  first: string | undefined;
  fresh: ReadonlySet<string>;
  pinned: string | undefined;
  /** Missing when the save slot is not known: then there is nothing to keep it with. */
  onPin: ((id: string | undefined) => void) | undefined;
}

/** The wishes taken on, and what the chosen one asks for. */
export function TasksScreen({ tasks, first, fresh, pinned, onPin }: Props) {
  const { open, done } = grouped(tasks.list);
  const [chosen, choose] = useState(first);
  const [old, showOld] = useState(false);
  const shown = tasks.list.find((t) => t.id === chosen && (old || !t.done)) ?? open[0] ?? (old ? done[0] : undefined);
  const row = (t: Task) => (
    <Row
      key={t.id}
      task={t}
      on={t.id === shown?.id}
      pinned={t.id === pinned}
      fresh={fresh.has(t.id) || fresh.has(`${t.id}:ready`)}
      onClick={() => choose(t.id)}
    />
  );
  return (
    <div className="flex h-full landscape:flex-row portrait:flex-col">
      <div className="fade-list min-h-0 min-w-0 flex-[1.15] overflow-y-auto px-2 py-2">
        {open.map(row)}
        {open.length === 0 && <p className="py-3 text-center text-xl text-muted">Nothing left to do for anyone.</p>}
        {done.length > 0 && (
          <button type="button" aria-expanded={old} onClick={() => showOld(!old)} className="min-h-touch w-full font-display text-[17px] text-muted">
            {old ? "Hide" : "Show"} completed ({done.length})
          </button>
        )}
        {old && done.map(row)}
      </div>
      {shown && <Detail task={shown} pinned={shown.id === pinned} onPin={shown.done ? undefined : onPin} />}
    </div>
  );
}

function Row({ task, on, pinned, fresh, onClick }: { task: Task; on: boolean; pinned: boolean; fresh: boolean; onClick: () => void }) {
  const count = progress(task);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`flex min-h-touch w-full items-center gap-2 rounded px-1.5 py-1 text-left ${on ? "bg-[linear-gradient(90deg,rgb(var(--accent)/.26),transparent)]" : ""} ${task.done ? "opacity-60" : ""}`}
    >
      <Pic name={task.pic} size={task.main ? 44 : 36}>
        <i className="h-3 w-3 rotate-45" style={{ background: task.color }} />
      </Pic>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold uppercase leading-none tracking-wide" style={{ color: task.color }}>
          {task.type}
        </span>
        <span className={`block leading-tight ${task.main ? "text-[21px]" : "text-[19px]"}`}>{task.name}</span>
      </span>
      {fresh && <Diamond className="shrink-0" />}
      {pinned && <PinSign />}
      {task.ready ? (
        <span className="shrink-0 text-[17px] font-bold text-accent">Ready</span>
      ) : (
        count && <span className="shrink-0 font-display text-[17px] tabular-nums">{count}</span>
      )}
    </button>
  );
}

function Detail({ task, pinned, onPin }: { task: Task; pinned: boolean; onPin: Props["onPin"] }) {
  return (
    <aside className="flex min-h-0 min-w-0 flex-1 flex-col items-center px-3 pt-3 text-center">
      <h1 className="font-display text-[22px] font-semibold leading-tight">{task.name}</h1>
      <Fleur className="my-1 w-36 shrink-0" />
      <div className="fade-list min-h-0 flex-1 overflow-y-auto pb-4 pt-2">
        {task.ready && <p className="pb-2 text-lg font-bold text-accent">You have all that was asked for.</p>}
        <p className="text-[17px] leading-snug">{task.text}</p>
        {!task.done && (
          <ul className="pt-2 text-[17px]">
            {task.steps.map((s, i) => (
              <li key={i} className={s.need !== undefined && s.have >= s.need ? "text-muted" : ""}>
                {s.name && `${s.name} `}
                <b className="font-display tabular-nums">{s.need === undefined ? s.have : `${s.have}/${s.need}`}</b>
              </li>
            ))}
          </ul>
        )}
      </div>
      {onPin && (
        <button
          type="button"
          aria-pressed={pinned}
          onClick={() => onPin(pinned ? undefined : task.id)}
          className="flex min-h-touch w-full shrink-0 flex-col items-center justify-center text-[17px]"
        >
          <Fleur className="w-40" />
          <span className={`flex items-center gap-2 py-1 ${pinned ? "text-accent" : ""}`}>
            <PinSign />
            {pinned ? "Pinned to the map" : "Pin to the map"}
          </span>
          <Fleur className="w-40" />
        </button>
      )}
    </aside>
  );
}
