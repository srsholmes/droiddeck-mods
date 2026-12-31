// @vitest-environment happy-dom
// Reading the game's files when they do not answer as they should.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const NAMES = ["minimap", "covered", "sprites", "tiles"];
/** An archive with the four pictures, each of one byte. */
const zip = Buffer.concat(
  NAMES.map((n) => {
    const name = `graphics/${n}.png`;
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt32LE(1, 18);
    head.writeUInt16LE(name.length, 26);
    return Buffer.concat([head, Buffer.from(name), Buffer.from("x")]);
  }),
);
const FONT = '<font_metadata><width>8</width><height>8</height><chars><range start="0x41" end="0x41"/></chars></font_metadata>';
let answers: (() => Promise<Response>)[];
const whole = () => Promise.resolve(new Response(new Uint8Array(zip)));
let root: Root;
let useArt: typeof import("./files.ts").useArt;
let usePicture: typeof import("./files.ts").usePicture;

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  answers = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(() => (answers.shift() ?? whole)()),
  );
  vi.stubGlobal("createImageBitmap", async () => ({ width: 128, height: 8 }));
  const pen = {
    drawImage() {},
    getImageData: (_x: number, _y: number, width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(4 * width * height) }),
  };
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      getContext = () => pen;
    },
  );
  vi.stubGlobal(
    "FontFace",
    class {
      load = async () => this;
    },
  );
  Object.defineProperty(document, "fonts", { configurable: true, value: { add() {} } });
  window.droiddeck = {
    info: { gameFiles: true },
    gameFileUrl: (p: string) => p,
    readGameFile: async (p: string) => (p.endsWith("meta") ? new TextEncoder().encode(FONT) : new Uint8Array(1)).buffer,
  } as never;
  ({ useArt, usePicture } = await import("./files.ts"));
  document.body.innerHTML = '<div id="app"></div>';
  root = createRoot(document.querySelector("#app")!);
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
function Page() {
  const { state, why } = useArt(true);
  return [state, why, NAMES.map((n) => usePicture(n as "tiles")).filter(Boolean).length].join("|");
}
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const seen = () => document.body.textContent;

test("all four pictures come from one request", async () => {
  await act(async () => root.render(<Page />));
  await pass(100);
  expect(seen()).toBe("ready||4");
  expect(fetch).toHaveBeenCalledTimes(1);
});
test("an error and an archive that ends early are each followed by another try, and then it says so", async () => {
  answers = [() => Promise.resolve(new Response("", { status: 503 })), () => Promise.resolve(new Response("PK\x03\x04"))];
  await act(async () => root.render(<Page />));
  await pass(100);
  expect(seen()).toContain("503");
  await pass(20_000);
  expect(seen()).toContain("ended early");
  await pass(20_100);
  expect(seen()).toBe("ready||4");
});
test("a request that never answers is given up and tried again", async () => {
  answers = [() => new Promise<never>(() => {})];
  await act(async () => root.render(<Page />));
  await pass(15_100);
  expect(seen()).toContain("did not answer");
  await pass(20_100);
  expect(seen()).toBe("ready||4");
});
