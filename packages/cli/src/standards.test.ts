import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { checkStandards, headings, sourceProblems } from "./standards.ts";

const template = join(import.meta.dirname, "../../../template");
let repo = "";
/** A mod made from the template, as scripts/new-mod.ts makes one. */
function make(id: string) {
  const mod = join(repo, "mods", id);
  cpSync(template, mod, { recursive: true, filter: (p) => !/\/(node_modules|dist)$/.test(p) });
  change(id, "companion.json", (t) => t.replaceAll("my-game", id));
  change(id, "package.json", (t) => t.replaceAll("my-game", id));
  writeFileSync(join(repo, "README.md"), `| [A game](mods/${id}) |\n`);
}
function change(id: string, file: string, how: (text: string) => string) {
  const path = join(repo, "mods", id, file);
  writeFileSync(path, how(readFileSync(path, "utf8")));
}
const remove = (id: string, file: string) => rmSync(join(repo, "mods", id, file));
const add = (id: string, file: string, text = "x") => {
  const path = join(repo, "mods", id, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};
const check = (id: string) => checkStandards(join(repo, "mods", id));
beforeEach(() => void (repo = mkdtempSync(join(tmpdir(), "standards-"))));
afterEach(() => rmSync(repo, { recursive: true }));

test("the template keeps to the standards, and so does a mod made from it", async () => {
  expect(await checkStandards(template)).toEqual([]);
  make("celeste");
  expect(await check("celeste")).toEqual([]);
});

test("identity: author, name, id, package name, a row in the README, a port of its own", async () => {
  make("celeste");
  change("celeste", "companion.json", (t) =>
    t.replace("Simon Holmes", "me").replace('"My Game"', '"Celeste companion"').replace('"id": "celeste"', '"id": "other"'),
  );
  change("celeste", "package.json", (t) => t.replace("@mods/celeste", "@mods/other"));
  cpSync(join(repo, "mods/celeste"), join(repo, "mods/second"), { recursive: true });
  writeFileSync(join(repo, "README.md"), "nothing");
  const problems = (await check("celeste")).join("\n");
  for (const part of [
    'author is "me"',
    'name is "Celeste companion"',
    'id is "other", should be "celeste"',
    '"@mods/celeste"',
    "no row that links to mods/celeste",
    "also that of mods/second",
  ])
    expect(problems).toContain(part);
});

test("ff7 keeps the id it is installed under", async () => {
  make("ff7");
  expect((await check("ff7"))[0]).toContain('should be "ff7-ds"');
  change("ff7", "companion.json", (t) => t.replace('"id": "ff7"', '"id": "ff7-ds"'));
  expect(await check("ff7")).toEqual([]);
});

test("licences: MIT with the holder or GPL-3.0, others' notices may stand beside it", async () => {
  make("celeste");
  change("celeste", "LICENSE", (t) => t.replace("Simon Holmes", "srsholmes"));
  expect((await check("celeste"))[0]).toContain('no line "Copyright (c) <year> Simon Holmes"');
  change("celeste", "LICENSE", (t) => t.replace("2026 srsholmes", "2026 Someone Else\nCopyright (c) 2027 Simon Holmes"));
  expect(await check("celeste")).toEqual([]);
  add("celeste", "LICENSE", "                    GNU GENERAL PUBLIC LICENSE\n                       Version 3, 29 June 2007\n");
  expect(await check("celeste")).toEqual([]);
  add("celeste", "LICENSE", "All rights reserved");
  expect(await check("celeste")).toEqual(["LICENSE: neither MIT nor GPL-3.0"]);
  remove("celeste", "LICENSE");
  remove("celeste", "NOTICES.md");
  for (const file of ["NOTICES.md", "react-MIT.txt", "OFL-cinzel.txt", "Cinzel-OFL.txt"]) add("celeste", `licenses/${file}`);
  const problems = (await check("celeste")).join("\n");
  for (const part of ["LICENSE is missing", "NOTICES.md is missing", "licenses/NOTICES.md: move", "react-MIT.txt: delete", "OFL-cinzel.txt: name it"])
    expect(problems).toContain(part);
  expect(problems).not.toContain("Cinzel-OFL.txt:");
});

test("documents: title, status, and the headings in order", async () => {
  make("celeste");
  change("celeste", "README.md", (t) => t.replace("# My Game", "# My Game companion").replace("**Status:", "**").replace("## Undo", "## Turn it off"));
  add("celeste", "docs/plan.md");
  add("celeste", "docs/screenshots/both-screens.jpg");
  const problems = (await check("celeste")).join("\n");
  for (const part of ['without "companion"', '"**Status:"', 'no heading "## Undo"', "docs/plan.md: only docs/screenshots"]) expect(problems).toContain(part);
  expect(problems).not.toContain("docs/screenshots:");
});

test("headings may have others between them, but not swap places", () => {
  const wanted = ["1. Back up the save", "2. Install"];
  expect(headings("a.md", "# T\n## 1. Back up the saves\n## Good to know\n## 2. Install\n", wanted)).toEqual([]);
  expect(headings("a.md", "## 2. Install\n## 1. Back up the save\n", wanted)[0]).toContain("in this order");
  expect(headings("a.md", "## 1. Back up the save\n```\n## 2. Install\n```\n", wanted)).toEqual(['a.md: no heading "## 2. Install"']);
});

test("no preview code in the page, except for the player's own files", () => {
  const of = (file: string, text: string) => sourceProblems(file, text, "celeste");
  expect(of("src/app.tsx", 'const first = new URLSearchParams(location.search).get("fixture");')).toHaveLength(1);
  expect(of("src/app.tsx", "const start = preview(location.search);")).toHaveLength(1);
  expect(of("src/main.tsx", 'if (new URLSearchParams(location.search).has("art")) start();')).toEqual([]);
  expect(of("src/main.tsx", 'const q = new URLSearchParams(location.search); q.has("art"); q.get("fixture");')).toHaveLength(1);
  expect(of("src/app.tsx", "location.reload();")).toEqual([]);
});

test("storage keys start with the folder's name", () => {
  const of = (text: string) => sourceProblems("src/a.ts", text, "gta-3");
  expect(of('useSwitch("show-packages"); useSwitch("show-packages")')).toHaveLength(1);
  expect(of('const KEY = "seen";\nlocalStorage.getItem(KEY)')[0]).toContain('"seen" should start with "gta-3."');
  expect(of('createSettings<{ ahead: boolean }>("settings", { ahead: false })')).toHaveLength(1);
  expect(of('readStored("gta-3.packages", yes, { was: "show-packages" }); writeStored(`gta-3.slot.${n}`, 1); readStored(key, yes)')).toEqual([]);
});
