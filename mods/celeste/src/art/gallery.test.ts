import { afterEach, expect, test, vi } from "vitest";
import { Gallery } from "./gallery.ts";
import { Writer } from "./write.ts";

afterEach(() => vi.unstubAllGlobals());

test("a read that fails while the game starts is tried again, and the problem is taken back", async () => {
  const files: Record<string, ArrayBuffer> = {
    "Gui.meta": new Writer()
      .i32(1)
      .text("")
      .i32(0)
      .i16(1)
      .text("Gui0")
      .i16(1)
      .text("menu\\play")
      .i16(0)
      .i16(0)
      .i16(1)
      .i16(1)
      .i16(0)
      .i16(0)
      .i16(1)
      .i16(1)
      .file(),
    "Gui0.data": new Writer().i32(1).i32(1).u8(0).u8(1, 1, 2, 3).file(),
  };
  const fails = ["Gui.meta", "Gui0.data"]; // each once
  const readGameFile = async (path: string) => {
    const name = path.split("/").pop()!;
    if (fails.includes(name)) {
      fails.splice(fails.indexOf(name), 1);
      throw new Error(`${name} not there yet`);
    }
    return files[name]!;
  };
  vi.stubGlobal("window", { droiddeck: { readGameFile } });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => ({ putImageData: () => undefined }) }) });
  vi.stubGlobal("ImageData", class {});
  vi.spyOn(console, "warn").mockImplementation(() => undefined);

  const gallery = new Gallery(1);
  gallery.open = true;
  const problems = new Set<string>();
  gallery.subscribe(() => problems.add(gallery.problem));
  gallery.want("Gui", ["menu/play"]);
  await vi.waitFor(() => expect(gallery.has("menu/play")).toBe(true));
  await vi.waitFor(() => expect(gallery.problem).toBe(""));
  expect([...problems].join()).toContain("Gui0.data not there yet");
});
