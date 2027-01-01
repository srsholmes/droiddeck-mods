# Notices

This companion is MIT licensed, see `LICENSE`. It uses work by others. Their licences are in `licenses/`, which is part of the package too. The licences of React and the other libraries in the page are added by the build.

| From                                                                                                                                     | Licence                   | What                                                                                      | Where                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------- |
| [BaileyPillon/spira-companion-releases](https://github.com/BaileyPillon/spira-companion-releases)                                        | MIT                       | How to find and open the game                                                             | `game-link/native/plat_win.c`             |
| [Spyro-Reignited-Trilogy-Better-Presence](https://github.com/TheUnknownMurda/Spyro-Reignited-Trilogy-Better-Presence) by TheUnknownMurda | MIT                       | Names of the levels and how much there is in each; which fields of the game hold the save | `src/data/levels.ts`, `game-src/fields.h` |
| [Grenze](https://github.com/Omnibus-Type/Grenze)                                                                                         | SIL Open Font License 1.1 | The font of the titles                                                                    | `src/fonts/`                              |
| [Fredoka](https://github.com/hafontia/Fredoka-One)                                                                                       | SIL Open Font License 1.1 | The font of everything else                                                               | `src/fonts/`                              |

Facts only, no code and no tables, were learned from these. They are not part of this companion:

- LiveSplit scripts for the Steam version, such as [spyro-rt-autosplitter](https://github.com/KatieZeldaKat/spyro-rt-autosplitter): its size in memory and where its world is
- THarrisonDev's Archipelago client for the game: that the nine saves are three for each game, and that the game names the one being played as `slot.index` and `game.index`

`game/SPYRODS/SPYRODS.exe` is built with mingw-w64 and GCC and contains parts of their runtimes, under their own terms: [mingw-w64](https://github.com/mingw-w64/mingw-w64/blob/master/COPYING), and libgcc under the GPL with the [GCC Runtime Library Exception](https://www.gnu.org/licenses/gcc-exception-3.1.html).

The pictures of the page are our own renders. Spyro Reignited Trilogy, its art, names and texts belong to Activision and Toys for Bob. None of its art or files are in this repository or in the package. This is a fan project without any tie to them.
