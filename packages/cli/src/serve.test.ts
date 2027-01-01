import { expect, test } from "vitest";
import { requestPath } from "./serve.ts";

test("a request path keeps its slashes, on Windows too", () => {
  expect(requestPath("/")).toBe("/");
  expect(requestPath("/page/index.html")).toBe("/page/index.html");
  expect(requestPath("/dev/fixture/run%20start")).toBe("/dev/fixture/run start");
});

test("no way out of the page's folder, with either slash", () => {
  expect(requestPath("/page/%2e%2e/%2e%2e/secret")).toBe("/secret");
  expect(requestPath("/page/..%5C..%5Csecret")).toBe("/secret");
});
