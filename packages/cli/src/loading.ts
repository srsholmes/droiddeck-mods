import type { Page } from "playwright-core";

/** Counts what the page is loading. The function it gives waits until nothing has been for a moment, and names what still is after 10 s. */
export function loading(page: Pick<Page, "on">, { quiet = 200, limit = 10_000 } = {}): () => Promise<string[]> {
  const open = new Map<unknown, string>();
  let last = Date.now();
  const end = (request: unknown) => {
    open.delete(request);
    last = Date.now();
  };
  page.on("request", (r) => {
    if (r.resourceType() !== "eventsource") open.set(r, new URL(r.url()).pathname); // that one stays open
  });
  page.on("requestfinished", end);
  page.on("requestfailed", end);
  return async () => {
    for (const from = Date.now(); open.size || Date.now() - Math.max(last, from) < quiet; await new Promise((r) => setTimeout(r, 25)))
      if (Date.now() - from > limit) return [...open.values()];
    return [];
  };
}
