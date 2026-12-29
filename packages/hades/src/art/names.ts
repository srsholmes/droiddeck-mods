/** The game's .sjson animation lists, read only for "this icon name is that file". */
export function readNames(sjson: string): Map<string, string> {
  const files = new Map<string, string>();
  for (const block of sjson.split(/\}\s*,?\s*\{|\n\s*\n/)) {
    const name = /^\s*Name\s*=\s*"([^"]+)"/m.exec(block)?.[1];
    const file = /^\s*FilePath\s*=\s*"([^"]+)"/m.exec(block)?.[1];
    if (name && file && !files.has(name)) files.set(name, file);
  }
  return files;
}

/** Hades lists "Boon_Zeus_01_Large", its scripts say "Boon_Zeus_01". Hades II uses the plain name. */
export function iconFile(names: ReadonlyMap<string, string>, icon: string): string {
  // One icon of Hades (Athena's attack) has no file in the list, but the picture has the usual name.
  return names.get(`${icon}_Large`) ?? names.get(icon) ?? `GUI\\Screens\\BoonIcons\\${icon.replace(/^Boon_/, "")}_Large`;
}
