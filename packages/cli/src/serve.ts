import { existsSync } from "node:fs";
import { join, posix } from "node:path";
import { fixtureNames } from "./fixtures.ts";

/** The path a request asks for, with "/" on every system: Windows' own normalize answers with "\", which matches no route. */
export const requestPath = (pathname: string) => posix.normalize(decodeURIComponent(pathname).replaceAll("\\", "/"));

/** Serves a built package the way DroidDeck does, with a stand-in bridge. ?fixture=<name> picks the recording, &speed=0 skips waits. */
export function serve(dir: string, port: number, onReload?: (send: () => void) => void) {
  const page = join(dir, "dist/package/page");
  const clients = new Set<ReadableStreamDefaultController>();
  onReload?.(() => {
    for (const c of clients) c.enqueue("data: reload\n\n");
  });
  return Bun.serve({
    port,
    hostname: "127.0.0.1",
    idleTimeout: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const path = requestPath(url.pathname);
      const headers = { "Content-Security-Policy": "connect-src 'self'", "Cache-Control": "no-store" };
      if (path === "/") return Response.redirect("/page/index.html");
      if (path === "/droiddeck/bridge.js") {
        const bridge = await Bun.file(join(import.meta.dir, "mock-bridge.js")).text();
        // Without your own copy of the game's files the page is told so, as when the permission is missing.
        const files = existsSync(join(dir, "game-files"));
        return new Response(bridge.replace("gameFiles: true", `gameFiles: ${files}`), { headers: { ...headers, "Content-Type": "text/javascript" } });
      }
      if (path === "/dev/fixtures") return Response.json(await fixtureNames(dir), { headers });
      if (path === "/dev/reload") {
        let ctrl: ReadableStreamDefaultController;
        const stream = new ReadableStream({
          start(c) {
            clients.add((ctrl = c));
            c.enqueue(": open\n\n");
          },
          cancel: () => void clients.delete(ctrl),
        });
        return new Response(stream, { headers: { ...headers, "Content-Type": "text/event-stream" } });
      }
      const file = path.startsWith("/page/")
        ? join(page, path.slice(6))
        : path.startsWith("/dev/fixture/")
          ? join(dir, "fixtures", `${path.slice(13)}.jsonl`)
          : path.startsWith("/game/")
            ? join(dir, "game-files", path.slice(6)) // your own copy of the game's files, git-ignored
            : "";
      if (!file || !existsSync(file)) return new Response("Not found", { status: 404, headers });
      return new Response(Bun.file(file), { headers });
    },
  });
}
