#!/usr/bin/env python3
"""Compares what the exporter said with a separate reading of the game's rules.

    python3 -I compare_rules.py <rules.json> <lines.txt> <output of shipped_data_test.lua>

rules.json holds {"r1": {boon: requirement}}, taken from the scripts by another program. It is game data and
stays out of this repo. The test for "requirements met" below is that program's (calc.py), not the exporter's.
"""
import json
import sys


def met(need, held):
    if "OneOf" in need and set(need["OneOf"]) & held:
        return True
    if "TwoOf" in need and len(set(need["TwoOf"]) & held) >= 2:
        return True
    return "OneFromEachSet" in need and all(set(s) & held for s in need["OneFromEachSet"])


def main():
    expected = json.load(open(sys.argv[1], encoding="utf-8"))["r1"]
    sent, traits = {}, {}
    for line in open(sys.argv[2], encoding="utf-8"):
        message = json.loads(line.removeprefix("HADESDS:"))
        if message["t"] == "rules":
            sent.update(message["req"])
            traits.update(message["traits"])

    def plain(need):
        return {k: v for k, v in need.items() if k in ("OneOf", "TwoOf", "OneFromEachSet")}
    wrong = [i for i in sent if plain(expected.get(i, {})) != sent[i]]
    missing = sorted(set(expected) - set(sent))
    print(f"requirements sent {len(sent)}, expected {len(expected)}, different {wrong}, not sent {missing}")
    special = {i for i in sent if traits[i].get("kind") in ("duo", "legendary")}
    rows = bad = opened = 0
    for line in open(sys.argv[3], encoding="utf-8"):
        if not line.startswith("HELD\t"):
            continue
        _, held, got = line.rstrip("\n").split("\t")
        held, got = set(held.split(",")), set(filter(None, got.split(",")))
        want = {i for i in special if i not in held and met(expected[i], held)}
        rows, opened = rows + 1, opened + len(want)
        if want != got:
            bad += 1
            print("ERROR", sorted(held), "want", sorted(want), "got", sorted(got))
    print(f"{rows} random sets, {opened} unlocked boons in them, {bad} sets disagree; duos {sum(t.get('kind') == 'duo' for t in traits.values())}, legendaries {sum(t.get('kind') == 'legendary' for t in traits.values())}, boons {len(traits)}")
    sys.exit(bool(wrong or bad or not rows or not opened))


if __name__ == "__main__":
    main()
