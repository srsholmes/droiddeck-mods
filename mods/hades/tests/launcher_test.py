#!/usr/bin/env python3
"""Runs the shipped HadesDS.exe under Wine, between a stand-in for the game and a stand-in for DroidDeck.

    python3 launcher_test.py <mod folder>      needs wine and x86_64-w64-mingw32-gcc
"""
import json
import os
import pathlib
import shutil
import socket
import subprocess
import sys
import tempfile
import time

HERE = pathlib.Path(__file__).resolve().parent
TOKEN = "a-secret-token"


def line(topic, seq, **body):
    return json.dumps({"t": topic, "v": 1, "session": "s1", "seq": seq, **body}, separators=(",", ":"))


def hello(seq, state="ok"):
    return line("hello", seq, game="hades", state=state)


def with_build(text):
    return text[:-1] + ',"build":"4711"}'


def until(true, what):
    for _ in range(200):
        try:
            if true():
                return
        except FileNotFoundError:
            pass  # between two looks
        time.sleep(0.05)
    raise AssertionError(f"waited in vain for {what}")


class Game:
    """One start of the launcher in a Steam-like folder."""

    def __init__(self, root, mod, env, *args):
        self.bin = root / "steamapps/common/Hades/x64"
        self.bin.mkdir(parents=True)
        (root / "steamapps/appmanifest_1145360.acf").write_text('"AppState"\n{\n\t"buildid"\t\t"4711"\n}\n')
        shutil.copy(mod / "game/bin/HadesDS.exe", self.bin)
        shutil.copy(root.parent / "fake.exe", self.bin / "Hades.exe")
        (self.bin.parent / "HadesDS-hide.lua").write_text('return "9 money"\n')
        self.feed = (self.bin / "feed.txt").open("a")
        self.process = subprocess.Popen(["wine", str(self.bin / "HadesDS.exe"), *args], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    def say(self, *lines):
        self.feed.write("".join(f"\nHADESDS:{x}\n" for x in lines))
        self.feed.flush()

    def log(self):
        return (self.bin.parent / "HadesDS.log").read_text().splitlines()

    def end(self):
        (self.bin / "stop.txt").touch()
        code = self.process.wait(60)
        self.feed.close()
        assert code == 7, f"Steam sees the game's own exit code, not {code}"
        log = self.log()
        assert log[-1].endswith("Hades.exe ended with (7)"), log[-1]
        return log


class Page:
    """DroidDeck's end of one connection."""

    def __init__(self, server):
        self.socket, _ = server.accept()
        self.socket.settimeout(30)
        self.lines = self.socket.makefile("r", encoding="utf-8", newline="\n")
        first = self.next()
        assert first == TOKEN, f"the token comes first, not {first}"

    def next(self):
        return self.lines.readline().rstrip("\n")

    def until(self, wanted):
        """The lines up to and with the wanted one, without the launcher's own beats."""
        got = []
        while not got or got[-1] != wanted:
            text = self.next()
            assert text, f"the link closed while waiting for {wanted}"
            if '"by":"launcher"' not in text:
                got.append(text)
        return got

    def hide(self, *parts):
        self.socket.sendall((json.dumps({"c": "hide", "v": 1, "id": 1, "args": {"parts": parts}}, separators=(",", ":")) + "\n").encode())

    def close(self):
        self.lines.close()
        self.socket.close()


def linked(root, mod, env, server):
    env = env | {"DROIDDECK_COMPANION_TOKEN": TOKEN, "DROIDDECK_COMPANION_PORT": str(server.getsockname()[1])}
    game = Game(root, mod, env, "/DebugKeys=1", "x y")
    page = Page(server)
    game.say(hello(1), line("context", 2, where="run"), line("run", 3, hp=10))
    page.until(line("run", 3, hp=10))

    # The page goes away and comes back: everything again, the newest of each, in the protocol's order.
    page.close()
    game.say(line("run", 4, hp=9), line("doors", 5, exits=[]))
    page = Page(server)
    expected = [with_build(hello(1)), line("context", 2, where="run"), line("run", 4, hp=9), line("doors", 5, exits=[])]
    got = page.until(expected[-1])
    assert got == expected, f"after a reconnect: {got}"

    # What the page wants hidden ends up in one small file, in known words only.
    order = game.bin.parent / "HadesDS-hide.lua"
    assert not order.exists(), "a file left from an earlier run is removed, and none is made unasked"
    page.hide("money", "boss", "Health")
    game.say(line("run", 6, hp=8))
    page.until(line("run", 6, hp=8))
    until(lambda: order.exists() and order.read_text() == 'return "1 money"\n', "the order")
    page.socket.sendall(b"x" * 5000 + b"\n")
    page.hide("money", "health")
    until(lambda: order.read_text() == 'return "2 money health"\n', "the second order")
    page.hide()
    until(lambda: not order.exists(), "nothing to hide, no file")
    page.hide("boons")
    until(order.exists, "the file again")
    page.close()
    until(lambda: not order.exists(), "the link is lost, no file")
    page = Page(server)

    for seq in range(10, 40):
        game.say(hello(seq))
        page.until(with_build(hello(seq)))
    log = "\n".join(game.log())
    assert log.count('"t":"hello"') == 1, "a repeated hello is logged once\n" + log
    assert "the player is now in: run" in log, log
    assert TOKEN not in log, "the token is in the log"

    # News without end stops at the cap, and the link does not.
    for seq in range(100, 320):
        game.say(hello(seq, f"s{seq}"))
        page.until(with_build(hello(seq, f"s{seq}")))
    log = game.end()
    assert len(log) == 201, f"200 lines and the last one, not {len(log)}"
    started = (game.bin / "args.txt").read_text()
    assert started.endswith('Hades.exe" /DebugKeys=1 "x y"'), started
    page.close()


def without_droiddeck(root, mod, env):
    """No companion token: the game must run and print without anybody listening."""
    game = Game(root, mod, env)
    for i in range(400):  # more than the pipe holds
        game.say(line("run", i, pad="x" * 4000))
    log = game.end()
    assert any("no companion token" in x for x in log), log


def many_ends(tmp, mod, env):
    """The exit code got lost in about one end out of five, so one end proves little."""
    for i in range(40):
        game = Game(tmp / f"end{i}", mod, env)
        until(lambda: any("started Hades.exe" in x for x in game.log()), "the start")
        game.end()


def main():
    mod = pathlib.Path(sys.argv[1]).resolve()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder, socket.create_server(("127.0.0.1", 0)) as server:
        tmp = pathlib.Path(folder).resolve()
        server.settimeout(90)
        env = {k: v for k, v in os.environ.items() if not k.startswith("DROIDDECK_")} | {"WINEPREFIX": str(tmp / "prefix"), "WINEDEBUG": "-all"}
        subprocess.run(["x86_64-w64-mingw32-gcc", "-Wall", "-Werror", "-static", "-o", tmp / "fake.exe", HERE / "fake_game.c"], check=True)
        subprocess.run(["wineboot", "-i"], env=env, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        linked(tmp / "one", mod, env, server)
        without_droiddeck(tmp / "two", mod, env)
        many_ends(tmp, mod, env)
    print("launcher: ok under Wine")


if __name__ == "__main__":
    main()
