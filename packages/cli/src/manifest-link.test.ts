import { expect, test } from "vitest";
import { linkProblems } from "./manifest.ts";

test("a listening link needs a token and a port in our range", () => {
  expect(linkProblems({ listen: "tcp://127.0.0.1:27300", token: true }, [])).toEqual([]);
  expect(linkProblems({ listen: "tcp://127.0.0.1:8080" }, [])).toHaveLength(2);
  expect(linkProblems({ listen: "tcp://127.0.0.1:27300", connect: "tcp://127.0.0.1:27301", token: true }, [])).toHaveLength(1);
});

test("only a page that reads the game's files may leave the link out", () => {
  expect(linkProblems(undefined, ["game-files:read"])).toEqual([]);
  expect(linkProblems(undefined, [])).toHaveLength(1);
  expect(linkProblems({}, ["game-files:read"])).toHaveLength(1);
});
