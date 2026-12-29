// Releases. Nobody raises versions, tags or uploads by hand:
//
//   bun scripts/release.ts build     packs every mod into dist/release and says what a release would do, publishes nothing
//   bun scripts/release.ts publish   releases the mods that changed, then updates "companions"
//
// A mod has changed when what is in its package differs from its last release, whether through its own files, a shared package
// or a library. Only then it gets a new version (scripts/versions.ts) and a release <id>-<version>, which never changes. The
// release tags hold the versions; the one in companion.json is where a mod starts, and can be raised to skip ahead (1.0.0).
// The release "companions" is marked latest and always holds the newest file of every mod, so links to
// releases/latest/download/<id>.ddcompanion keep working.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { appendFile, cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { modFolders, root } from "./mods.ts";
import { compare, levelOf, newest, next } from "./versions.ts";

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

/** An entry as DroidDeck's catalog wants it (gitlab.com/droiddeck/DroidDeck-Companions, CONTRIBUTING.md), but for the screenshot. */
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

Then import it in DroidDeck under **More > Companions**, and the first time open it there and tap **Turn on**. Or download a \`.ddcompanion\` file below and pick it there with **Browse**.

| Game | Version | Name |
| --- | --- | --- |
${rows.join("\n")}
`;
}

function run(cmd: string[], opts: { cwd?: string } = {}): string {
  const done = Bun.spawnSync(cmd, { cwd: opts.cwd ?? root, stdout: "pipe", stderr: "pipe" });
  if (done.exitCode === 0) return done.stdout.toString().trim();
  throw new Error(`${cmd.join(" ")}\n${done.stdout}${done.stderr}`);
}

const manifestOf = async (folder: string): Promise<Manifest> => JSON.parse(await readFile(join(root, "mods", folder, "companion.json"), "utf8"));

/** Packs mods/<folder> as `file`. */
async function pack(folder: string, manifest: Manifest, file: string) {
  const dir = join(root, "mods", folder);
  run(["bun", "run", "pack"], { cwd: dir });
  await cp(join(dir, "dist", `${tagOf(manifest)}.ddcompanion`), file);
}

/** Puts another version into the companion.json of a package. */
async function stamp(file: string, manifest: Manifest) {
  const dir = await mkdtemp(join(tmpdir(), "stamp-"));
  await writeFile(join(dir, "companion.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  run(["zip", "-qX", file, "companion.json"], { cwd: dir });
  await rm(dir, { recursive: true });
}

/** A package's files and their hashes, without its version: packing the same thing again gives the same text. */
async function contents(file: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "contents-"));
  run(["unzip", "-q", file, "-d", dir]);
  const lines: string[] = [];
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const name = path.slice(dir.length + 1);
    let bytes: Buffer | string = await readFile(path);
    if (name === "companion.json") bytes = JSON.stringify({ ...JSON.parse(bytes.toString()), version: "" });
    lines.push(`${name} ${createHash("sha256").update(bytes).digest("hex")}`);
  }
  await rm(dir, { recursive: true });
  return lines.sort().join("\n");
}

/** The paths whose commits tell what changed for a mod's players: its own and the shared packages in its page. Not bun.lock: every new mod changes that. */
async function sources(folder: string): Promise<string[]> {
  const shared = new Map<string, string>(); // name in package.json -> folder
  const packages = join(root, "packages");
  for (const p of existsSync(packages) ? await readdir(packages) : []) {
    const file = join(packages, p, "package.json");
    if (existsSync(file)) shared.set(JSON.parse(await readFile(file, "utf8")).name, `packages/${p}`);
  }
  const found = new Set([`mods/${folder}`]);
  for (const dir of found) {
    const { dependencies = {} } = JSON.parse(await readFile(join(root, dir, "package.json"), "utf8")) as { dependencies?: Record<string, string> };
    for (const name of Object.keys(dependencies)) if (shared.has(name)) found.add(shared.get(name)!); // a Set also visits what is added on the way
  }
  return [...found];
}

/** The messages of the commits since `tag` that touch a mod. */
async function commits(folder: string, tag: string): Promise<string[]> {
  const log = run(["git", "log", "--no-merges", "--pretty=%B%x00", `${tag}..HEAD`, "--", ...(await sources(folder))]);
  return log
    .split("\0")
    .map((m) => m.trim())
    .filter(Boolean);
}

function notes(folder: string, m: Manifest, last: string | undefined, messages: readonly string[]): string {
  const readme = `https://github.com/${REPO}/blob/${tagOf(m)}/mods/${folder}/README.md`;
  const list = messages.slice(0, 30).map((text) => `- ${text.split("\n")[0]}`);
  if (!list.length) list.push("- newer libraries");
  const changes = last ? `\n**Changes since ${last}**\n\n${list.join("\n")}\n` : "";
  return `${m.description}\n\n\`\`\`sh\n${installLine(m.id)}\n\`\`\`\n\nPictures, what it needs and how to undo it: [README](${readme}).\n${changes}`;
}

/** The tags that have a release. One of ours that was cut off before it was published does not count, and is removed when publishing. */
function releasedTags(ids: readonly string[], publish: boolean): string[] {
  const list = run(["gh", "release", "list", "-R", REPO, "--limit", "1000", "--json", "tagName,isDraft"]);
  const releases = JSON.parse(list) as { tagName: string; isDraft: boolean }[];
  const ours = (tag: string) => tag === ROLLING || ids.some((id) => versionsOf(id, [tag]).length);
  if (publish) for (const { tagName } of releases.filter((r) => r.isDraft && ours(r.tagName))) run(["gh", "release", "delete", tagName, "-R", REPO, "--yes"]);
  return releases.filter((r) => !r.isDraft).map((r) => r.tagName);
}

/** The versions of a mod among the tags. half-life-2-0.1.0 is none of "half-life". */
export const versionsOf = (id: string, tags: readonly string[]) =>
  tags.filter((t) => t.startsWith(`${id}-`) && /^\d+\.\d+\.\d+$/.test(t.slice(id.length + 1))).map((t) => t.slice(id.length + 1));

async function release(publish: boolean) {
  const mods = await Promise.all((await modFolders()).map(async (folder) => ({ folder, manifest: await manifestOf(folder) })));
  const twice = mods.find((a, i) => mods.findIndex((b) => b.manifest.id === a.manifest.id) !== i);
  if (twice) throw new Error(`mods/${twice.folder}: another mod already has the id "${twice.manifest.id}"`);
  // An older run that ends after a newer one, or is started again later, would put old versions back in "companions".
  const tip = publish && run(["git", "ls-remote", "origin", "refs/heads/main"]).split("\t")[0];
  if (publish && tip !== run(["git", "rev-parse", "HEAD"])) return console.log("main has a newer commit, whose own run releases everything");
  const tags = mods.length
    ? releasedTags(
        mods.map((m) => m.manifest.id),
        publish,
      )
    : [];

  const out = join(root, "dist/release");
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  const all: Released[] = [];
  const plan: string[] = [];
  for (const { folder, manifest: own } of mods) {
    const file = join(out, `${own.id}.ddcompanion`);
    await pack(folder, own, file);
    let manifest = own;
    let messages: string[] = [];
    const version = newest(versionsOf(own.id, tags));
    const last = version && `${own.id}-${version}`;
    let changed = true;
    if (last) {
      const before = join(root, "dist", `${last}.ddcompanion`);
      run(["gh", "release", "download", last, "-R", REPO, "-p", `${last}.ddcompanion`, "-O", before, "--clobber"]);
      changed = (await contents(file)) !== (await contents(before)) || compare(own.version, version) > 0;
      if (changed) {
        messages = await commits(folder, last);
        const raised = next(version, levelOf(messages));
        manifest = { ...own, version: newest([raised, own.version])! };
        await stamp(file, manifest);
      } else {
        manifest = { ...own, version };
        await cp(before, file); // the file as it was released: packing it again gives a zip with another hash
      }
    }
    const tag = tagOf(manifest);
    const bytes = await readFile(file);
    if (bytes.length > MAX_BYTES) throw new Error(`${tag} is larger than the 64 MiB DroidDeck accepts`);
    if (publish && changed) {
      const asset = join(root, "dist", `${tag}.ddcompanion`);
      await cp(file, asset);
      const create = ["gh", "release", "create", tag, asset, "-R", REPO, "--target", run(["git", "rev-parse", "HEAD"]), "--latest=false"];
      run([...create, "--title", `${manifest.name} ${manifest.version}`, "--notes", notes(folder, manifest, last, messages)]);
    }
    all.push({ folder, manifest, sha256: createHash("sha256").update(bytes).digest("hex"), size: bytes.length });
    plan.push(`| ${manifest.name} | ${version ?? "none"} | ${changed ? `**${manifest.version}**` : "no change"} |`);
    console.log(`${own.id}: ${changed ? `${version ?? "first release"} -> ${manifest.version}` : `${version}, no change`}`);
  }
  if (!all.length) return console.log("no mods yet, so nothing to release");

  const index = { version: 1, packages: all.map((r) => catalogEntry(r)).sort((a, b) => a.name.localeCompare(b.name)) };
  await writeFile(join(out, "companions.json"), `${JSON.stringify(index, null, 2)}\n`);
  await writeFile(join(out, "companions.txt"), installList(all));
  await cp(join(root, "install.sh"), join(out, "install.sh"));
  await writeFile(join(root, "dist/notes.md"), rollingNotes(all));
  const title = publish ? "Released" : "What merging this releases";
  const table = `### ${title}\n\n| Companion | Last release | New version |\n| --- | --- | --- |\n${plan.join("\n")}\n`;
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, table);
  if (!publish) return console.log(`dist/release is ready, nothing was published`);

  const files = [...all.map((r) => `${r.manifest.id}.ddcompanion`), "companions.json", "companions.txt", "install.sh"];
  const about = ["--title", "All companions, newest versions", "--notes-file", join(root, "dist/notes.md"), "--latest"];
  const paths = files.map((f) => join(out, f));
  if (!tags.includes(ROLLING)) run(["gh", "release", "create", ROLLING, ...paths, "-R", REPO, ...about]);
  else {
    const old = run(["gh", "release", "view", ROLLING, "-R", REPO, "--json", "assets", "--jq", ".assets[].name"]);
    run(["gh", "release", "upload", ROLLING, ...paths, "-R", REPO, "--clobber"]);
    run(["gh", "release", "edit", ROLLING, "-R", REPO, ...about]);
    for (const gone of old.split("\n").filter((f) => f && !files.includes(f))) run(["gh", "release", "delete-asset", ROLLING, gone, "-R", REPO, "--yes"]);
  }
  console.log(`https://github.com/${REPO}/releases/latest`);
}

if (import.meta.main) {
  const command = process.argv[2];
  if (command === "build" || command === "publish") await release(command === "publish");
  else {
    console.error("usage: bun scripts/release.ts <build|publish>");
    process.exitCode = 2;
  }
}
