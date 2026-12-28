# Notices

This companion is MIT licensed, see `LICENSE`. It uses work by others. Their licences are in `licenses/`, which is part of the package too. The licences of React, the other libraries in the page and the shared packages are added by the build.

- **Underworld Companion**, Copyright (c) 2026 gbppimentel-dev, MIT licence ([text](licenses/underworld-companion-MIT.txt)), https://github.com/gbppimentel-dev/underworld-companion. `game-src/launcher.c` adapts how it starts the game and captures its output; `game/HadesDS/Exporter.lua` follows its sampling loop, menu tracking and restart after a load. Its game-derived catalog and art are not used.
- `HadesDS.exe` is built with llvm-mingw and contains parts of the mingw-w64 runtime and LLVM's compiler-rt, under their own permissive licences: [mingw-w64](https://github.com/mingw-w64/mingw-w64/blob/master/COPYING), [LLVM](https://github.com/llvm/llvm-project/blob/main/LICENSE.TXT).
- **Alegreya Sans SC** and **Spectral SC**, SIL Open Font License 1.1 ([text](licenses/AlegreyaSansSC-OFL.txt), [text](licenses/SpectralSC-OFL.txt)).
- **bcdec** by Sergii Kudlai, MIT licence, https://github.com/iOrange/bcdec: how BC7 pictures are unpacked, in `packages/art/src/bc7.ts`.
- Hades is a game and trademark of Supergiant Games, who have nothing to do with this package. It contains none of their scripts, text or art: the page reads pictures from the player's own install while it runs.
