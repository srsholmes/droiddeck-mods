// Releases. What is released is decided by the versions on main, never by hand:
//
//   bun scripts/release.ts guard            fails when a released mod changed without a new version
//   bun scripts/release.ts build            makes the files of the "companions" release in dist/release, publishes nothing
//   bun scripts/release.ts publish          releases every mod whose version has no release yet, then updates "companions"
//
// Each version gets a release <id>-<version> that never changes. The release "companions" is marked latest and always holds
// the newest file of every mod, so links to releases/latest/download/<id>.ddcompanion keep working.
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { modFolders, root } from "./mods.ts";

const REPO = process.env.GITHUB_REPOSITORY ?? "srsholmes/droiddeck-mods";
const ROLLING = "companions";
/** DroidDeck refuses larger packages. */
const MAX_BYTES = 64 * 1024 * 1024;

export interface Manifest {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  games: { steam: number }[];
  permissions: string[];
}
export interface Released {
  folder: string;
  manifest: Manifest;
  sha256: string;
  size: number;
}

export const tagOf = (m: Pick<Manifest, "id" | "version">) => `${m.id}-${m.version}`;

/** An entry as DroidDeck's catalog wants it (github.com/Droid-Deck/DroidDeck-Companions, CONTRIBUTING.md), but for the screenshot. */
export function catalogEntry({ manifest: m, sha256, size }: Released, repo = REPO) {
  return {
    id: m.id,
    name: m.name,
    version: m.version,
    author: m.author,
    description: m.description,
    games: m.games.map((g) => g.steam),
    gameNames: Object.fromEntries(m.games.map((g) => [String(g.steam), m.name])),
    permissions: [...m.permissions].sort(),
    url: `https://github.com/${repo}/releases/download/${tagOf(m)}/${tagOf(m)}.ddcompanion`,
    sha256,
    size,
  };
}

/** What install.sh reads: id, version, sha256 and name, with tabs between. */
export const installList = (all: readonly Released[]) =>
  all.map(({ manifest: m, sha256 }) => `${[m.id, m.version, sha256, m.name.replace(/\s+/g, " ")].join("\t")}\n`).join("");

const installLine = (id: string) => `curl -fsSL https://github.com/${REPO}/releases/latest/download/install.sh | sh -s -- ${id}`;

export function rollingNotes(all: readonly Released[]): string {
  const rows = all.map(
    ({ folder, manifest: m }) => `| [${m.name}](https://github.com/${REPO}/blob/main/mods/${folder}/README.md) | ${m.version} | \`${m.id}\` |`,
  );
  return `The newest version of every companion. Install one on the handheld, or from a computer with the handheld connected over adb:

\`\`\`sh
${installLine("<name>")}
\`\`\`

Then import it in DroidDeck under **More > Companions**. Or download a \`.ddcompanion\` file below and pick it there with **Browse**.

| Game | Version | Name |
| --- | --- | --- |
${rows.join("\n")}
`;
}

function run(cmd: string[], opts: { cwd?: string; allowFailure?: boolean } = {}): string | undefined {
  const done = Bun.spawnSync(cmd, { cwd: opts.cwd ?? root, stdout: "pipe", stderr: "pipe" });
  if (done.exitCode === 0) return done.stdout.toString().trim();
  if (opts.allowFailure) return undefined;
  throw new Error(`${cmd.join(" ")}\n${done.stdout}${done.stderr}`);
}

const manifestOf = async (folder: string): Promise<Manifest> => JSON.parse(await readFile(join(root, "mods", folder, "companion.json"), "utf8"));

/** Everything in a mod's folder that ends up in its package. A README or a test may change without a release. */
const shipped = (folder: string) => [
  ...["companion.json", "game", "src", "public", "licenses", "LICENSE", "NOTICES.md"].map((p) => `mods/${folder}/${p}`),
  `:(exclude,glob)mods/${folder}/src/**/*.test.*`,
];

async function guard() {
  for (const folder of await modFolders()) {
    const tag = tagOf(await manifestOf(folder));
    if (run(["git", "rev-parse", "-q", "--verify", `refs/tags/${tag}`], { allowFailure: true }) === undefined) continue;
    const changed = run(["git", "diff", "--name-only", tag, "HEAD", "--", ...shipped(folder)]);
    if (!changed) continue;
    process.exitCode = 1;
    console.log(
      `FAIL mods/${folder}: ${tag} is already released, so raise the version in companion.json. Changed since:\n${changed.replace(/^/gm, "       ")}`,
    );
  }
  if (!process.exitCode) console.log("ok   versions");
}

/** Packs mods/<folder> into `out` as <id>.ddcompanion. */
async function pack(folder: string, manifest: Manifest, out: string): Promise<string> {
  const dir = join(root, "mods", folder);
  run(["bun", "run", "pack"], { cwd: dir });
  const file = join(out, `${manifest.id}.ddcompanion`);
  await cp(join(dir, "dist", `${tagOf(manifest)}.ddcompanion`), file);
  return file;
}

async function notes(folder: string, m: Manifest): Promise<string> {
  // the part after the id has to be a version: half-life-2-0.1.0 is not a release of "half-life"
  const before = run(["git", "tag", "--list", `${m.id}-*`, "--sort=-version:refname"])!
    .split("\n")
    .find((t) => /^\d+(\.\d+)+$/.test(t.slice(m.id.length + 1)) && t !== tagOf(m));
  const log = before && run(["git", "log", "--no-merges", "--max-count=30", "--pretty=- %s", `${before}..HEAD`, "--", `mods/${folder}`]);
  const readme = `https://github.com/${REPO}/blob/${tagOf(m)}/mods/${folder}/README.md`;
  return `${m.description}\n\n\`\`\`sh\n${installLine(m.id)}\n\`\`\`\n\nPictures, what it needs and how to undo it: [README](${readme}).\n${log ? `\n**Changes since ${before}**\n\n${log}\n` : ""}`;
}

/** The tags that have a release. One that was cut off before it was published is removed, so that it is made again. */
function releasedTags(ours: ReadonlySet<string>): Set<string> {
  const list = run(["gh", "release", "list", "-R", REPO, "--limit", "1000", "--json", "tagName,isDraft"])!;
  const releases = (JSON.parse(list) as { tagName: string; isDraft: boolean }[]).filter((r) => ours.has(r.tagName));
  for (const { tagName } of releases.filter((r) => r.isDraft)) run(["gh", "release", "delete", tagName, "-R", REPO, "--yes"]);
  return new Set(releases.filter((r) => !r.isDraft).map((r) => r.tagName));
}

async function release(publish: boolean) {
  const mods = await Promise.all((await modFolders()).map(async (folder) => ({ folder, manifest: await manifestOf(folder) })));
  const twice = mods.find((a, i) => mods.findIndex((b) => b.manifest.id === a.manifest.id) !== i);
  if (twice) throw new Error(`mods/${twice.folder}: another mod already has the id "${twice.manifest.id}"`);
  // An older run that ends after a newer one, or is started again later, would put old versions back in "companions".
  const tip = publish && run(["git", "ls-remote", "origin", "refs/heads/main"])!.split("\t")[0];
  if (publish && tip !== run(["git", "rev-parse", "HEAD"])) return console.log("main has a newer commit, whose own run releases everything");
  const released = publish ? releasedTags(new Set([ROLLING, ...mods.map((m) => tagOf(m.manifest))])) : new Set<string>();

  const out = join(root, "dist/release");
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  const all: Released[] = [];
  for (const { folder, manifest } of mods) {
    const tag = tagOf(manifest);
    let file = join(out, `${manifest.id}.ddcompanion`);
    const exists = released.has(tag);
    // a released version is taken as it is: packing it again gives a zip with another hash
    if (exists) run(["gh", "release", "download", tag, "-R", REPO, "-p", `${tag}.ddcompanion`, "-O", file]);
    else file = await pack(folder, manifest, out);
    const bytes = await readFile(file);
    if (bytes.length > MAX_BYTES) throw new Error(`${tag} is larger than the 64 MiB DroidDeck accepts`);
    if (publish && !exists) {
      const asset = join(root, "dist", `${tag}.ddcompanion`);
      await cp(file, asset);
      const target = run(["git", "rev-parse", "HEAD"])!;
      const create = ["gh", "release", "create", tag, asset, "-R", REPO, "--target", target, "--latest=false"];
      run([...create, "--title", `${manifest.name} ${manifest.version}`, "--notes", await notes(folder, manifest)]);
    }
    all.push({ folder, manifest, sha256: createHash("sha256").update(bytes).digest("hex"), size: bytes.length });
    console.log(`${exists ? "already released" : publish ? "released" : "packed"} ${tag} (${bytes.length} bytes)`);
  }
  if (!all.length) return console.log("no mods yet, so nothing to release");

  const index = { version: 1, packages: all.map((r) => catalogEntry(r)).sort((a, b) => a.name.localeCompare(b.name)) };
  await writeFile(join(out, "companions.json"), `${JSON.stringify(index, null, 2)}\n`);
  await writeFile(join(out, "companions.txt"), installList(all));
  await cp(join(root, "install.sh"), join(out, "install.sh"));
  await writeFile(join(root, "dist/notes.md"), rollingNotes(all));
  if (!publish) return console.log(`dist/release is ready, nothing was published`);

  const files = [...all.map((r) => `${r.manifest.id}.ddcompanion`), "companions.json", "companions.txt", "install.sh"];
  const about = ["--title", "All companions, newest versions", "--notes-file", join(root, "dist/notes.md"), "--latest"];
  const paths = files.map((f) => join(out, f));
  if (!released.has(ROLLING)) run(["gh", "release", "create", ROLLING, ...paths, "-R", REPO, ...about]);
  else {
    const old = run(["gh", "release", "view", ROLLING, "-R", REPO, "--json", "assets", "--jq", ".assets[].name"])!;
    run(["gh", "release", "upload", ROLLING, ...paths, "-R", REPO, "--clobber"]);
    run(["gh", "release", "edit", ROLLING, "-R", REPO, ...about]);
    for (const gone of old.split("\n").filter((f) => f && !files.includes(f))) run(["gh", "release", "delete-asset", ROLLING, gone, "-R", REPO, "--yes"]);
  }
  console.log(`https://github.com/${REPO}/releases/latest`);
}

if (import.meta.main) {
  const command = process.argv[2];
  if (command === "guard") await guard();
  else if (command === "build" || command === "publish") await release(command === "publish");
  else {
    console.error("usage: bun scripts/release.ts <guard|build|publish>");
    process.exitCode = 2;
  }
}
