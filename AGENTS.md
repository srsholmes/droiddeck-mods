# Making a DroidDeck companion in this repo

A companion is a page on the handheld's bottom screen plus a small mod inside the game that feeds it live data over a local socket. DroidDeck hosts both.

```
game process: game-side mod --one JSON line per message--> DroidDeck --> page (React)
                    both follow mods/<id>/src/protocol.ts
```

Start one with `bun run new <id> "<Game Name>" <steam app id> <port>`, then `bun install`.

## Working side by side

- One mod, one git worktree, one branch (`mod/<id>`), one pull request into `main`.
- Stay inside `mods/<id>/`. Look in `packages/` before writing a helper: it may exist.
- Code a second mod needs moves to `packages/` (page) or `game-link/` (game side), with a test. Other branches use those too, so add; don't rename or change behaviour. Put it in its own commit.
- Never import one mod from another.
- `bun.lock` conflicts: take `main`'s file and run `bun install`.
- The pull request says what it does, what was tested and where, what is unproven, how to install it and how to undo it.

## The loop

In the mod's folder, run `bun run check` after every change. It takes seconds, needs no device, and is the definition of "it works on the Mac":

1. types
2. `companion.json` against DroidDeck's rules
3. every fixture line against `src/protocol.ts`, and every topic used by a fixture
4. the README has the picture of both screens and the install line
5. the built page in Chromium 109 (the Thor's version) for every fixture, at the panel's size and in portrait: no errors, no blank page, nothing cut off
6. the standards below, as far as a program can check them

Then **look at the pictures** in `dist/shots/`. The check cannot tell whether a screen is ugly or wrong.

From the root: `bun run test` (vitest), `bun run format`, and before pushing `bun run check`, which runs everything for every mod (`bun run check <id>` for one, `--since origin/main` for those your branch can affect). Never name a package script `fmt`: `bun fmt` on an older Bun would call itself forever.

Other commands in a mod: `bun run dev` (live preview), `bun run pack` (makes the `.ddcompanion` file).

## Releases

Merging releases. On every push to `main`, after the checks, CI packs every mod and compares each package with its last release. Those that differ get a new version and a release `<id>-<version>`; the others keep theirs. The release `companions` (always the latest) holds the newest package of all of them, where `install.sh` and the README links find it. Nobody raises versions, tags or uploads by hand.

- What counts is the package. A change in `packages/` or a newer library releases every mod whose page contains it; a README, a test or a tool used only here releases nothing.
- The commits since the last release that touch the mod, or a shared package in its page, decide the new version ([semver](https://semver.org)):

  | A commit starts with                                        | From 1.0.0 on | Before 1.0.0  |
  | ----------------------------------------------------------- | ------------- | ------------- |
  | `feat!:`, `fix!:` ..., or has a line `BREAKING CHANGE: ...` | 1.2.3 → 2.0.0 | 0.1.3 → 0.2.0 |
  | `feat:` or `feat(hades2):`, something new for the player    | 1.2.3 → 1.3.0 | 0.1.3 → 0.2.0 |
  | anything else                                               | 1.2.3 → 1.2.4 | 0.1.3 → 0.1.4 |

- The release tags hold the versions; CI writes the new one into the package. The `version` in `companion.json` is where a mod starts and can stay as it is. Raise it only to skip ahead, to 1.0.0 for example. The game side reports the version it was built with, so in Setup it can be older than the package.
- The summary of a pull request's check has a table of what merging it releases.
- A released version never changes. Fix it with a new one.
- `bun run release:build` makes everything a release would hold in `dist/release/`. Each pull request has the same files as the artifact `companions`, to try on the device.
- `companions.json` in the latest release has entries ready for DroidDeck's own catalog; they only lack the `screenshot`.

**README of a mod** (checked): start from `template/README.md`. Its first picture is `docs/screenshots/both-screens.jpg`: the game on the top screen and the companion below it, at the same moment. Take a screenshot of each screen and run `bun run companion both <top.png> <bottom.png>` in the mod's folder. After it may come pictures of the bottom screen alone, and it has the install line with the mod's `id`. Pictures are from the Thor with the game running, under 1 MB each, with a text saying what they show, and without account names. They are the one place where the game's art may be in the repo; they are not part of the package.

## Where things go

Inside `mods/<id>/`:

| File                         | Holds                                                                                                                                         |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/protocol.ts`            | every message, its fields and their meaning. The only definition: types, checks and the game-side mod follow it                               |
| `src/companion.ts`           | the typed hooks. Leave it alone                                                                                                               |
| `src/app.tsx`                | which screen shows when. No drawing                                                                                                           |
| `src/main.css`               | the game's colours and fonts as CSS variables; everything else is Tailwind classes                                                            |
| `src/screens/<name>.tsx`     | one screen per file                                                                                                                           |
| `src/logic/*.ts`             | rules and recommendations as pure functions, each with a `.test.ts`. No React                                                                 |
| `src/data/*`                 | static facts and written guidance, each with its source                                                                                       |
| `fixtures/<situation>.jsonl` | messages for one situation: `boss-low-health`, `shop`, `between-runs`. `{"wait": 500}` pauses, `{"tap": "Map"}` presses that button           |
| `fixtures/variants.json`     | the same situations after the player chose something: `{"no-health": {"store": {"my-game.places": {"health": "top"}}, "fixtures": ["boss"]}}` |
| `game/`                      | files copied into the game's folder                                                                                                           |
| `game-src/`                  | source of the game-side mod, with its build script                                                                                            |
| `game-files/`                | your own copy of the game's files for the preview. Git-ignored, never commit or ship it                                                       |

## Adding something to a screen

1. Find out whether the game can provide it. Read the real value in the running game before drawing it.
2. Add the field to `src/protocol.ts` with a comment: unit, range, when it is missing.
3. Add it to a fixture, including a situation where it is missing. Prefer lines recorded from the real game.
4. Send it from the game-side mod.
5. Draw it. Put decisions in `src/logic` with a test.
6. `bun run check`, then look at the pictures.

## What is shared

Look here before writing it again. Each has comments and tests that show its use.

| From                | Take                                                                                                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@mods/kit`         | `defineProtocol`, `v`, `readStored` and `writeStored` (never throw, `was` moves a renamed key)                                                                      |
| `@mods/kit/react`   | `createCompanion`, `createSettings` (the player's choices, no provider), `createPlaces` and `useTellGame` (what shows on top, here or on both), `useOtherVersion`   |
| `@mods/ui`          | `LinkGate`, or `useLinkWords`, `useSilence`, `SilenceNote` and `UNSUPPORTED` for a look of your own; `Notice`, `Tabs`, `Meter`, `PlacePicker`; `useSize`, `useDrag` |
| `@mods/art`         | `unpack` for whole or partial BC1, BC2, BC3 and BC7 pictures, `bc1` to `bc7` for one block, `lz4`, `lz4Into`, `rgbaToUrl`, `createShelf`, `readBlocks`              |
| `@mods/art/react`   | `usePiece`: a picture of a shelf, asked for by showing it                                                                                                           |
| `@mods/cli/testing` | `checkBuilt`, `checkVersion`, `checkPort` for a shipped binary; `startHelper`, `until`, `replaceFile` for a game side that is a program of its own                  |
| `game-link/vbf`     | pieces of a Square Enix archive (VBF) copied to the mod's own cache, for `readBlocks`                                                                               |
| `game-link/`        | the game side's end of the link                                                                                                                                     |

Share behaviour, not looks: each game draws its own tabs, maps and waiting screen. Containers of one game's files, map cameras and advice stay in the mod.

## One standard

`bun run check` tests the lines marked (checked).

**Names**

- The folder, the `id` in `companion.json` and `@mods/<folder>` in `package.json` are the same (checked). `name` is the game's name, without "companion" (checked). `author` is `Simon Holmes` (checked).
- Exception: `ff7` keeps the id `ff7-ds`. It is installed under that id, and DroidDeck would take another one for a new companion.
- Every link has a port of its own (checked). Raise the patch version of every package that goes to the Thor for a test, in `companion.json` and in the game side; `checkVersion` ties the two. Releases get their version from CI, see Releases.
- Ask only for permissions the page uses.

**Licences**

- `LICENSE`: MIT with `Copyright (c) <year> Simon Holmes`, or GPL-3.0 when GPL code is used (checked). `dead-cells` and `ff6` keep the holder `Droid-Deck`. Never remove another author's notice.
- `NOTICES.md` in the mod's root names others' work and whose game it is (checked). Their licence texts are in `licenses/`, a font's as `<Font>-OFL.txt`. The build adds the texts of React, the other page libraries and the shared packages.

**Files**

- Loose in `src/` are only `app.tsx`, `companion.ts`, `main.tsx`, `main.css`, `protocol.ts`, `index.html`, `settings.ts` and tests of the game side. Shared drawing goes to `src/parts/`, reading the game's files to `src/art/`.
- `app.tsx` chooses a screen and draws nothing. `companion.ts` is the template's file.
- No preview code in the page, such as reading `location.search` (checked). A fixture opens a tab with a line `{"tap": "Map"}`. Only `?art` in `main.tsx` may stay.
- Storage keys are `<folder>.<name>` (checked where the key is written out).
- A test beside each rule: `logic/x.ts` and `logic/x.test.ts`. The game side's own tests are in `game-src/test/`, the page-side test of it is `src/game-side.test.ts`.
- A binary in `game/` has `game-src/built.sha256`, written by its build script and tested with `checkBuilt`. Build scripts find their tools on the PATH, with a variable to say otherwise.

**Messages of a new mod**

- `hello.exporter` is the version of the game side, `hello.game` that of the game, `status.stage` how far it got. The template has them.
- Mods from before this rule keep their topic names. Do not "fix" them: it takes a new build and a new test on the device and gives the player nothing.

**Words**

| When                      | Title                                 | Text                                                                   |
| ------------------------- | ------------------------------------- | ---------------------------------------------------------------------- |
| Nothing yet               | Waiting for `<Game>`                  | one line saying what to do; after two minutes, which log file says why |
| The port is taken         | Another companion is in the way       | Close it, then start the game again.                                   |
| Quiet for 6 seconds       | No signal for 1:05                    | over the last screen, dimmed                                           |
| Unknown game version      | This game version isn't supported yet | The game itself is fine. Nothing is read from it.                      |
| Page and game side differ | The companion was updated             | Close the game and start it again.                                     |

- Take them from `@mods/ui`, not by hand. A mod may hide live values instead of dimming them.
- The screen about the connection is called **Setup**: how far the link got, versions, the log file, switches.
- Spoilers are off until asked for, and the switch says what it shows.

**Documents**

- `README.md`: `# <Game>`, a line starting with `**Status:` that says which version ran on the Thor, then What it shows / Needs / Install / Undo / Working on it. More headings may stand between them (checked).
- `docs/` holds only `screenshots/` (checked). Plans, reviews, test lists and what was found out about the game go in the pull request, as its text or a comment. What a player needs (where the save is, which log to send) goes in the README; what the next person needs to change the code goes in a comment next to it.
- A link back to the main page under the title (checked).
- One row in the table of the repo's README, with the picture of both screens, a link to the mod and its install name (checked). When two branches both added one, keep both.

**Pull requests**

- Title: `<Game>: <what it shows>`, without "companion" or "Add the".
- Headings, leaving out only empty ones: What it does / On the Thor (pictures) / Tested on the Thor / Tested on the Mac / Unproven / Install / Undo / Left out. "Tested on the Thor" lists only what really ran there.

## Rules

**Messages**

- Each message is one line: `{"t": topic, "v": 1, "session": id, "seq": n, ...fields}`. New `session` per game start; the page then forgets everything.
- Full state of a topic, never a difference. Send on change, at most twice a second. On every connection send the token line first, then the latest of each topic, `hello` first.
- Send `{"t": "beat"}` when nothing was sent for 2 seconds. After 6 silent seconds `useLink()` says `stale`.
- Unknown value: leave the field out. Never send `0` or `""` for unknown.
- Changing a field's meaning or removing one: raise `version`. Adding an optional field: no change needed.

**In the game**

- Never slow the game down: read on the game thread, copy into plain data, send from a background thread. Where there is none (Lua in Hades II), send on the game thread with a non-blocking socket, a bounded number of sends per frame, and log lines written to disk only in quiet moments. Time it, and log which part the slowest frame was in. Reading once a second is usually enough.
- Never crash the game: catch everything, stop after three failures in a row.
- Read only, unless the companion is meant to send commands. Commands go in `commands` in the protocol and need the `commands` permission.
- C# games: compile `game-link/csharp/*.cs`. `CompanionLink` does the token, replay, change detection and heartbeat, `Part` turns off what keeps failing, `ModLog` is the log. Unity 4 and 5 (.NET 2.0/3.5): `game-link/csharp35`.
- Games that can't be modded from inside: a helper in C on `game-link/native`, which starts the game, reads it from outside within a budget, and sends. See its README.
- A change in `game-link/` means rebuilding every mod that uses it and trying them on the Thor again.
- Hiding a part of the game's own screen is the player's choice and starts as "both". The page repeats the choice every 5 seconds; the game side shows everything again when it has heard nothing for 15 seconds, when the link drops and when the companion stops. Never save it into the game's settings.
- Every page works with each part on and off: `fixtures/variants.json` has each part on top alone and all of them, and the parts that stay fill the space.
- Pin mod loaders in `install.downloads` with their sha256; do not copy them into the repo.

**On the page**

- Chromium 109: Tailwind stays on version 3, no CSS `@scope`, `:has()` is fine. No network: fonts and pictures are bundled or read from the game with `useGameFile`.
- A page's stylesheet holds only the class names in the files bundled into it. Write them out in full (`pt-4`, not `pt-${n}`), and not in a TypeScript `enum`: the bundler copies its values and leaves its file out, so the styles would be missing.
- 538x405 CSS px, touch, read at a glance during a fight: big text, few things, targets of at least 44 px.
- Draw waiting, stale, between-runs and unknown states on purpose.
- Mark pictures that carry meaning with `data-icon`. The check then fails when one lies over text or another picture, when texts overlap, and when something is outside the screen. `data-over` marks a badge laid on a picture on purpose.
- Lists scroll inside themselves. Mark a deliberately cropped picture with `data-clip`.
- Never ship or commit the game's art, sounds or text (screenshots in `docs/screenshots/` are fine). Read them from the player's own install.
- Do not spoil: show explored rooms and unlocked items only, unless the player asked otherwise.

**Before saying it is done**

- Say what was tested where: on the Mac with fixtures, or on the device in the real game. They are not the same.
- Back up saves before the first run with a mod loader, test in a spare slot, and put the game back afterwards.

Package format and page API: https://gitlab.com/droiddeck/DroidDeck/-/blob/main/docs/development/bottom-screen-companion-api.md
