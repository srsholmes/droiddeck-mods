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
    assert last(game('room("N_Boss01")', 1), "run")["nextBoss"] == "Polyphemus", "the fight is still to come"
    dying = last(game("CurrentRun.CurrentRoom.Encounter.BossKillPresentation = true", 1), "run")
    assert "nextBoss" not in dying, dying
    game("CurrentRun.CurrentRoom.Encounter = { Completed = true }", 1)
    beaten = last(game("CurrentRun.Hero.Health = 49", 1), "run")
    assert "nextBoss" not in beaten, beaten
    after = last(game('room("N_PostBoss01")', 1), "run")
    assert "nextBoss" not in after, after
    game('room("A_Room", "Boon")', 1)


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


def test_doors_without_a_plain_reward(game):
    code = '''CurrentRun.CurrentRoom.ExitsUnlocked = true MapState.OfferedExitDoors = {
        [1] = { ObjectId = 1, HideRewardPreview = true, Room = { Name = "Chaos_03", ChosenRewardType = "TrialUpgrade" } },
        [2] = { ObjectId = 2, Room = { Name = "I_Combat01", ChosenRewardType = "ClockworkGoal", RewardPreviewOverride = "ClockworkCountdown3" } },
        [3] = { ObjectId = 3, Room = { Name = "I_Intro", RoomSetName = "I", RewardPreviewOverride = "HadesLockIcon" } },
        [4] = { ObjectId = 4, Room = { Name = "F_Boss01", ChosenRewardType = "MixerFBossDrop" } } }'''
    game('NAMELESS = { MixerFBossDrop = true } run() MapState.OfferedExitDoors = {}', 1)
    gate, countdown, lock, boss = last(game(code, 1), "doors")["exits"]
    assert (gate["kind"], gate["reward"], gate.get("god"), gate.get("hidden")) == ("chaos", "TrialUpgrade", None, None), gate
    assert countdown["reward"] == "ClockworkCountdown3" and "kind" not in countdown, countdown
    assert (lock["kind"], lock["name"]) == ("exit", "The BiomeI"), lock
    assert (boss["kind"], boss["name"]) == ("boss", "The MixerFBoss"), boss
    met = last(game("GameState.UseRecord.TrialUpgrade = 1", 1), "doors")["exits"][0]
    assert met["god"] == "Chaos", met
    # The curse that hides rewards: the game still draws what is no reward, such as the countdown, the shop before the boss and the way on.
    game("REAL_VALUE, HasHeroTraitValue = HasHeroTraitValue, function(key) return key == 'HiddenRoomReward' end")
    cursed = last(game('''MapState.OfferedExitDoors = {
        [1] = { ObjectId = 1, Room = { Name = "I_Combat01", ChosenRewardType = "ClockworkGoal", RewardPreviewOverride = "ClockworkCountdown3" } },
        [2] = { ObjectId = 2, Room = { Name = "I_PreBoss01", ChosenRewardType = "Shop", RewardPreviewOverride = "ShopPreview" } },
        [3] = { ObjectId = 3, Room = { Name = "F_PostBoss01", NextRoomSet = { "G" } } },
        [4] = { ObjectId = 4, Room = { Name = "N_Combat01", ChosenRewardType = "WeaponUpgrade" } },
        [5] = { ObjectId = 5, HideRewardPreview = true, Room = { Name = "I_Combat02", RewardPreviewOverride = "ClockworkCountdown2" } } }''', 1), "doors")["exits"]
    assert [(e.get("kind"), e.get("reward"), e.get("name"), e.get("hidden")) for e in cursed] == [
        (None, "ClockworkCountdown3", None, None), ("shop", None, None, None), ("exit", None, "The BiomeG", None),
        (None, None, None, True), (None, None, None, True)], cursed
    game('room("A_Arrows") MapState.OfferedExitDoors = {}', 1)
    arrow = last(game('''CurrentRun.CurrentRoom.ExitsUnlocked = true
        MapState.OfferedExitDoors = { [1] = { ObjectId = 1, DefaultRewardPreviewOverride = "Arrow", Room = { Name = "Q_X", ChosenRewardType = "WeaponUpgrade" } } }''', 1), "doors")["exits"]
    assert [(e.get("kind"), e.get("hidden")) for e in arrow] == [("exit", None)], arrow
    game('HasHeroTraitValue = REAL_VALUE room("A_Room", "Boon")')
    game("MapState.OfferedExitDoors = {}", 1)


def test_rerolls_only_with_the_button(game):
    def rerolls(setup, source='Name = "ZeusUpgrade", ObjectId = 7'):
        game("closeOffer()", 0.5)
        shown = last(game(f"{setup} offer({{ {source} }}, {{ {{ ItemName = 'ZeusA' }} }})", 0.5), "offer")
        assert shown["open"], shown
        return shown.get("rerolls")

    assert rerolls("run() CurrentRun.NumRerolls = 2") is None, "without the talent the game has no such button"
    assert rerolls("CurrentRun.Hero.TraitDictionary.PanelRerollMetaUpgrade = { {} }") == 2
    assert rerolls("", 'Name = "ZeusUpgrade", ObjectId = 7, BlockReroll = true') is None
    assert rerolls("", 'Name = "WeaponUpgrade", ObjectId = 7') is None, "a hammer cannot be rerolled"
    assert rerolls("CurrentRun.CurrentRoom.SpentRerolls = { [7] = 1 }") == 2, "the second one costs 2"
    assert rerolls("CurrentRun.CurrentRoom.SpentRerolls = { [7] = 2 }") is None, "the third costs 3, and 2 are left"
    assert rerolls("", 'Name = "ZeusUpgrade", ObjectId = 8') == 2, "another boon starts at 1 again"
    assert rerolls("CurrentRun.NumRerolls = 0", 'Name = "ZeusUpgrade", ObjectId = 8') is None
    game("closeOffer()", 0.5)


def test_chaos_says_what_the_curse_does(game):
    def option(curse, data):
        game("closeOffer()", 0.5)
        code = "offer({ Name = 'TrialUpgrade', ObjectId = 9 }, { { ItemName = 'ZeusA', Type = 'TransformingTrait', SecondaryItemName = '%s' } }, %s)" % (curse, data)
        return last(game(code, 0.5), "offer")["options"][0]

    slow = option("ChaosSpeedCurse", "{ Name = 'ChaosSpeedCurse', RemainingUses = 4, ExtractData = { TooltipSpeedPenalty = 45.2 } }")
    assert slow["name"] == "The ChaosCombo_ChaosSpeedCurse_ZeusA" and slow["curseName"] == "The ChaosSpeedCurse", slow
    assert slow["curseText"] == "You move 45% slower for 4 encounters", slow
    hidden = option("ChaosHiddenRoomRewardCurse", "{ Name = 'ChaosHiddenRoomRewardCurse', RemainingUses = 1, UsesAsRooms = true }")
    assert hidden["curseText"] == "Doors hide their rewards for 1 room", hidden
    assert option("ChaosRestrictBoonCurse", "{ Name = 'ChaosRestrictBoonCurse', RemainingUses = 3 }")["curseText"] == "One choice fewer in your next 3 god boons"
    # Nothing is made up: no numbers, another trait behind the button, or a curse of a later version of the game.
    assert "curseText" not in option("ChaosSpeedCurse", "{ Name = 'ChaosSpeedCurse', RemainingUses = 4 }")
    assert "curseText" not in option("ChaosSpeedCurse", "{ Name = 'Other', ExtractData = { TooltipSpeedPenalty = 45 } }")
    new = option("ChaosNewCurse", "{ Name = 'ChaosNewCurse', RemainingUses = 4 }")
    assert "curseText" not in new and new["curseName"] == "The ChaosNewCurse"
    game("closeOffer()", 0.5)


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


def test_bosses(game):
    enemy = "{ Name = '%s', ObjectId = %d, UseBossHealthBar = true, Health = %d, MaxHealth = %d, %s }"
    witch = enemy % ("Witch", 1, 75, 100, "AIStageActive = 1, AIStages = { { AIData = { AIEndHealthThreshold = 0.5 } } }")
    shown = last(game("run() ActiveEnemies = { [1] = %s }" % witch, 1), "boss")["list"]
    assert [(b["id"], b["hp"], b["frac"], b["marks"]) for b in shown] == [("Witch", 75, 0.75, [0.5])], shown
    sent = []
    for _ in range(40):
        sent += [m for m in game("ActiveEnemies[1].Health = ActiveEnemies[1].Health - 1", 0.1) if m["t"] == "boss"]
    assert 6 <= len(sent) <= 9, f"at most twice a second: {len(sent)} in 4 s"
    # One bar for three of them, two with the same name, as the game draws it.
    game("""CurrentRun.CurrentRoom.Encounter = { Name = 'Band', UseGroupHealthBar = true, GroupHealthBarTypes = { 'Singer', 'Drummer' },
        HealthBarTextId = 'Band_Full', HealthBarUnitIds = { 1, 2, 3 }, GroupMaxHealth = 400 }
        EnemyData = { Singer = { AIStages = { { AIData = { AIEndHealthThreshold = 0.7 } }, { AIData = { AIEndGroupHealthThreshold = 0.5 } }, { AIData = { AIEndGroupHealthThreshold = 0 } } } },
            Drummer = { AIStages = { { AIData = { AIEndGroupHealthThreshold = 0.8 } }, { AIData = { AIEndGroupHealthThreshold = 0.5 } } } } }""")
    band = "ActiveEnemies = { %s, %s, %s }" % (enemy % ("Singer", 1, 150, 200, "InvulnerableFlags = { A = true }"), enemy % ("Drummer", 2, 100, 100, ""), enemy % ("Drummer", 3, 50, 100, ""))
    shown = last(game(band, 1), "boss")["list"]
    assert shown == [{"id": "Singer", "name": "The Band_Full", "short": "The Singer", "hp": 300, "maxHp": 400, "frac": 0.75, "marks": [0.8, 0.5]}], shown
    # The singer falls first: the bar keeps its name, and says so when nobody can be hurt.
    alone = last(game("ActiveEnemies[1], ActiveEnemies[2] = nil, nil ActiveEnemies[3].InvulnerableFlags = { A = true }", 1), "boss")["list"]
    assert [(b["id"], b["hp"], b.get("immune")) for b in alone] == [("Singer", 50, True)], alone
    assert last(game("ActiveEnemies = {}", 1), "boss")["list"] == []
    game('room("A_Room", "Boon")', 1)


def test_unknown_pause_is_left_out(game):
    context = last(game("table.insert(ActiveScreenOrder, 'Codex')", 1), "context")
    assert context["screen"] == "Codex" and "paused" not in context, context
    game("ActiveScreenOrder = {}", 1)


def test_another_language(game):
    messages = game("GetLanguage = function() return 'fr' end GetDisplayName = function(a) return 'Le ' .. a.Text end", 8)
    rules = last(messages, "rules")
    assert rules and rules["traits"]["ZeusA"]["name"] == "Le ZeusA", messages
    assert last(messages, "gods")["gods"]["Zeus"]["name"] == "Le ZeusUpgrade"
    assert last(game("", 12), "rules") is None, "read once per language"


def test_slow_reader_gets_every_line_in_order(game):
    game("", 4)
    # Now and then a little is taken, so that lines are added while others still wait.
    game.load("test", "BUDGET = 0 frames(9) for _ = 1, 6 do BUDGET = 90 frames(4.1) end BUDGET = nil")
    got = [m["seq"] for m in game("", 5) if m["t"] == "beat"]
    assert len(got) >= 15 and got == list(range(got[0], got[0] + len(got))), got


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
