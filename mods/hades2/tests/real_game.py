#!/usr/bin/env python3
"""Runs the Hades II plugin on Lua 5.2 against the player's own game scripts and writes the session it sends.

    uv run --with lupa python mods/hades2/tests/real_game.py <folder with Scripts/ and Game/Text/en/> [--out session.txt]

The game folder is only read. The session holds display names from the game, so keep
the output out of the repository.
"""
import argparse
import json
import pathlib
import re
import sys

import lupa.lua52 as lua

ROOT = pathlib.Path(__file__).resolve().parent.parent
PLUGIN = ROOT / "game/plugin/main.lua"


def texts(folder):
    out, parent = {}, {}
    for file in sorted(folder.glob("*.sjson")):
        for block in re.split(r"\n\s*\{", file.read_text(encoding="utf-8-sig", errors="replace")):
            key = re.search(r'^\s*Id\s*=\s*"([^"]+)"', block, re.M)
            if not key:
                continue
            name = re.search(r'^\s*DisplayName\s*=\s*"((?:[^"\\]|\\.)*)"', block, re.M)
            base = re.search(r'^\s*InheritFrom\s*=\s*"([^"]+)"', block, re.M)
            if name:
                out.setdefault(key[1], name[1])
            if base:
                parent.setdefault(key[1], base[1])
    for key in list(parent):
        at, hops = key, 0
        while at not in out and at in parent and hops < 8:
            at, hops = parent[at], hops + 1
        if at in out:
            out.setdefault(key, out[at])
    return out


def run(game_dir, scenario, display=False):
    rt = lua.LuaRuntime(unpack_returned_tuples=True)
    load = rt.eval("function(name, s, ...) return assert(load(s, '@' .. name))(...) end")
    names = texts(game_dir / "Game/Text/en")
    load("game_env", (ROOT / "tests/lua/game_env.lua").read_text(), str(game_dir / "Scripts"), rt.table_from(names))
    load("start", 'Import "Main.lua" Import "RoomLogic.lua" FinishedLoading = true')
    sent = []
    load("fake_rom", (ROOT / "tests/lua/fake_rom.lua").read_text(), lambda s: sent.append(s))
    load("main.lua", PLUGIN.read_text())
    load("scenario", scenario)
    if display:
        wrong = load("real_display", (ROOT / "tests/lua/real_display.lua").read_text())
        assert not wrong, wrong
        print("the game's own display functions: each part hides alone and comes back")
    return rt, b"".join(x if isinstance(x, bytes) else x.encode() for x in sent).decode()


def main():
    p = argparse.ArgumentParser()
    p.add_argument("game")
    p.add_argument("--out")
    a = p.parse_args()
    rt, text = run(pathlib.Path(a.game), (ROOT / "tests/lua/scenario.lua").read_text(), display=True)
    lines = text.splitlines()
    assert lines[0] == "test-token", lines[0]
    messages = [json.loads(x) for x in lines[1:]]
    rules = [m for m in messages if m["t"] == "rules"]
    traits = {k: v for m in rules for k, v in m["traits"].items()}
    req = {k: v for m in rules for k, v in m["req"].items()}
    assert len(rules) == 1 and messages[0]["t"] == "hello"
    assert {m["t"] for m in messages} == {"hello", "rules", "gods", "context", "run", "doors", "offer", "boss", "beat"}
    print(len(messages), "messages; largest", max(len(x) for x in lines), "bytes;",
          len(traits), "boons,", len(req), "requirements,", sum(v.get("kind") == "duo" for v in traits.values()), "duos,",
          sum("name" not in v for v in traits.values()), "without a name")
    band = [m for m in messages if m["t"] == "boss" and m["list"]][-1]["list"]
    assert [(b["id"], b["maxHp"], b["hp"], b["marks"]) for b in band] == [("Scylla", 19950, 12950, [0.5])], band
    curses = {o["curse"]: o for m in messages if m["t"] == "offer" for o in m.get("options", []) if "curse" in o}
    assert len(curses) == len(rt.eval("LootData.TrialUpgrade.TemporaryTraits")), curses
    for o in curses.values():
        assert o.get("curseText") and "ChaosCombo" not in o["name"], o
        print(f"  {o['name']}: {o['curseText']}")
    after = {o["id"]: o["blessingText"] for m in messages if m["t"] == "offer" for o in m.get("options", []) if "blessingText" in o}
    assert set(after) == set(rt.eval("LootData.TrialUpgrade.PermanentTraits").values()), after
    for id, text in after.items():
        print(f"  {id}: {text}")
    assert all(m["rerolls"] == 2 for m in messages if m.get("source") == "TrialUpgrade")
    assert all("rerolls" not in m for m in messages if m.get("source") == "ZeusUpgrade"), "this run has no talent for it"
    gifts = [o for m in messages if m["t"] == "offer" and m.get("source") == "NPC_Echo_01" for o in m["options"]]
    assert gifts and not any("rarity" in o for o in gifts), gifts
    print(f"  {len(gifts)} gifts of Echo, none with a rarity")
    # A new version of the game may put something new on its doors.
    listed = json.loads((ROOT / "tests/rewards.json").read_text())
    stores = {r["Name"] for store in rt.eval("RewardStoreData").values() for r in store.values() if lua.lua_type(r) == "table" and r["Name"]}
    assert stores == set(listed["stores"]), stores ^ set(listed["stores"])
    if a.out:
        pathlib.Path(a.out).write_text("\n".join(lines[1:]) + "\n")
    return messages


if __name__ == "__main__":
    sys.exit(0 if main() else 1)
