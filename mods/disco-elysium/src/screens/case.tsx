import type { TopicData } from "@mods/kit";
import { useState } from "react";
import { paper } from "../art/grounds.ts";
import { sortTasks, type Task } from "../logic/journal.ts";
import { plain, timeOfDay } from "../logic/words.ts";
import { Empty, type Trouble } from "../parts/empty.tsx";
import type { protocol } from "../protocol.ts";

/** The journal: what is still open, and behind a fold what is finished. */
export function CaseScreen({ tasks, trouble }: { tasks: TopicData<typeof protocol, "tasks"> | undefined; trouble: Trouble }) {
  const [shown, setShown] = useState<string>();
  const [folded, setFolded] = useState(true);
  if (trouble) return <Empty {...trouble} />;
  if (!tasks) return <Empty title="Reading the journal" />;
  const { open, finished } = sortTasks(tasks.list);
  if (!tasks.list.length) return <Empty title="No tasks yet" text="What you are asked to do is listed here." />;
  const row = (task: Task) => <TaskRow key={task.id} task={task} shown={shown === task.id} onTap={() => setShown(shown === task.id ? undefined : task.id)} />;
  return (
    <main className="scroll p-3">
      <ul className="paper grid grid-cols-[minmax(0,1fr)] px-4 py-2" style={{ backgroundImage: `url(${paper()})` }}>
        {open.length ? open.map(row) : <li className="py-3">Nothing open. The case rests.</li>}
      </ul>
      {finished.length > 0 && (
        <button
          type="button"
          aria-label={folded ? "Show finished" : "Hide finished"}
          aria-expanded={!folded}
          onClick={() => setFolded(!folded)}
          className="label shade mt-1 min-h-touch w-full px-2 text-left text-[19px] text-muted"
        >
          {folded ? "Show" : "Hide"} finished ({finished.length})
        </button>
      )}
      {!folded && (
        <ul className="paper grid grid-cols-[minmax(0,1fr)] px-4 py-2 opacity-80" style={{ backgroundImage: `url(${paper()})` }}>
          {finished.map(row)}
        </ul>
      )}
    </main>
  );
}

function TaskRow({ task, shown, onTap }: { task: Task; shown: boolean; onTap(): void }) {
  const given = task.day === undefined ? undefined : `Day ${task.day}${task.minutes === undefined ? "" : `, ${timeOfDay(task.minutes)}`}`;
  const steps = task.steps ?? [];
  const open = task.state === "open";
  return (
    <li className="border-b border-[rgb(var(--paper-ink)/0.22)] last:border-0">
      <button type="button" aria-expanded={shown} onClick={onTap} className="min-h-touch w-full py-2 text-left">
        <span className="flex items-baseline gap-3">
          <span
            data-clip
            className={`min-w-0 flex-1 break-words text-[18px] font-bold leading-snug ${shown ? "" : "line-clamp-2"} ${open ? "" : "line-through decoration-1"}`}
          >
            {task.name}
          </span>
          {task.timed && open && <span className="label shrink-0 text-[16px] text-[#a3300f]">Won't wait</span>}
          {task.state === "cancelled" && <span className="label on-paper shrink-0 text-[16px]">Cancelled</span>}
        </span>
        {shown && (
          <>
            {task.text && <span className="mt-1 block whitespace-pre-line break-words text-[16px]">{plain(task.text)}</span>}
            {given && <span className="label on-paper mt-1 block text-[16px]">Since {given}</span>}
          </>
        )}
      </button>
      {open && steps.length > 0 && (
        <ul className="-mt-1 pb-2 text-[16px] leading-snug">
          {steps.map((s, i) => (
            <li key={i} className={`flex gap-2 py-[2px] ${s.done ? "on-paper line-through decoration-1" : ""}`}>
              <span aria-hidden className="number pt-[2px]">
                {s.done ? "×" : "–"}
              </span>
              <span className="min-w-0 break-words">{s.name}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
