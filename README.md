# droiddeck-mods

Bottom-screen companions for PC games running in [DroidDeck](https://github.com/Droid-Deck/DroidDeck) on the AYN Thor. One repo, one folder per game, shared packages underneath.

**Stack:** Bun workspaces, TypeScript, React 19, Tailwind 3, vitest. (Tailwind 4 needs Chromium 111 or newer; DroidDeck pages must run on 109.)

| Folder         | Holds                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------------- |
| `packages/kit` | the typed message format, the connection to DroidDeck, React hooks                             |
| `packages/ui`  | shared React parts and the Tailwind preset                                                     |
| `packages/cli` | the `companion` command: preview, check, screenshots, packing                                  |
| `game-link/`   | code the game-side mods share: `csharp` (modern .NET) and `csharp35` (old Unity, .NET 2.0/3.5) |
| `template/`    | what a new mod starts from                                                                     |
| `mods/<id>`    | one companion per game                                                                         |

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
