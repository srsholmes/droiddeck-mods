import { createHash } from "node:crypto";
import { memoryFile } from "@mods/cli/testing";
import type { SceneName } from "./pack.ts";

const BASE = 0x400000;
const ENTITIES = 0x469a10;
const DATA = 0x268000;
const DATA_N = 0x85efac;
const LIST = 0x2000000;
const STATICS = 0x3000000;
const CLASS = 0x8a0000; // in .data, behind the entities
export const STATE = { loading: 0, running: 1, paused: 3 };

/** A made-up Sonic Mania 1.06.0503, laid out as game-src/addr.h says. */
export class Memory {
  private readonly header = Buffer.alloc(0x200);
  private readonly data = Buffer.alloc(DATA_N);
  private readonly list: Buffer;
  /** The class's own variables, and the save behind them. */
  private readonly statics = Buffer.alloc(0x400);

  constructor(scenes: readonly SceneName[], stamp = 0x5c7e8ba2, size = 0xb56000) {
    this.header.write("MZ");
    this.header.writeUInt32LE(0x80, 0x3c);
    this.header.writeUInt32LE(0x4550, 0x80);
    this.header.writeUInt32LE(stamp, 0x88);
    this.header.writeUInt32LE(size, 0x80 + 0x50);
    this.list = Buffer.alloc(0x4c * scenes.length);
    scenes.forEach((s, i) => {
      this.list.write(s.folder, 0x4c * i + 0x30, "latin1");
      this.list.write(s.id, 0x4c * i + 0x40, "latin1");
      this.list[0x4c * i + 0x48] = s.filter;
    });
    this.data.writeUInt32LE(LIST, 0xa535ac + 4 - DATA);
  }
  scene(n: number, state = STATE.running) {
    this.data.writeUInt16LE(n, 0xa535ac + 0x18 - DATA);
    this.data[0xa535ac + 0x36 - DATA] = state;
  }
  private entity = (slot: number, offset: number) => ENTITIES + 0x458 * slot + offset - DATA;
  thing(slot: number, cls: number, id: number, x: number, y: number) {
    this.data.writeInt32LE(x * 65536, this.entity(slot, 0));
    this.data.writeInt32LE(y * 65536, this.entity(slot, 4));
    this.data.writeUInt16LE(cls, this.entity(slot, 0x36));
    this.data.writeInt32LE(id, this.entity(slot, 0x5c));
  }
  gone(slot: number) {
    this.data.fill(0, this.entity(slot, 0), this.entity(slot + 1, 0));
  }
  ringOn(slot: number, on: boolean) {
    this.data.writeInt32LE(on ? 1 : 0, this.entity(slot, 0x8c));
  }
  passed(slot: number) {
    this.data[this.entity(slot, 0xd8)] = 1;
  }
  player({
    x,
    y,
    vx = 0,
    vy = 0,
    who = 1,
    rings = 0,
    ringsLife = 100,
    lives = 3,
    score = 0,
    scoreLife = 50000,
  }: Partial<Record<string, number>> & { x: number; y: number }) {
    this.thing(0, 2, 0, x, y);
    const put = (offset: number, value: number) => this.data.writeInt32LE(Math.round(value), this.entity(0, offset));
    put(0x10, (vx * 65536) / 60);
    put(0x14, (vy * 65536) / 60);
    [who, rings, ringsLife, 0, lives, score, scoreLife].forEach((value, i) => put(0xc0 + 4 * i, value!));
  }
  /** The game's class of saves and the save it points to. `rings`: bits of the giant rings used in the zone. */
  save({ emeralds = 0, continues = 0, rings = 0, state = 1 } = {}) {
    createHash("md5")
      .update("SaveGame")
      .digest()
      .copy(this.data, CLASS - DATA);
    this.data.writeUInt32LE(BASE + CLASS + 0x100, CLASS + 0x34 - DATA);
    this.data.writeUInt32LE(STATICS, CLASS + 0x100 - DATA);
    this.statics.writeUInt32LE(STATICS + 0x100, 0x10);
    const put = (offset: number, value: number) => this.statics.writeInt32LE(value, 0x100 + offset);
    put(0x58, state);
    put(0x5c, 1);
    put(0x64, 3);
    put(0x70, emeralds);
    put(0x74, continues);
    put(0x80, rings);
  }
  /** All but the program's head has gone. */
  unreadable = () => memoryFile([[BASE, this.header]]);
  file() {
    return memoryFile([
      [BASE, this.header],
      [BASE + DATA, this.data],
      [LIST, this.list],
      [STATICS, this.statics],
    ]);
  }
}
