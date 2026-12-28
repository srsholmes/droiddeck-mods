# droiddeck-mods

Bottom-screen companions for PC games running in [DroidDeck](https://github.com/Droid-Deck/DroidDeck) on the AYN Thor. One repo, one folder per game, shared packages underneath.

## Install a companion

In a terminal on the handheld (DroidDeck's desktop, or Termux), or on a computer with the handheld connected over adb:

```sh
# list them
curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh
# install one, or several, or "all"
curl -fsSL https://github.com/srsholmes/droiddeck-mods/releases/latest/download/install.sh | sh -s -- hades2
```

Then open **More > Companions** in DroidDeck, scroll to the end and tap **Import** next to the file. No terminal? Download the `.ddcompanion` file from the [latest release](https://github.com/srsholmes/droiddeck-mods/releases/latest) and pick it there with **Browse**.

Each companion's README in `mods/<id>` has pictures, what it needs and how to undo it.

## Working here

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
