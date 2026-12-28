import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createShelf } from "./index.ts";

beforeEach(() => void vi.spyOn(console, "warn").mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

/** A maker whose pieces are finished by hand. */
function byHand(options: { atOnce?: number; ready?: (name: string) => boolean } = {}) {
  const open = new Map<string, { done: (piece?: string) => void; fail: () => void }>();
  const made: string[] = [];
  const shelf = createShelf<string>({
    ...options,
    make: (name) => (made.push(name), new Promise((r, no) => open.set(name, { done: r, fail: () => no(new Error("bad file")) }))),
  });
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const finish = async (name: string, how: "fail" | "none" | "done" = "done") => {
    await settle();
    const it = open.get(name)!;
    if (how === "fail") it.fail();
    else it.done(how === "none" ? undefined : `picture of ${name}`);
    await settle();
  };
  return { shelf, made, finish, settle };
}

test("one piece after the other, each made once, in the order they were asked for", async () => {
  const { shelf, made, finish, settle } = byHand();
  let told = 0;
  const stop = shelf.subscribe(() => told++);
  for (const name of ["a", "b", "a"]) shelf.want(name);
  await settle();
  expect(made).toEqual(["a"]);
  await finish("a");
  expect([shelf.get("a"), shelf.get("b"), told, made]).toEqual(["picture of a", undefined, 1, ["a", "b"]]);
  stop();
  await finish("b");
  shelf.want("b");
  shelf.again();
  await settle();
  expect([told, made]).toEqual([1, ["a", "b"]]);
});

test("atOnce lets several run side by side", async () => {
  const { shelf, made, finish, settle } = byHand({ atOnce: 2 });
  for (const name of ["a", "b", "c"]) shelf.want(name);
  await settle();
  expect(made).toEqual(["a", "b"]);
  await finish("b");
  expect(made).toEqual(["a", "b", "c"]);
});

test("a failure is its own, stops nothing, and is tried again when asked", async () => {
  const { shelf, made, finish } = byHand();
  shelf.want("fiend:1");
  shelf.want("fiend:2");
  await finish("fiend:1", "fail");
  await finish("fiend:2");
  expect([shelf.failed("fiend:1"), shelf.failed("fiend:2"), shelf.failures()]).toEqual([true, false, ["fiend:1"]]);
  expect(shelf.failures()).toBe(shelf.failures());
  expect([shelf.why("fiend:1"), shelf.why("fiend:2")]).toEqual(["bad file", undefined]);
  shelf.again();
  expect(shelf.failures()).toEqual(["fiend:1"]); // until it is known to be better
  await finish("fiend:1");
  expect([shelf.failures(), shelf.get("fiend:1"), made]).toEqual([[], "picture of fiend:1", ["fiend:1", "fiend:2", "fiend:1"]]);
});

test("a piece the game does not have is neither there nor a failure", async () => {
  const { shelf, made, finish, settle } = byHand();
  shelf.want("a");
  await finish("a", "none");
  shelf.again();
  await settle();
  expect([shelf.get("a"), shelf.failures(), made]).toEqual([undefined, [], ["a"]]);
});

test("what is not ready waits for again(), and is queued only once however often that is called", async () => {
  const files = new Set<string>();
  const { shelf, made, finish, settle } = byHand({ ready: (name) => files.has(name) });
  for (const name of ["a", "b"]) shelf.want(name);
  await settle();
  expect(made).toEqual([]);
  files.add("a").add("b");
  for (let i = 0; i < 3; i++) shelf.again();
  await finish("a");
  await finish("b");
  await settle();
  expect(made).toEqual(["a", "b"]);
});

test("a piece made along with another is not made again", async () => {
  const { shelf, made, finish, settle } = byHand();
  for (const name of ["sheet", "face:0"]) shelf.want(name);
  await settle();
  shelf.put("face:0", "cut from the sheet");
  shelf.put("face:1", "cut from the sheet");
  await finish("sheet", "none");
  shelf.want("face:1");
  await settle();
  expect([shelf.get("face:0"), shelf.get("face:1"), made]).toEqual(["cut from the sheet", "cut from the sheet", ["sheet"]]);
});
