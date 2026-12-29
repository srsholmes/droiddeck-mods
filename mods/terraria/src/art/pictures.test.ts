import { afterEach, expect, test, vi } from "vitest";
import { Album } from "./pictures.tsx";

afterEach(() => vi.unstubAllGlobals());

test("a picture that could not be read is asked for again when the game speaks", async () => {
  const asked: string[] = [];
  const readGameFile = async (path: string): Promise<ArrayBuffer> => {
    asked.push(path);
    throw new Error("not there yet");
  };
  vi.stubGlobal("window", { droiddeck: { readGameFile } });
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const album = new Album();
  album.open = true;
  album.want("Logo");
  await vi.waitFor(() => expect(album.missing).toBe(1));
  album.want("Logo");
  expect(asked).toHaveLength(1); // remembered as missing
  album.retry();
  await vi.waitFor(() => expect(asked).toEqual(["Content/Images/Logo.xnb", "Content/Images/Logo.xnb"]));
  await vi.waitFor(() => expect(album.missing).toBe(1));
});
