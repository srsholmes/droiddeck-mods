#!/usr/bin/env python3
"""Turns the package on and off on a small invented game folder, following DroidDeck's CompanionGameFiles.kt
(files, then copies, each target recorded and its original kept; undone in reverse), and compares every byte.

    python3 install_test.py <mod folder>
"""
import hashlib
import json
import pathlib
import re
import shutil
import sys
import tempfile


def picture(root):
    return {p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() if p.is_file() else "folder" for p in root.rglob("*")}


class Install:
    def __init__(self, package, game, backups):
        self.package, self.game, self.backups, self.written = package, game, backups, []

    def write(self, rel, data):
        target, kept = self.game / rel, self.backups / rel
        if rel not in self.written:
            if target.exists():
                kept.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(target, kept)
            self.written.append(rel)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)

    def on(self, manifest, stop_after=None):
        steps = [(self.package / f["from"], f["to"], None) for f in manifest["install"]["files"]]
        steps += [(self.game / c["from"], c["to"], c.get("ifMissing")) for c in manifest["install"].get("copies", [])]
        for source, to, if_missing in steps[:stop_after]:
            if if_missing and (self.game / if_missing).exists():
                continue
            assert source.is_file(), f"{source} is missing"
            self.write(to, source.read_bytes())

    def off(self):
        for rel in reversed(self.written):
            target, kept = self.game / rel, self.backups / rel
            if kept.is_file():
                shutil.copyfile(kept, target)
                continue
            target.unlink()
            folder = target.parent
            while folder != self.game and not any(folder.iterdir()):
                folder.rmdir()
                folder = folder.parent
        self.written = []


def new_game(root):
    for rel, text in {"Content/Scripts/RoomManager.lua": 'Import "Color.lua"\n-- original\n', "Content/Scripts/Color.lua": "-- c\n",
                      "x64/Hades.exe": "exe", "x64Vk/Hades.exe": "vk"}.items():
        (root / rel).parent.mkdir(parents=True, exist_ok=True)
        (root / rel).write_text(text)


def same_version(package, version):
    """The version is written in three sources, and the committed program must be the one built from them."""
    for file, text in {"game/HadesDS/Exporter.lua": f'local VERSION = "{version}"', "game-src/launcher.c": f'"HadesDS {version};',
                       "game/bin/HadesDS.exe": f"HadesDS {version};"}.items():
        assert text.encode() in (package / file).read_bytes(), f"{file} is not version {version}"


def lost_record(package, manifest):
    """DroidDeck forgot the install (its data was cleared) but the game folder kept it, and it is turned on again.
    The game's own script must still be the one the stub loads, or the stub would load itself for ever."""
    with tempfile.TemporaryDirectory() as tmp:
        game = pathlib.Path(tmp, "game")
        new_game(game)
        original = (game / "Content/Scripts/RoomManager.lua").read_bytes()
        Install(package, game, pathlib.Path(tmp, "forgotten")).on(manifest)
        again = Install(package, game, pathlib.Path(tmp, "backup"))
        again.on(manifest)
        base = game / "Content/Mods/HadesDS/RoomManagerBase.lua"
        assert base.read_bytes() == original, "the stub loads itself"
        again.off()
        assert base.read_bytes() == original, "still the game's own script after turning off"


def main():
    package = pathlib.Path(sys.argv[1]).resolve()
    manifest = json.loads((package / "companion.json").read_text(encoding="utf-8"))
    assert len(manifest["description"]) <= 300 and len(manifest["name"]) <= 80
    assert set(manifest["permissions"]) <= {"commands", "game-files:read"}
    same_version(package, manifest["version"])
    lost_record(package, manifest)
    steps = len(manifest["install"]["files"]) + len(manifest["install"].get("copies", []))
    # None = the whole install; a number = DroidDeck was killed after that many steps
    for stop in [None, *range(steps + 1)]:
        with tempfile.TemporaryDirectory() as tmp:
            game, backups = pathlib.Path(tmp, "game"), pathlib.Path(tmp, "backup")
            new_game(game)
            before = picture(game)
            original = (game / "Content/Scripts/RoomManager.lua").read_bytes()
            install = Install(package, game, backups)
            install.on(manifest, stop)
            if stop is None:
                scripts = game / "Content/Scripts"
                stub = (scripts / "RoomManager.lua").read_text(encoding="utf-8")
                imports = re.findall(r'^Import "([^"]+)"', stub, re.M)
                assert imports, "the stub imports nothing"
                for name in imports:
                    assert (scripts / name).resolve().is_file(), f"the stub's {name} is not there"
                assert (scripts / imports[0]).read_bytes() == original, "the first import is not the game's own script"
                exe = manifest["install"].get("exe")
                for folder in ("x64", "x64Vk") if exe else ():
                    assert (game / folder / exe["with"]).is_file() and (game / folder / exe["replace"]).is_file()
            install.off()
            assert picture(game) == before, f"files differ after turning off (stopped after {stop})"
    print(f"install: ok, undone to the same bytes after a full install and after stopping at each of {steps + 1} points")


if __name__ == "__main__":
    main()
