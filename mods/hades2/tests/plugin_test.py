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
        self.load("made_up_display", (HERE / "lua/made_up_display.lua").read_text())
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

    def value(self, code):
        return self.load("test", "return " + code)

    def says(self, *parts, seconds=0.3):
        """The page's wish, as the kit sends it, and the messages that came out after it."""
        line = json.dumps({"c": "hide", "v": 1, "id": 1, "args": {"parts": parts}}, separators=(",", ":"))
        return self(f"INBOX = INBOX .. [[{line}]] .. '\\n'", seconds)

    def seen(self):
        return set(self.value("visible()").split(",")) - {""}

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
    harder = last(game("function IsBossDifficultyShrineUpgradeActive() return true end", 1), "run")
    assert harder["nextBoss"] == "Polyphemus" and harder["nextBossHarder"] is True, harder
    usual = last(game("function IsBossDifficultyShrineUpgradeActive() return false end", 1), "run")
    assert "nextBossHarder" not in usual, usual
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


def test_rarity_is_the_one_the_game_shows(game):
    """Echo's gifts are all Epic inside, and the game shows no word for it."""
    game("closeOffer() run()", 0.5)
    options = ", ".join("{ ItemName = '%s', Rarity = 'Epic' }" % i for i in ("EchoGift", "Infused", "ZeusA"))
    shown = last(game("offer({ Name = 'NPC_Echo_01' }, { %s })" % options, 0.5), "offer")
    assert [o.get("rarity") for o in shown["options"]] == [None, "Infusion", "Epic"], shown
    sent = last(game("""closeOffer()
        for _, id in ipairs({ 'EchoGift', 'SomeHammer', 'ZeusA' }) do
            local t = { Rarity = 'Epic' }
            for k, v in pairs(TraitData[id]) do t[k] = v end
            t.Slot = t.Slot or 'Other' -- so that the plugin sends it
            table.insert(CurrentRun.Hero.Traits, t)
        end""", 1), "run")
    held = {t["id"]: t.get("rarity") for t in sent["traits"]}
    assert held == {"EchoGift": None, "SomeHammer": None, "ZeusA": "Epic"}, held
    game("run()", 0.5)


def test_a_highlighted_boon_keeps_the_rarity_on_its_card(game):
    # UpgradeChoiceScreenCheckRarifyButton raises the option of the card under the cursor, not the card.
    game("run() closeOffer()", 0.5)
    first = last(game("""CARD = { Name = "ZeusA", Rarity = "Common" }
        SOURCE = { Name = "ZeusUpgrade", GodLoot = true, ObjectId = 7 }
        offer(SOURCE, { { ItemName = "ZeusA", Rarity = "Common", Type = "Trait" }, { ItemName = "ZeusB", Rarity = "Epic", Type = "Trait" } }, CARD)""", 1), "offer")
    assert [o["rarity"] for o in first["options"]] == ["Common", "Epic"], first
    again = last(game('SOURCE.UpgradeOptions[1].Rarity = "Rare"', 1), "offer")
    assert again is None, again
    used = last(game('CARD.Rarity = "Rare"', 1), "offer")
    assert [o["rarity"] for o in used["options"]] == ["Rare", "Epic"], used
    game("closeOffer()", 0.5)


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


def test_chaos_says_what_comes_after(game):
    def option(blessing, data):
        game("closeOffer()", 0.5)
        code = "offer({ Name = 'TrialUpgrade', ObjectId = 9 }, { { ItemName = '%s', Type = 'TransformingTrait', SecondaryItemName = 'ChaosNoMoneyCurse' } }, %s)" % (blessing, data)
        return last(game(code, 0.5), "offer")["options"][0]

    def after(blessing, inside):
        # The curse's own numbers are there too, and must not be taken for the blessing's.
        return option(blessing, "{ Name = 'ChaosNoMoneyCurse', RemainingUses = 4, ExtractData = { TooltipSpeedBonus = 99 }, OnExpire = { TraitData = %s } }" % inside)

    fast = after("ChaosSpeedBlessing", "{ Name = 'ChaosSpeedBlessing', ExtractData = { TooltipSpeedBonus = 25 } }")
    assert (fast["curseText"], fast["blessingText"]) == ("No gold for 4 encounters", "Move and sprint 25% faster"), fast
    assert after("ChaosLastStandBlessing", "{ Name = 'ChaosLastStandBlessing' }")["blessingText"] == "+1 Death Defiance"
    # Nothing is made up: no number, another trait inside the curse, a blessing of a later version of the game, or none at all.
    assert "blessingText" not in after("ChaosSpeedBlessing", "{ Name = 'ChaosSpeedBlessing' }")
    assert "blessingText" not in after("ChaosSpeedBlessing", "{ Name = 'Other', ExtractData = { TooltipSpeedBonus = 25 } }")
    assert "blessingText" not in after("ChaosNewBlessing", "{ Name = 'ChaosNewBlessing', ExtractData = { TooltipSpeedBonus = 25 } }")
    assert "blessingText" not in option("ChaosSpeedBlessing", "{ Name = 'ChaosNoMoneyCurse', RemainingUses = 4 }")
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
    # Bars after one another: the game says how many of them this fight has.
    bars = "AIStageActive = %d, %s AIStages = { { AIData = {} }, { NewMaxHealth = 60, AIData = { AIEndHealthThreshold = 0.5 } }, { NewMaxHealth = 90 } }"
    for stage, phases, expected in ((1, "Phases = 2,", (1, 2)), (2, "Phases = 2,", (2, 2)), (1, "Phases = 3,", (1, 3)), (1, "", (1, 1))):
        titan = last(game("ActiveEnemies = { [1] = %s }" % (enemy % ("Titan", 1, 40 + stage, 60, bars % (stage, phases))), 1), "boss")["list"][0]
        assert (titan["phase"], titan["phases"]) == expected, (stage, phases, titan)
    # Another name for a later meeting, as on the game's own bar; it stays for the whole fight. With two that apply the game picks by chance.
    alts = "AltHealthBarTextIds = { { TextId = 'Witch_Named', GameStateRequirements = { MET = 1 } }, { TextId = 'Witch_Hard', GameStateRequirements = { HARD = 1 } } }"
    game("IsGameStateEligible = function(_, needs) for k in pairs(needs) do if not _G[k] then return false end end return true end", 0)
    for met, title in (("MET, HARD = nil, nil", "The Witch"), ("MET = true", "The Witch_Named"), ("HARD = true", "The Witch")):
        named = last(game("%s ActiveEnemies = { [1] = %s }" % (met, enemy % ("Witch", 1, 75, 100, "HealthBarTextId = 'Witch', " + alts)), 1), "boss")["list"]
        assert (named[0]["name"], named[0]["short"]) == (title, "The Witch"), (met, named)
    game("MET, HARD = true, nil ActiveEnemies = { [1] = %s }" % (enemy % ("Witch", 1, 75, 100, alts)), 1)
    assert last(game("MET = nil ActiveEnemies[1].Health = 70", 1), "boss")["list"][0]["name"] == "The Witch_Named"
    # The page's heading is the short name, unless the other name is not a longer form of it.
    other = "HealthBarTextId = 'Witch', AltHealthBarTextIds = { { TextId = 'Crone' } }"
    renamed = last(game("ActiveEnemies = { [1] = %s }" % (enemy % ("Witch", 1, 75, 100, other)), 1), "boss")["list"][0]
    assert (renamed["name"], renamed["short"]) == ("The Crone", "The Crone"), renamed
    # A name written just like its id is still a name; an id without one is not.
    for who, title in (("Champion", "Champion"), ("Nobody", None)):
        both = "NAMELESS.Nobody = true ActiveEnemies = { %s, %s }" % (enemy % ("Witch", 1, 75, 100, "HealthBarTextId = 'Witch'"), enemy % (who, 2, 50, 60, "HealthBarTextId = '%s'" % who))
        named = [b.get("name") for b in last(game(both, 1), "boss")["list"]]
        assert named == ["The Witch", title], named
    game("ActiveEnemies = { [1] = %s }" % witch, 1)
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


MONEY = {"MoneyIcon", "RerollIcon", "ResourceBackingShadow"}
HEALTH = {"HealthBack", "HealthBuffer", "ManaMeterBack", "Life"}
BOONS = {"ZeusA", "ZeusA number", "AttackSlotIcon"}
REST = {"ArtemisA", "ArtemisA number"}  # an icon in the row at the bottom, which the page does not show
ALL = MONEY | HEALTH | BOONS | REST
STEP = "HideCombatUI() ShowCombatUI()"


def test_nothing_is_touched_before_the_first_wish(game):
    game('run() take("ZeusA") take("ArtemisA") HideCombatUI() ShowCombatUI()', 1)
    game.says()
    assert game.value("untouched()") and game.seen() == ALL, game.seen()
    assert "hidden" not in json.dumps(game("ActiveScreenOrder = { 'X' }", 1))
    game("ActiveScreenOrder = {}", 1)


def test_each_part_is_hidden_alone_and_comes_back(game):
    for part, gone in [("money", MONEY), ("boons", BOONS), ("health", HEALTH)]:
        said = game.says(part, seconds=1)
        assert last(said, "context")["hidden"] == [part], said
        assert game.seen() == ALL - gone, (part, game.seen())
        game(STEP)
        assert game.seen() == ALL - gone, ("after a step", part, game.seen())
        assert "hidden" not in last(game.says(seconds=1), "context")
        assert game.seen() == ALL, (part, game.seen())
        game(STEP)
        assert game.seen() == ALL
    game.says("money", "boons", "health")
    game(STEP)
    assert game.seen() == REST, game.seen()
    # Nothing appears by itself while the game hides everything, and the game brings it back with the next step.
    game("HideCombatUI()")
    game.says()
    assert game.seen() == set()
    game("ShowCombatUI()")
    assert game.seen() == ALL


def test_what_the_game_draws_by_other_ways(game):
    game.says("money", "boons", "health")
    game("coroutine.wrap(UpdateHealthUI)()")
    assert "HealthBuffer" not in game.seen(), "new armour"
    game("RecreateLifePips() CreateLifePip()")
    assert "Life" not in game.seen(), "one more Death Defiance"
    game('take("ZeusB") TraitUIAdd(CurrentRun.Hero.Traits[3], { Show = true }) UpdateTraitNumber(CurrentRun.Hero.Traits[1])')
    assert game.seen() == REST, "a new boon and a new number"
    game("SetAlpha({ Id = HUDScreen.Components.MoneyIcon.Id, Fraction = 1 })", 1.2)
    assert game.seen() == REST, "found by the look once a second"
    game("CurrentRun.Hero.Traits[3] = nil HUDScreen.SlottedTraitComponents = {} CurrentRun.Hero.Traits[1].AnchorId = nil")
    game.says("boons")


def test_flashes_beside_what_is_hidden(game):
    hit = "FLASHES = {} CreateAnimation({ Name = 'HealthBarLowPulseA' }) CreateAnimation({ Name = 'HitFx' }) MapState.MoneyUI.Floating = 6 MoneyGainPresentation(11, 6) PulseText({ Id = HUDScreen.Components.HealthBack.Id }) PulseText({ Id = 'other' })"
    flashes = lambda: game.value("table.concat(FLASHES, ' ')")
    game(hit)
    assert flashes() == "HealthBarLowPulseA HitFx +6 number text"
    game.says("health", "money")
    game(hit)
    assert flashes() == "HitFx text" and game.value("MapState.MoneyUI.Floating") == 0, "only what lies over the hidden parts is left out"
    assert game.value("CreateAnimation({ Name = 'HitFx' })") == "HitFx", "the game gets the answer it expects"
    game.says()
    game(hit)
    assert flashes() == "HealthBarLowPulseA HitFx +6 number text"


def test_the_boon_list_keeps_its_icons(game):
    game.says("boons")
    game("ShowTraitUI({ Fraction = 1 }) ActiveScreens.TraitTrayScreen = {} ShowTraitUI({ ForceShow = true, Fraction = 1 })", 3)
    game.says("boons", seconds=2)
    assert BOONS <= game.seen(), game.seen()
    game("ActiveScreens.TraitTrayScreen.Closing = true ShowTraitUI({ FadeDuration = 0.3 }) ActiveScreens.TraitTrayScreen = nil")
    assert not BOONS & game.seen(), game.seen()
    game.says()


def test_shown_again_when_the_page_is_silent(game):
    game.says("health", "money")
    for _ in range(4):
        game("", 5)
        game.says("health", "money")
    game(STEP)
    assert not (HEALTH | MONEY) & game.seen(), "it keeps saying so"
    game("", 14)
    assert not (HEALTH | MONEY) & game.seen()
    assert "hidden" not in last(game("", 2), "context")
    assert game.seen() == ALL
    # Also when the plugin itself no longer runs.
    game.says("health")
    game("REAL_FRAMES, FRAMES = FRAMES, {} CLOCK = CLOCK + 16 " + STEP)
    assert game.seen() == ALL
    # A pause of the game: the wishes of that time are read first, and what came back is hidden once more.
    game("FRAMES = REAL_FRAMES")
    game.says("health", seconds=1)
    assert not HEALTH & game.seen(), game.seen()
    game.says()


def test_shown_again_when_the_link_is_lost(game):
    game.says("health", "boons")
    game("OPEN = false", 1)
    assert game.seen() == ALL
    game("OPEN = true", 6)
    assert game.seen() == ALL, "and stays so until the page asks again"


def test_only_known_words(game):
    game("INBOX = [[hello\n{\"c\":\"hide\",\"args\":{\"parts\":[\"os.exit()\",\"boss\"]}}\n{\"c\":\"run\",\"args\":{\"parts\":[\"money\"]}}\n\n{\"c\":\"hide\"}\n]]", 1)
    assert game.seen() == ALL
    game("INBOX = ('x'):rep(5000) .. '{\"c\":\"hide\",\"args\":{\"parts\":[\"money\"]}}\\n'", 4)
    assert game.seen() == ALL and game.value("#INBOX") == 0, "a line that is too long is dropped whole"
    game.says("boss", "money")
    assert game.seen() == ALL - MONEY
    game.says()


def test_a_hidden_health_is_not_sent(game):
    game("CurrentRun.Hero.HealthBuffer = 7 IsHealthHidden = function() return true end")
    secret = last(game("", 1), "run")
    assert secret["hpHidden"] is True and secret["armor"] == 7 and "hp" not in secret and "maxHp" not in secret, secret
    shown = last(game("IsHealthHidden = function() return false end", 1), "run")
    assert shown["hp"] == 50 and "hpHidden" not in shown, shown


def test_three_failures_stop_only_the_hiding(game):
    game.says("boons", "money")
    game("BROKEN_ICONS = true ShowTraitUI() ShowMoneyUI() ShowTraitUI()")
    assert not MONEY & game.seen()
    game("ShowTraitUI()")
    game("BROKEN_ICONS = nil HUDScreen.SlottedTraitComponents.bad = nil", 0.1)
    assert "hiding is off" in game.log()
    game.says("money", "boons", seconds=1)
    game(STEP)
    assert game.seen() == ALL, game.seen()
    assert last(game("CurrentRun.Hero.Health = 3", 1), "run")["hp"] == 3, "the rest goes on"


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
