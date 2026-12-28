import { EventEmitter } from "node:events";
import { expect, test } from "vitest";
import { loading } from "./loading.ts";

const request = (path: string, type = "fetch") => ({ url: () => `http://localhost${path}`, resourceType: () => type });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const page = () => new EventEmitter() as EventEmitter & Parameters<typeof loading>[0];

test("a picture waits for a file that asks for another one", async () => {
  const p = page();
  const loaded = loading(p, { quiet: 60 });
  const [list, art] = [request("/game/list"), request("/game/art")];
  p.emit("request", list);
  let done = false;
  const waiting = loaded().then((left) => ((done = true), left));
  await wait(100);
  p.emit("requestfinished", list);
  await wait(20);
  p.emit("request", art);
  await wait(120);
  expect(done).toBe(false);
  p.emit("requestfailed", art);
  expect(await waiting).toEqual([]);
});

test("a file that never comes is named; the reload stream does not count", async () => {
  const p = page();
  const loaded = loading(p, { quiet: 10, limit: 80 });
  p.emit("request", request("/dev/reload", "eventsource"));
  expect(await loaded()).toEqual([]);
  p.emit("request", request("/game/art?x"));
  expect(await loaded()).toEqual(["/game/art"]);
});
