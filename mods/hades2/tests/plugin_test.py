#!/usr/bin/env python3
"""Runs the plugin on Lua 5.2 inside a tiny made-up game. Needs no game files, so it also runs in CI.

    uv run --with lupa python mods/hades2/tests/plugin_test.py
"""
import json
import pathlib
import re
import subprocess
import tempfile

import lupa.lua52 as lua

HERE = pathlib.Path(__file__).resolve().parent


class Game:
    def __init__(self, folder):
        self.folder = pathlib.Path(folder)
        (self.folder / "Ship/ReturnOfModding").mkdir(parents=True, exist_ok=True)
        self.sent, self.everything = "", ""
        self.rt = lua.LuaRuntime(unpack_returned_tuples=True)
        self.load = self.rt.eval("function(name, s, ...) return assert(load(s, '@' .. name))(...) end")
        self("_PLUGIN = { plugins_mod_folder_path = [[%s/Ship/ReturnOfModding/plugins/Test]] }" % folder)
        self.load("fake_rom", (HERE / "lua/fake_rom.lua").read_text(), self.take)
        self.load("made_up_game", (HERE / "lua/made_up_game.lua").read_text())
        self.load("main.lua", (HERE.parent / "game/plugin/main.lua").read_text())

    def take(self, text):
        self.sent += text

    def __call__(self, code, seconds=0):
        """Runs some Lua, lets the game go on, and returns the messages that came out."""
        self.load("test", code)
        if seconds:
            self.load("test", f"frames({seconds})")
        lines, self.sent = self.sent.splitlines(), ""
        lines = [x for x in lines if x != "test-token"]
        self.everything += "".join(x + "\n" for x in lines)
        return [json.loads(x) for x in lines]

    def log(self):
        file = self.folder / "Ship/ReturnOfModding/HadesDS-log.txt"
        return file.read_text() if file.exists() else ""


def last(messages, topic):
    found = [m for m in messages if m["t"] == topic]
    return found[-1] if found else None


def test_rules(game):
    messages = game("", 3)
    rules = last(messages, "rules")
    assert messages[0]["t"] == "hello" and messages[0]["exporter"] == json.loads((HERE.parent / "companion.json").read_text())["version"]
    assert set(rules["traits"]) == {"ZeusA", "ZeusB", "DemeterA", "DemeterB", "ArtemisA", "StormDuo", "FrostLegend"}, rules["traits"]
    assert rules["traits"]["StormDuo"]["gods"] == ["Demeter", "Zeus"] and rules["traits"]["ArtemisA"]["god"] == "Artemis"
    assert set(rules["req"]) == {"StormDuo", "FrostLegend", "ArtemisA"}
    assert last(messages, "gods")["gods"]["Zeus"]["met"] is True
    assert "during start-up" in game.log(), game.log()


def test_trial_of_the_gods(game):
    game('run() take("ZeusA")', 1)
    in_trial = last(game('room("A_Room", "Devotion") take("DemeterB")', 1), "run")
    assert in_trial["eligible"] == {"FrostLegend": True}, in_trial
    after = last(game('room("A_Room", "Boon")', 1), "run")
    assert after["eligible"] == {"FrostLegend": True, "StormDuo": True}, after
    # The same boons and the same room, but the game has changed its mind: noticed within seconds.
    banned = last(game("CurrentRun.BannedTraits.StormDuo = true", 6), "run")
    assert banned["eligible"]["StormDuo"] is False
    trial = game('room("A_Room", "Devotion")', 1)
    assert last(trial, "run") is None or last(trial, "run")["eligible"]["StormDuo"] is False


def test_gods(game):
    met = last(game('run() take("ZeusA") CurrentRun.LootTypeHistory = { DemeterUpgrade = 2, HermesUpgrade = 1, WeaponUpgrade = 1 }', 1), "run")
    assert met["gods"] == ["Demeter", "Hermes"] and "maxGods" not in met, met
    assert last(game("CurrentRun.MaxGodsPerRun = 2", 1), "run")["maxGods"] == 2


def test_next_boss_only_when_met(game):
    unmet = last(game("run() take('ZeusB')", 1), "run")
    assert unmet["biome"] == "N" and "nextBoss" not in unmet, unmet
    assert last(game("GameState.RoomsEntered = { N_Boss01 = 1 }", 1), "run")["nextBoss"] == "Polyphemus"


def test_doors(game):
    def doors(room, code):
        game(f'run() room("{room}") MapState.OfferedExitDoors = {{}}', 1)
        return last(game(f"CurrentRun.CurrentRoom.ExitsUnlocked = true MapState.OfferedExitDoors = {{ {code} }}", 1), "doors")["exits"]

    exits = doors("A_Room", '''
        [1] = { ObjectId = 1, DefaultRewardPreviewOverride = "Arrow", Room = { Name = "O_Next" } },
        [2] = { ObjectId = 2, Room = { Name = "N_Story01", ChosenRewardType = "Story" } },
        [3] = { ObjectId = 3, DefaultRewardPreviewOverride = "Arrow", Room = { Name = "O_Combat01", ChosenRewardType = "WeaponUpgrade" } },
        [4] = { ObjectId = 4, SkipUnlock = true, Room = { Name = "N_Combat01", ChosenRewardType = "WeaponUpgrade" } },
        [5] = { ObjectId = 5, HideRewardPreview = true, Room = { Name = "N_Boss01" } },
        [6] = { ObjectId = 6, Room = { Name = "H_Combat01", CageRewards = { { RewardType = "WeaponUpgrade" }, { RewardType = "Boon", ForceLootName = "ZeusUpgrade" } } } },
        [7] = { ObjectId = 7, Room = { Name = "N_Boss01" } }''')
    assert [e.get("kind") for e in exits] == ["exit", "story", None, None, None, "boss"], exits
    assert exits[2]["reward"] == "WeaponUpgrade" and exits[3]["hidden"] and exits[4]["also"][0]["god"] == "Zeus"
    ways = doors("A_Room", '''
        [1] = { ObjectId = 1, HideRewardPreview = true, ReturnToPreviousRoomName = "N_Hub", Room = { Name = "N_Hub" } },
        [2] = { ObjectId = 2, HideRewardPreview = true, Room = { Name = "N_Sub03", ChosenRewardType = "WeaponUpgrade" } },
        [3] = { ObjectId = 3, HideRewardPreview = true, ReturnToPreviousRoom = true, Room = { Name = "N_Combat01" } },
        [4] = { ObjectId = 4, HideRewardPreview = true, Room = { Name = "F_Combat01", ChosenRewardType = "WeaponUpgrade" } }''')
    assert [(e.get("kind"), e.get("hidden"), e.get("reward")) for e in ways] == [
        ("city", None, None), ("side", None, None), ("back", None, None), (None, True, None)], ways
    arrows = doors("A_Arrows", '[1] = { ObjectId = 1, DefaultRewardPreviewOverride = "Arrow", Room = { Name = "Q_X", ChosenRewardType = "WeaponUpgrade" } }')
    assert arrows == [{"id": 1, "kind": "exit", "x": 1, "y": 0}], arrows


def test_many_doors_have_places(game):
    game('run() room("N_Hub") CurrentRun.Hero.ObjectId = 740', 1)
    sent = game('''CurrentRun.CurrentRoom.ExitsUnlocked = true
        for i = 1, 9 do MapState.OfferedExitDoors[i] = { ObjectId = i * 10, Room = { Name = "N_Combat01", ChosenRewardType = "WeaponUpgrade" } } end''', 1)
    doors = last(sent, "doors")
    assert [e["x"] for e in doors["exits"]] == [10 * i for i in range(1, 10)] and doors["me"] == {"x": 700, "y": 0}, doors
    assert last(game("CurrentRun.Hero.ObjectId = 720", 1), "doors") is None, "a small step is not a new message"
    assert "me" not in last(game("for i = 5, 9 do MapState.OfferedExitDoors[i] = nil end", 1), "doors")
    game("MapState.OfferedExitDoors = {}", 1)


def test_log_names_the_slow_part_and_waits(game):
    game("run() CurrentRun.CurrentRoom.ExitsUnlocked = true MapState.OfferedExitDoors = { [1] = { ObjectId = 1, Room = { Name = 'N_X', ChosenRewardType = 'Shop' } } }", 1)
    game("SLOW_DOORS = 0.015", 0.7)
    game("SLOW_DOORS = 0 MapState.OfferedExitDoors = {} CurrentRun.CurrentRoom.ExitsUnlocked = false", 301)
    assert "over 5 minutes" not in game.log(), "written in the middle of a room"
    game("CurrentRun.CurrentRoom.ExitsUnlocked = true", 1)
    line = [x for x in game.log().splitlines() if "over 5 minutes" in x][-1]
    assert re.search(r"at most \(doors 15\.\d\d ms", line), line


def test_reconnect_repeats_everything(game):
    game("OPEN = false", 3)
    messages = game("OPEN = true", 6)
    topics = [m["t"] for m in messages if m["t"] != "beat"]
    assert topics[:2] == ["hello", "rules"], topics
    assert {m["t"] for m in messages} >= {"hello", "rules", "gods", "context", "run", "doors", "offer", "boss"}


def test_three_failures_stop_it(game):
    messages = game("ActiveEnemies = { { UseBossHealthBar = true, Health = 'x', MaxHealth = 1 } }", 2)
    hello = last(messages, "hello")
    assert hello["state"] == "stopped" and hello["reason"].startswith("boss"), messages
    assert "stopped: boss" in game.log()


def main():
    with tempfile.TemporaryDirectory() as folder:
        game = Game(folder)
        for name, test in [(n, f) for n, f in globals().items() if n.startswith("test_")]:
            test(game)
            print("ok ", name[5:].replace("_", " "))
        out = pathlib.Path(folder) / "lines.jsonl"
        out.write_text(game.everything)
        subprocess.run(["bun", str(HERE / "check-lines.ts"), str(out)], check=True)


if __name__ == "__main__":
    main()
