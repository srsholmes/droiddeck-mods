import type { Step } from "../protocol.ts";
import { number } from "./number.ts";

export type Line = { step: Step; times: number };

/** Neighbours that say the same, such as a card counted again and again, become one line with a count. */
export function lines(steps: readonly Step[]): Line[] {
  const out: (Line & { key: string })[] = [];
  for (const step of steps) {
    const key = JSON.stringify(step);
    const last = out.at(-1);
    if (last?.key === key) last.times++;
    else out.push({ step, times: 1, key });
  }
  return out.map(({ step, times }) => ({ step, times }));
}

const signed = (n: number) => `${n < 0 ? "" : "+"}${number(n)}`;

/** The parts of a step, each with the colour it has in the game. */
export function amounts(step: Step): { text: string; kind: "chips" | "mult" | "times" | "money" | "other" }[] {
  const out: ReturnType<typeof amounts> = [];
  if (step.chips !== undefined) out.push({ text: signed(step.chips), kind: "chips" });
  if (step.mult !== undefined) out.push({ text: signed(step.mult), kind: "mult" });
  if (step.times !== undefined) out.push({ text: `X${number(step.times)}`, kind: "times" });
  if (step.money !== undefined) out.push({ text: step.money < 0 ? `-$${-step.money}` : `$${step.money}`, kind: "money" });
  if (step.text !== undefined) out.push({ text: step.text, kind: "other" });
  if (step.off) out.push({ text: "Debuffed", kind: "other" });
  return out;
}
