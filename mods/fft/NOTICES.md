# Notices

This companion is MIT licensed, see `LICENSE`. It uses work by others. Their licences are in `licenses/`, which is part of the package too.

| From                                                                                                 | Licence                             | What                                                                                       | Where                                                                  |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| [ivalice-trainer](https://github.com/cqagc/ivalice-trainer) by cqagc                                 | MIT                                 | How the game lays out its units and roster; which portrait and name belongs to whom        | `game-src/addr.h`, `game-src/game.c`, `src/logic/faces.ts`, `label.ts` |
| [FF16Tools](https://github.com/Nenkai/FF16Tools) by Nenkai                                           | MIT                                 | The archive and table formats                                                              | `src/archive/pack.ts`, `nex.ts`                                        |
| [fftivc-nex-layouts](https://github.com/Nenkai/fftivc-nex-layouts) by Nenkai                         | MIT                                 | The columns of the game's text tables                                                      | `src/archive/nex.ts`                                                   |
| [libdeflate](https://github.com/ebiggers/libdeflate) by Eric Biggers, with GDeflate by NVIDIA        | MIT; NVIDIA's part under Apache-2.0 | The GDeflate unpacker. **Changed:** written anew in TypeScript after `gdeflate_decompress` | `src/archive/gdeflate.ts`; its test data was packed with the original  |
| [bcdec](https://github.com/iOrange/bcdec) by Sergii Kudlai                                           | MIT                                 | The BC7 picture decoder and its tables, written anew in TypeScript                         | `packages/art/src/bc7.ts`                                              |
| [spira-companion-releases](https://github.com/BaileyPillon/spira-companion-releases) by BaileyPillon | MIT                                 | How to find the running game and open it for reading                                       | `game-link/native/plat_win.c`                                          |
| [Alegreya Sans](https://github.com/huertatipografica/Alegreya-Sans) by Huerta Tipográfica            | SIL Open Font License 1.1           | The letters                                                                                | `src/fonts/`                                                           |

The paper, wood and leather, the hall and the little knight were drawn for this companion.

Not used: Nenkai's `fftivc.utility.modloader`, whose repository forbids use by AI tools.

FINAL FANTASY TACTICS, its pictures and texts belong to Square Enix. None of its pictures, tables or program are in this repository or the package; the job rules in `src/data/jobs.ts` are numbers and job names. The page reads names and portraits from the player's own installed game while it runs and stores none of them. This is a fan project without any tie to Square Enix.
