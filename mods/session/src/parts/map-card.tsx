import { useState, type ReactNode } from "react";
import type { Offer, Task } from "../logic/tasks.ts";
import { PIN_NAMES, type Pin } from "../logic/pins.ts";

/** The label of a tape, with what is known about one place. */
export const Card = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => (
  <section className="label map-card absolute bottom-3 left-3 flex max-h-[72%] w-[424px] max-w-[calc(100%-86px)] flex-col portrait:max-h-[56%] portrait:w-full portrait:max-w-[calc(100%-24px)]">
    <header className="label-head flex shrink-0 items-center justify-between gap-2 pl-4">
      <h1 className="min-w-0 truncate text-[25px] font-bold leading-8">{title}</h1>
      <button type="button" aria-label="Close" onClick={onClose} className="grid h-[46px] w-[52px] shrink-0 place-items-center">
        <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden>
          <path d="M4 4L20 20M20 4L4 20" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        </svg>
      </button>
    </header>
    {children}
  </section>
);

/** When several things are in one place: which of them. */
export const Choice = ({ list, at, onChoose }: { list: readonly { id: string; title: string }[]; at: string; onChoose: (id: string) => void }) =>
  list.length < 2 ? null : (
    <div className="flex shrink-0 gap-2 overflow-x-auto px-3 pt-2">
      {list.map((x) => (
        <button
          key={x.id}
          type="button"
          aria-pressed={x.id === at}
          onClick={() => onChoose(x.id)}
          className={`chip min-h-[46px] max-w-[230px] shrink-0 truncate px-3 text-[20px] font-bold ${x.id === at ? "chip-on" : ""}`}
        >
          {x.title}
        </button>
      ))}
    </div>
  );

/** A mission: what comes next in large, and all of its steps. */
export function TaskFacts({ task, old }: { task: Task; old: string | undefined }) {
  const now = task.steps.find((s) => s.now);
  return (
    <div className="min-h-0 overflow-y-auto px-4 py-2">
      {now && <p className="break-words text-[24px] font-bold leading-7">{now.text}</p>}
      {old && <p className="text-[18px] leading-[22px] opacity-80">{old}</p>}
      {task.near && <p className="text-[18px] leading-[22px] opacity-80">The game has no place for this step. Another one of it is here.</p>}
      {task.steps.length > 1 && (
        <ol className="mt-1.5 border-t-2 border-[#8a7654]/50 pt-1">
          {task.steps.map((s, i) => (
            <li key={i} className={`flex gap-2.5 text-[19px] leading-6 ${s.now ? "font-bold" : ""}`}>
              <span className="w-4 shrink-0 text-right">{s.done ? "✓" : i + 1}</span>
              <span className={`min-w-0 break-words ${s.done ? "line-through opacity-60" : ""}`}>{s.text}</span>
            </li>
          ))}
        </ol>
      )}
      {!now && task.text && <p className="break-words text-[21px] leading-7">{task.text}</p>}
    </div>
  );
}
export const OfferFacts = ({ offer }: { offer: Offer }) => (
  <div className="min-h-0 overflow-y-auto px-4 py-2.5">
    {offer.text && <p className="break-words text-[23px] font-bold leading-7">{offer.text}</p>}
    <p className="text-[20px] leading-6">A mission you don't have yet. Somebody here gives it to you.</p>
  </div>
);

interface Props {
  pin: Pin;
  onName: (name: string) => void;
  onUnpin: () => void;
  onClose: () => void;
}
export function PinCard({ pin, onName, onUnpin, onClose }: Props) {
  const [sure, setSure] = useState(false);
  return (
    <Card title={pin.name} onClose={onClose}>
      {sure ? (
        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <p className="w-full text-[22px] font-bold">Remove this pin?</p>
          <button type="button" onClick={onUnpin} className="red-tape min-h-[48px] px-6 text-[22px] font-bold">
            Remove it
          </button>
          <button type="button" onClick={() => setSure(false)} className="min-h-[48px] px-5 text-[22px] font-bold underline">
            Keep it
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-x-1.5 gap-y-1.5 overflow-y-auto px-3 py-2.5">
          {PIN_NAMES.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={pin.name === name}
              onClick={() => onName(name)}
              className={`chip min-h-[46px] font-marker text-[21px] leading-6 ${pin.name === name ? "chip-on" : ""}`}
            >
              {name}
            </button>
          ))}
          <button type="button" onClick={() => setSure(true)} className="red-tape min-h-[46px] text-[21px] font-bold">
            Remove
          </button>
        </div>
      )}
    </Card>
  );
}
