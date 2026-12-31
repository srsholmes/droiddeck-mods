/** Reads the game's files, little end first. Past the end it throws, so a damaged file never becomes a wrong picture. */
export class Reader {
  private at = 0;
  constructor(private readonly b: Uint8Array) {}
  bytes(n: number): Uint8Array {
    if (n < 0 || this.at + n > this.b.length) throw new Error("the file ends too early");
    return this.b.subarray(this.at, (this.at += n));
  }
  u8 = (): number => this.bytes(1)[0]!;
  u16 = (): number => this.u8() | (this.u8() << 8);
  i16 = (): number => (this.u16() << 16) >> 16;
  u32 = (): number => (this.u16() | (this.u16() << 16)) >>> 0;
  /** Its length first; the game's strings carry a closing 0. */
  text = (): string => new TextDecoder("latin1").decode(this.bytes(this.u8())).replace(/\0.*$/s, "");
  expect(mark: string) {
    for (const c of mark) if (this.u8() !== c.charCodeAt(0)) throw new Error(`not a ${mark} file`);
  }
}
