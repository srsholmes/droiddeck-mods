import { expect, test } from "vitest";
import { Busy, keepTrying } from "./retry.ts";

/** Runs steps that end as told, one word per turn, and gives back which ran. */
async function run(plan: Record<string, ("ok" | "busy" | "odd")[]>, pauses = [0, 0]) {
  const ran: string[] = [];
  const steps = Object.entries(plan).map(([name, ends]) => async () => {
    ran.push(name);
    const end = ends.shift();
    if (end !== "ok") throw end === "busy" ? new Busy(name) : new Error(name);
  });
  const told: string[] = [];
  await keepTrying(steps, (e) => told.push(e.message), pauses);
  return { ran, told };
}

test("a busy file is tried again, without holding up the others", async () => {
  expect(await run({ painting: ["busy", "busy", "ok"], sheets: ["ok"] })).toEqual({
    ran: ["painting", "sheets", "painting", "painting"],
    told: ["painting", "painting"],
  });
});

test("not for ever, and not when the file reads differently", async () => {
  expect((await run({ a: ["busy", "busy", "busy", "ok"] })).ran).toHaveLength(3);
  expect((await run({ a: ["odd", "ok"] })).ran).toHaveLength(1);
});
