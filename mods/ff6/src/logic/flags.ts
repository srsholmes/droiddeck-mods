/** The game's story and treasure bits, and the small rule language of the missables data. */
export interface Flags {
  story: string;
  treasure: string;
}

/** undefined when the bit was never sent. */
export function bit(words: string, index: number): boolean | undefined {
  const word = words.slice((index >> 5) * 8, (index >> 5) * 8 + 8);
  return word.length === 8 ? ((parseInt(word, 16) >>> (index & 31)) & 1) === 1 : undefined;
}

/**
 * Rules such as "S4:143|(S1:203&!S2:41)". S and T are story and treasure bits in segments of 256: S2:41 is story bit 297.
 * Anything we cannot know (a beaten monster, a missing bit) is undefined, and so is a rule that depends on it.
 */
export function rule(text: string, flags: Flags): boolean | undefined {
  const tokens = text.match(/[ST]\d+:\d+|[a-z]+:\d+|[!&|()]/g) ?? [];
  let i = 0;
  const atom = (): boolean | undefined => {
    const t = tokens[i++];
    if (t === "!") {
      const v = atom();
      return v === undefined ? undefined : !v;
    }
    if (t === "(") {
      const v = any();
      i++;
      return v;
    }
    const m = /^([ST])(\d+):(\d+)$/.exec(t ?? "");
    return m ? bit(m[1] === "S" ? flags.story : flags.treasure, (Number(m[2]) - 1) * 256 + Number(m[3])) : undefined;
  };
  const all = () => {
    let v = atom();
    while (tokens[i] === "&") {
      i++;
      const w = atom();
      v = v === false || w === false ? false : v === undefined || w === undefined ? undefined : true;
    }
    return v;
  };
  const any = (): boolean | undefined => {
    let v = all();
    while (tokens[i] === "|") {
      i++;
      const w = all();
      v = v === true || w === true ? true : v === undefined || w === undefined ? undefined : false;
    }
    return v;
  };
  return any();
}
