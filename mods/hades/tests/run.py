#!/usr/bin/env python3
"""Checks the game side without the game: the launcher's line handling, the exporter on three Lua versions, and the install.

    uv run --with lupa python mods/hades/tests/run.py [--scripts <Content/Scripts>] [--rules <rules.json>] [--keep <folder>]

--scripts also runs the exporter on your own copy of the game's scripts, which are only read. What it writes holds names
from the game, so keep that out of the repository.
"""
import argparse
import concurrent.futures
import importlib
import multiprocessing
import pathlib
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
MOD = HERE.parent


def lua(version, script, *args):
    runtime = importlib.import_module(f"lupa.{version}").LuaRuntime(unpack_returned_tuples=True)
    runtime.globals().arg = runtime.table_from([str(a) for a in args])
    runtime.eval("dofile")(str(HERE / script))


def shell(*command):
    done = subprocess.run([str(c) for c in command], capture_output=True, text=True)
    if done.returncode:
        raise RuntimeError(done.stdout + done.stderr)
    return done.stdout.strip()


def in_lua(version, script, out, *args):
    """In a process of its own, so that its printing can be caught."""
    return shell(sys.executable, HERE / "run.py", "--lua", version, script, *args, out)


def exporter(version, tmp):
    said = []
    for script in ("exporter_test.lua", "hiding_test.lua"):
        lines = tmp / f"{version}-{script}.txt"
        said += [in_lua(version, script, lines, MOD), shell("bun", HERE / "check-lines.ts", lines)]
    return "\n".join(said)


def shipped(tmp, scripts, rules):
    lines, report = tmp / "shipped.txt", tmp / "shipped.out"
    report.write_text(in_lua("lua52", "shipped_data_test.lua", lines, MOD, scripts))
    said = [x for x in report.read_text().splitlines() if not x.startswith("HELD")] + [shell("bun", HERE / "check-lines.ts", lines)]
    if rules:
        said.append(shell(sys.executable, "-I", HERE / "compare_rules.py", rules, lines, report))
    return "\n".join(said)


def relay(tmp, sanitizer):
    program = tmp / f"relay-{sanitizer[:4]}"
    shell("cc", "-std=c11", "-g", "-O1", "-Wall", "-Wextra", "-Werror", "-pthread", f"-fsanitize={sanitizer}", "-o", program, HERE / "relay_test.c", MOD / "game-src/relay.c")
    return shell(program)


def main():
    if sys.argv[1:2] == ["--lua"]:
        return lua(*sys.argv[2:])
    p = argparse.ArgumentParser()
    p.add_argument("--scripts")
    p.add_argument("--rules")
    p.add_argument("--keep")
    a = p.parse_args()
    failed = False
    with tempfile.TemporaryDirectory() as folder, concurrent.futures.ThreadPoolExecutor() as pool:
        tmp = pathlib.Path(a.keep or folder)
        jobs = {f"exporter {v}": pool.submit(exporter, v, tmp) for v in ("lua51", "lua52", "lua53")}
        jobs |= {f"launcher {s}": pool.submit(relay, tmp, s) for s in ("address,undefined", "thread")}
        jobs["install"] = pool.submit(shell, sys.executable, HERE / "install_test.py", MOD)
        if a.scripts:
            jobs["the game's own scripts"] = pool.submit(shipped, tmp, a.scripts, a.rules)
        for name, job in jobs.items():
            error = job.exception()
            failed |= error is not None
            print(f"== {name}: {'FAILED' if error else 'ok'}\n{error or job.result()}")
    sys.exit(failed)


if __name__ == "__main__":
    main()
