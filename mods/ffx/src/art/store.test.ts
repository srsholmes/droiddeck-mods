// The picture loader with a made-up cache file and a stand-in for the browser's canvas.
import { afterEach, expect, test, vi } from "vitest";
import { createArt } from "./store.ts";

/** A cache file as game-src/art.c fills it, every piece stored as it is. */
function pack(pieces: Record<string, Uint8Array>) {
  const table = Object.entries(pieces).map(([key, bytes]) => {
    const head = Buffer.alloc(1 + key.length + 10);
    head.writeUInt8(key.length);
    head.write(key, 1);
    head.writeUInt32LE(bytes.length, 1 + key.length);
    head.writeUInt32LE(1, 5 + key.length);
    head.writeUInt16LE(bytes.length, 9 + key.length);
    return head;
  });
  const start = Buffer.alloc(20);
  const all = Buffer.concat([start, ...table, ...Object.values(pieces)]);
  all.write("DDFFXART");
  all.writeUInt32LE(all.length, 12);
  all.writeUInt32LE(table.length, 16);
  return new Uint8Array(all);
}
/** Four by four pixels in the game's texture format. */
function picture() {
  const bytes = Buffer.alloc(300 + 64, 255);
  bytes.fill(0, 0, 300);
  bytes.write("ARGB8", 20);
  bytes.write("made-up.dds", 40);
  bytes.writeUInt32LE(4, 100);
  bytes.writeUInt32LE(4, 104);
  return new Uint8Array(bytes);
}

function browser(files: Record<string, Uint8Array | undefined>) {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (name: string) => {
    asked.push(name);
    const bytes = files[name];
    return bytes ? new Response(new Uint8Array(bytes)) : new Response("", { status: 404 });
  });
  vi.stubGlobal("ImageData", class {});
  vi.stubGlobal("document", {
    createElement: () => ({
      getContext: () => ({ putImageData() {}, drawImage() {} }),
      toBlob: (done: (b: Blob) => void) => done(new Blob(["x"])),
    }),
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  return asked;
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const self = (name: string) => name;

test("one picture that can't be made does not cost the others", async () => {
  const asked = browser({ fiends: pack({ "2": picture(), "3": picture() }) });
  const art = createArt();
  art.offer(["fiends"], self);
  for (const id of [1, 2, 3]) art.want(`fiend:${id}`);
  await vi.waitFor(() => expect([...art.get().pictures.keys()]).toEqual(["fiend:2", "fiend:3"]));
  expect(art.get().failed).toEqual(["fiend:1"]);
  expect(asked).toEqual(["fiends"]);
});

test("a picture still in the queue is not made twice", async () => {
  browser({ fiends: pack({ "1": picture(), "2": picture() }) });
  const made = vi.spyOn(URL, "createObjectURL");
  const art = createArt();
  art.offer(["fiends"], self);
  art.want("fiend:1");
  art.want("fiend:2");
  art.offer(["fiends", "besaid"], self);
  await vi.waitFor(() => expect(art.get().pictures.size).toBe(2));
  await new Promise((r) => setTimeout(r, 50));
  expect(made).toHaveBeenCalledTimes(2);
});

test("the font and texts are tried again with the next message about files", async () => {
  const asked = browser({});
  const art = createArt();
  art.offer(["core"], self);
  await vi.waitFor(() => expect(art.get().failed).toEqual(["core"]));
  const before = asked.length;
  art.offer(["core", "besaid"], self);
  expect(art.get().failed).toEqual([]);
  await vi.waitFor(() => expect(art.get().failed).toEqual(["core"]));
  expect(asked.length).toBeGreaterThan(before);
});
