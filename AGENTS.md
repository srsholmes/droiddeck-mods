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
4. the README has pictures and the install line
5. the built page in Chromium 109 (the Thor's version) for every fixture, at the panel's size and in portrait: no errors, no blank page, nothing cut off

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

**README of a mod** (checked): start from `template/README.md`. It has at least one picture from `docs/screenshots/` and the install line with the mod's `id`. Pictures are of the bottom screen on the Thor with the game running, under 1 MB each, with a text saying what they show, and without account names. They are the one place where the game's art may be in the repo; they are not part of the package.

## Where things go

Inside `mods/<id>/`:

| File                         | Holds                                                                                                           |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `src/protocol.ts`            | every message, its fields and their meaning. The only definition: types, checks and the game-side mod follow it |
| `src/companion.ts`           | the typed hooks. Leave it alone                                                                                 |
| `src/app.tsx`                | which screen shows when. No drawing                                                                             |
| `src/main.css`               | the game's colours and fonts as CSS variables; everything else is Tailwind classes                              |
| `src/screens/<name>.tsx`     | one screen per file                                                                                             |
| `src/logic/*.ts`             | rules and recommendations as pure functions, each with a `.test.ts`. No React                                   |
| `src/data/*`                 | static facts and written guidance, each with its source                                                         |
| `fixtures/<situation>.jsonl` | messages for one situation: `boss-low-health`, `shop`, `between-runs`. `{"wait": 500}` pauses                   |
| `game/`                      | files copied into the game's folder                                                                             |
| `game-src/`                  | source of the game-side mod, with its build script                                                              |
| `game-files/`                | your own copy of the game's files for the preview. Git-ignored, never commit or ship it                         |

## Adding something to a screen

1. Find out whether the game can provide it. Read the real value in the running game before drawing it.
2. Add the field to `src/protocol.ts` with a comment: unit, range, when it is missing.
3. Add it to a fixture, including a situation where it is missing. Prefer lines recorded from the real game.
4. Send it from the game-side mod.
5. Draw it. Put decisions in `src/logic` with a test.
6. `bun run check`, then look at the pictures.

## Rules

**Messages**

- Each message is one line: `{"t": topic, "v": 1, "session": id, "seq": n, ...fields}`. New `session` per game start; the page then forgets everything.
- Full state of a topic, never a difference. Send on change, at most twice a second. On every connection send the token line first, then the latest of each topic, `hello` first.
- Send `{"t": "beat"}` when nothing was sent for 2 seconds. After 6 silent seconds `useLink()` says `stale`.
- Unknown value: leave the field out. Never send `0` or `""` for unknown.
- Changing a field's meaning or removing one: raise `version`. Adding an optional field: no change needed.

**In the game**

- Never slow the game down: read on the game thread, copy into plain data, send from a background thread. Time it. Reading once a second is usually enough.
- Never crash the game: catch everything, stop after three failures in a row.
- Read only, unless the companion is meant to send commands. Commands go in `commands` in the protocol and need the `commands` permission.
- C# games: use `game-link/csharp/CompanionLink.cs`; it does the token, replay, change detection and heartbeat.
- Pin mod loaders in `install.downloads` with their sha256; do not copy them into the repo.

**On the page**

- Chromium 109: Tailwind stays on version 3, no CSS `@scope`, `:has()` is fine. No network: fonts and pictures are bundled or read from the game with `useGameFile`.
- 538x405 CSS px, touch, read at a glance during a fight: big text, few things, targets of at least 44 px.
- Draw waiting, stale, between-runs and unknown states on purpose.
- Lists scroll inside themselves. Mark a deliberately cropped picture with `data-clip`.
- Never ship or commit the game's art, sounds or text (screenshots in `docs/screenshots/` are fine). Read them from the player's own install.
- Do not spoil: show explored rooms and unlocked items only, unless the player asked otherwise.

**Before saying it is done**

- Say what was tested where: on the Mac with fixtures, or on the device in the real game. They are not the same.
- Back up saves before the first run with a mod loader, test in a spare slot, and put the game back afterwards.

Package format and page API: https://github.com/Droid-Deck/DroidDeck/blob/main/docs/development/bottom-screen-companion-api.md
