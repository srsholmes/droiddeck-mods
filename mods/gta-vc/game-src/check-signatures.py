"""Checks signatures.json against a copy of ViceCity.exe: python3 -I check-signatures.py <ViceCity.exe>

Reads the file only. Every pattern must match exactly once and give the listed address. On another
build of the game the addresses differ, so there it prints what it found and whether each hit is single.
"""

import hashlib
import json
import os
import re
import struct
import sys

here = os.path.dirname(os.path.abspath(__file__))
table = json.load(open(os.path.join(here, "signatures.json")))
exe = open(sys.argv[1], "rb").read()
same = hashlib.sha256(exe).hexdigest() == table["sha256"]

pe = struct.unpack_from("<I", exe, 0x3C)[0]
count, optional = struct.unpack_from("<H", exe, pe + 6)[0], struct.unpack_from("<H", exe, pe + 20)[0]
for i in range(count):
    name, _, start, size, offset = struct.unpack_from("<8sIIII", exe, pe + 24 + optional + 40 * i)
    if name.rstrip(b"\0") == b".text":
        text = exe[offset : offset + size]
        break
else:
    sys.exit("no code section")



def matches(pattern):
    """Every place a pattern fits: look for its longest fixed run, then compare the rest."""
    want = [None if t == "?" else int(t, 16) for t in pattern.split()]
    runs = [(m.start(), m.group()) for m in re.finditer("1+", "".join("0" if w is None else "1" for w in want))]
    first, run = max(runs, key=lambda r: len(r[1]))
    core, at, found = bytes(want[first : first + len(run)]), -1, []
    while (at := text.find(core, at + 1)) >= 0:
        p = at - first
        if p >= 0 and p + len(want) <= len(text) and all(w is None or text[p + i] == w for i, w in enumerate(want)):
            found.append(p)
    return found


bad = 0
for s in table["signatures"]:
    hits = matches(s["pattern"])
    found = None
    if len(hits) == 1:
        value = struct.unpack_from("<i", text, hits[0] + s["at"])[0]
        found = value + start + hits[0] + s["end"] if "end" in s else value
    good = found is not None and (not same or found == int(s["address"], 16))
    bad += not good
    print("ok " if good else "BAD", s["name"], f"{len(hits)} hit(s)", hex(found) if found is not None else "-")
print(f"{'the known build' if same else 'ANOTHER BUILD'}: {len(table['signatures']) - bad} of {len(table['signatures'])} good")
sys.exit(1 if bad else 0)
