/** Reads the game's binary files: little-endian, texts with their length in front (as .NET writes them). */
export class Reader {
  private readonly view: DataView;
  private readonly bytes: Uint8Array;
  private readonly words = new TextDecoder();
  at = 0;

  constructor(file: ArrayBuffer) {
    this.view = new DataView(file);
    this.bytes = new Uint8Array(file);
  }
  get done() {
    return this.at >= this.bytes.length;
  }
  u8() {
    return this.view.getUint8(this.at++);
  }
  i16() {
    this.at += 2;
    return this.view.getInt16(this.at - 2, true);
  }
  i32() {
    this.at += 4;
    return this.view.getInt32(this.at - 4, true);
  }
  f32() {
    this.at += 4;
    return this.view.getFloat32(this.at - 4, true);
  }
  take(n: number) {
    if (this.at + n > this.bytes.length) throw new RangeError("the file ends too early");
    this.at += n;
    return this.bytes.subarray(this.at - n, this.at);
  }
  text() {
    let length = 0;
    for (let shift = 0, more = true; more; shift += 7) {
      const b = this.u8();
      length |= (b & 127) << shift;
      more = b > 127;
    }
    return this.words.decode(this.take(length));
  }
}
