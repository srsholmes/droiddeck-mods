# droiddeck-mods

Bottom-screen companions for PC games running in [DroidDeck](https://github.com/Droid-Deck/DroidDeck) on the AYN Thor. One repo, one folder per game, shared packages underneath.

## The companions

| Game                                                                    | Folder            | Shows                                             | Tried on the Thor |
| ----------------------------------------------------------------------- | ----------------- | ------------------------------------------------- | ----------------- |
| [Dead Cells](https://github.com/srsholmes/droiddeck-mods/pull/1)        | `mods/dead-cells` | run and gear, a map that fills in, timed doors    | yes, 60 fps       |
| [Hades II](https://github.com/srsholmes/droiddeck-mods/pull/2)          | `mods/hades2`     | doors, boon choices, build and combos, boss guide | in progress       |
| [Final Fantasy VII](https://github.com/srsholmes/droiddeck-mods/pull/3) | `mods/ff7`        | map with what is left, fight weaknesses           | not yet           |
| [Final Fantasy IX](https://github.com/srsholmes/droiddeck-mods/pull/4)  | `mods/ff9`        | fights, steals, abilities nearly learned          | not yet           |
| [Hades](https://github.com/srsholmes/droiddeck-mods/pull/5)             | `mods/hades`      | as Hades II                                       | not yet           |
| [Final Fantasy X](https://github.com/srsholmes/droiddeck-mods/pull/6)   | `mods/ffx`        | map with chests, turn order, weaknesses           | not yet           |

A folder arrives when its pull request is merged. Each has `docs/device-test.md` with how to install, check and undo it.

**Stack:** Bun workspaces, TypeScript, React 19, Tailwind 3, vitest. (Tailwind 4 needs Chromium 111 or newer; DroidDeck pages must run on 109.)

| Folder         | Holds                                                              |
| -------------- | ------------------------------------------------------------------ |
| `packages/kit` | the typed message format, the connection to DroidDeck, React hooks |
| `packages/ui`  | shared React parts and the Tailwind preset                         |
| `packages/cli` | the `companion` command: preview, check, screenshots, packing      |
| `game-link/`   | code the game-side mods share (C# client for now)                  |
| `template/`    | what a new mod starts from                                         |
| `mods/<id>`    | one companion per game                                             |

```sh
bun install
scripts/get-chromium-109.sh                       # once
bun run new my-game "My Game" <steam app id> <port>
bun install
cd mods/my-game && bun run dev                    # live preview with recorded messages
bun run check                                     # from the root: everything
cd mods/my-game && bun run pack                   # makes dist/<id>-<version>.ddcompanion
```

How to build a mod, and the rules: [AGENTS.md](AGENTS.md).

Started from [DroidDeck's companion template](https://github.com/Droid-Deck/DroidDeck-Companion-Template) (MIT). Shared code is MIT; a mod with its own `LICENSE` follows that one.
