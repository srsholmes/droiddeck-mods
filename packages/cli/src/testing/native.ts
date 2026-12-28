import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const native = join(import.meta.dirname, "../../../../game-link/native");
const SHARED = ["test/plat_fake.c", "link.c", "topics.c", "reads.c", "steps.c", "stay.c"].map((f) => join(native, f));

/**
 * Builds a helper on game-link/native for this machine, with the stand-in platform (game-link/native/test/plat_fake.c says
 * how to run it) and the memory checks on. Gives the program's path. Use it once in a test file, before the tests.
 * @param files the game's own .c files
 * @param options for the compiler, such as "-DSETTLE_MS=100u"
 */
export function buildNative(files: string[], options: string[] = []): string {
  const program = join(mkdtempSync(join(tmpdir(), "helper-")), "helper");
  const strict = ["-Wall", "-Wextra", "-Werror", "-Wno-format-truncation", "-fsanitize=address,undefined", "-fno-sanitize-recover=all"];
  execFileSync("cc", [
    "-std=gnu11",
    "-D_GNU_SOURCE",
    "-O1",
    ...strict,
    `-I${native}`,
    ...options,
    ...files,
    ...SHARED,
    "-o",
    program,
    "-lm",
    "-lpthread",
    "-ldl",
  ]);
  return program;
}

/** Memory of a made-up game, as the stand-in platform reads it: each piece with its address. */
export function memoryFile(pieces: Iterable<readonly [address: number | bigint, bytes: Uint8Array]>): Buffer {
  return Buffer.concat(
    [...pieces].flatMap(([address, bytes]) => {
      const head = Buffer.alloc(12);
      head.writeBigUInt64LE(BigInt(address), 0);
      head.writeUInt32LE(bytes.length, 8);
      return [head, bytes];
    }),
  );
}
