import { Fragment } from "react";
import { buildList, reason, type Goal, type Step } from "../logic/combos.ts";
import { Backdrop, Figure, Symbol, useSlab } from "../parts/pictures.tsx";
import { Boon } from "./boon.tsx";
import { useRunView } from "./context.ts";

const STATUS: Record<Step["status"], { text: string; className: string }> = {
  have: { text: "Have it", className: "text-muted" },
  next: { text: "Get this next", className: "text-good" },
  later: { text: "After that", className: "" },
};

/** The combo the page steers to, step by step, and below it everything else within reach. */
export function BuildScreen() {
  const { build, goal } = useRunView();
  const rest = buildList(build, goal);
  const nothing = !goal && !rest.met.length && !rest.oneAway.length && !rest.later.length;
  return (
    <>
      <Backdrop view="build" biome={build.run.biome} />
      {/* Up beside the title: lower down it would stand behind the pictures of the combo. */}
      <Figure who={goal?.gods[0]} x={79} y={17} height={92} className="fade-below" />
      <main className="scrolls absolute inset-y-0 left-0 right-16 px-3 pb-3 pt-2">
        {goal && <GoalSteps goal={goal} />}
        {nothing && (
          <section className="pt-10">
            <h2>Your build</h2>
            <p className="text-[22px] font-extrabold leading-7">Take a boon to see what it opens</p>
          </section>
        )}
        <Rows title="Can be offered now" ids={rest.met} />
        <Rows title="One boon away" ids={rest.oneAway} />
        <Rows title="Later" ids={rest.later} />
      </main>
    </>
  );
}

function GoalSteps({ goal }: { goal: Goal }) {
  const { build } = useRunView();
  const why = reason(build, goal);
  return (
    <section>
      <header className="flex items-center gap-3">
        <Boon id={goal.id} size={100} />
        <div className="min-w-0">
          <h4 className="!text-xl">{why.title}</h4>
          <h2 className="!text-[31px] !leading-9">{build.name(goal.id)}</h2>
          {why.text && <p className="text-lg font-bold leading-5">{why.text}</p>}
        </div>
      </header>
      {goal.why && <p className="py-1 text-xl font-bold leading-6">{goal.why}</p>}
      {goal.first && <p className="text-xl font-extrabold leading-6 text-good">Get {build.name(goal.first)} first</p>}
      <ol className="flex items-start pt-1">
        {goal.steps.map((step, i) => (
          <Fragment key={step.id}>
            {i > 0 && <Sign>+</Sign>}
            <Part id={step.id} {...STATUS[step.status]} lit={step.status === "next"} />
          </Fragment>
        ))}
        <Sign>=</Sign>
        <Part id={goal.id} text={goal.met ? "Look for it now" : "Then look for it"} className={goal.met ? "text-good" : ""} lit={goal.met} />
      </ol>
      {goal.also.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2 pt-2">
          <h4>Also good</h4>
          {goal.also.slice(0, 2).map((id) => (
            <span key={id} className="flex items-center gap-1 text-lg font-bold">
              <Boon id={id} size={54} />
              {build.name(id)}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

const Sign = ({ children }: { children: string }) => <li className="w-4 pt-6 text-center font-display text-[36px] leading-10 text-muted">{children}</li>;

function Part({ id, text, className, lit }: { id: string; text: string; className: string; lit: boolean }) {
  const { build } = useRunView();
  return (
    <li className="flex min-w-0 flex-1 flex-col items-center text-center">
      <Boon id={id} size={92} className={lit ? "next-glow" : ""} />
      <b className="text-[19px] font-extrabold leading-5">{build.name(id)}</b>
      <span className={`text-[17px] font-bold leading-[21px] ${className}`}>{text}</span>
    </li>
  );
}

function Rows({ title, ids }: { title: string; ids: string[] }) {
  const slab = useSlab("Duo");
  const { build } = useRunView();
  if (!ids.length) return null;
  return (
    <section className="pt-2">
      <h4>{title}</h4>
      {ids.map((id) => {
        const missing = build.progress(id)?.needs.filter((n) => n.have === undefined) ?? [];
        const gods = [...new Set(missing.flatMap((n) => n.options.filter((o) => build.isOpen(o)).flatMap((o) => build.godsOf(o))))];
        const from = gods.length ? gods : build.godsOf(id);
        return (
          <article key={id} className="slab mt-1 flex min-h-[66px] items-center gap-2 pl-1" style={slab}>
            <Boon id={id} size={64} />
            <div className="min-w-0 flex-1">
              <h3 className="!text-2xl !leading-[26px]">{build.name(id)}</h3>
              <p className="text-lg font-bold leading-5">
                {missing.length ? "Needs " : "From "}
                {from.map((g) => build.godName(g)).join(" or ")}
              </p>
            </div>
            <span className="flex gap-1 pr-2">
              {from.slice(0, 3).map((g) => (
                <Symbol key={g} god={g} size={30} />
              ))}
            </span>
          </article>
        );
      })}
    </section>
  );
}
