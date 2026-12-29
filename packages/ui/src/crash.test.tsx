// @vitest-environment happy-dom
import { Boundary } from "@mods/kit/react";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

test("a tap on a crashed page starts it anew, without loading it again", () => {
  const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
  let broken = true;
  let starts = 0;
  function Page() {
    useState(() => starts++);
    if (broken) throw new Error("made up");
    return <p>the page</p>;
  }
  const host = document.createElement("div");
  act(() =>
    createRoot(host).render(
      <Boundary>
        <Page />
      </Boundary>,
    ),
  );
  expect(host.textContent).toContain("Tap to try again");
  act(() => host.querySelector("button")!.click());
  expect(host.textContent).toContain("Tap to try again"); // still broken: it says so again
  broken = false;
  const before = starts;
  act(() => host.querySelector("button")!.click());
  expect(host.textContent).toBe("the page");
  expect(starts).toBeGreaterThan(before);
  quiet.mockRestore();
});
