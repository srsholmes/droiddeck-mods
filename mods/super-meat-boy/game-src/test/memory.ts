import { memoryFile } from "@mods/cli/testing";

const BASE = 0x400000;
const DATA = 0x2000000;
const MENU = 0x3000000;
const SIGN = 0x3800000;
export const NEVER = 1e8;
/** The states of the menu object that the tests use. */
export const SCREEN = { play: 0, levels: 1, chapters: 3, characters: 4, main: 15, pause: 17 };

/** A made-up Super Meat Boy 1.2.5, laid out as game-src/addr.h says. */
export class Memory {
  private readonly header = Buffer.alloc(0x200);
  private readonly globals = Buffer.alloc(0x1bc);
  private readonly menuPtr = Buffer.alloc(0x1c);
  private readonly finish = Buffer.alloc(0x3cc);
  private readonly chapterAt = Buffer.alloc(4);
  private readonly menu = Buffer.alloc(0x1040);
  private readonly signAt = Buffer.alloc(0x30);
  private readonly data = Buffer.alloc(0x3a30);

  constructor(size = 0x33c000) {
    this.header.write("MZ");
    this.header.writeUInt32LE(0x80, 0x3c);
    this.header.writeUInt32LE(0x4550, 0x80);
    this.header.writeUInt32LE(0x55555555, 0x88);
    this.header.writeUInt32LE(size, 0x80 + 0x50);
    this.globals.writeUInt32LE(DATA, 0x1b8);
    this.menuPtr.writeUInt32LE(MENU);
    for (let i = 0; i < 600; i++) this.data.writeFloatLE(NEVER, 0x60 + 12 * i);
    this.data.writeUInt32LE(1, 0x5c);
    this.data.writeUInt32LE(0x101, 0x3954);
    this.time(NEVER);
    this.screen(SCREEN.main);
  }
  pointers(data: number, menu: number) {
    this.globals.writeUInt32LE(data, 0x1b8);
    this.menuPtr.writeUInt32LE(menu);
  }
  screen(state: number) {
    this.menu.writeUInt32LE(state, 0x8e0);
    this.globals[0] = state === SCREEN.play ? 1 : 0;
  }
  place(chapter: number, world: number, level: number) {
    this.data.writeUInt32LE(chapter, 0x38bc);
    this.data.writeUInt32LE(world, 0x38c0);
    this.data.writeUInt32LE(level, 0x38c4);
    this.menu.writeUInt32LE(world, 0x38c);
    this.menu.writeUInt32LE(level, 0x8dc);
    this.sign(level, level === 98 ? 0x10 : 0);
  }
  /** The sign stood on in the level select: kind 0 is a level, 3 a warp zone, whose numbers start at 0 as well. The level picked stays. */
  sign(number: number, kind: number) {
    this.menu.writeUInt32LE(SIGN, 0x8cc);
    this.signAt.writeUInt32LE(number);
    this.signAt.writeUInt32LE(kind, 4);
  }
  /** No sign is known. */
  noSign() {
    this.menu.writeUInt32LE(0, 0x8cc);
  }
  deaths(n: number) {
    this.data.writeUInt32LE(n, 0x38ac);
  }
  /** What the clock said when Bandage Girl was reached; NEVER while playing. */
  time(seconds: number) {
    this.finish.writeFloatLE(seconds, 0x3c0);
    this.finish.writeUInt32LE(seconds >= 0.05 && seconds < NEVER ? 0 : 1);
  }
  /** After the finish the game shows the attempt again: the clock is empty, but nothing is waiting to be recorded. */
  replay() {
    this.time(NEVER);
    this.finish.writeUInt32LE(0);
  }
  /** The screen is covered on the way to another level. */
  leaving(on: boolean) {
    this.globals.writeUInt32LE(on ? 1 : 0, 0x18);
  }
  character(n: number) {
    this.finish.writeUInt32LE(n, 0x3c8);
  }
  race(on: boolean) {
    this.menuPtr.writeUInt32LE(on ? 1 : 0, 0x18);
  }
  /** A saved replay is watched, from the main menu. */
  watching(on: boolean) {
    this.menu.writeUInt16LE(on ? 1 : 0, 0x1038);
  }
  record(id: number, flags: number, time = NEVER) {
    this.data.writeFloatLE(time, 0x60 + 12 * id);
    this.data.writeUInt32LE(flags, 0x64 + 12 * id);
  }
  chapter(n: number, [light, dark, bandages, warpLevels]: readonly number[], flags = 0, warps = 0) {
    this.data.set([light!, dark!, bandages!, warpLevels!], 0x38cc + 12 * n);
    this.data.writeUInt16LE(flags, 0x38cc + 12 * n + 4);
    this.data[0x38cc + 12 * n + 6] = warps;
  }
  loaded(mark: number) {
    this.data.writeUInt32LE(mark, 0x5c);
  }
  file() {
    return memoryFile([
      [BASE, this.header],
      [BASE + 0x30a1c8, this.globals],
      [BASE + 0x30ac90, this.menuPtr],
      [BASE + 0x2f66fc, this.finish],
      [BASE + 0x2f79ac, this.chapterAt],
      [MENU, this.menu],
      [SIGN, this.signAt],
      [DATA, this.data],
    ]);
  }
}
