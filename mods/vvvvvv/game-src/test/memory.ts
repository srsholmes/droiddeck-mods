import { memoryFile } from "@mods/cli/testing";
import { AT, BASE, program } from "./program.ts";

export const STATE = { play: 0, title: 1, map: 2, teleporter: 3, ending: 4, editor: 6, loading: 7 };
const THINGS = 0x2000000;
const LISTS = 0x2100000;
const TEXTS = 0x2200000;

/** A made-up VVVVVV in play, laid out as game-src/addr.h says. */
export class Memory {
  readonly game = Buffer.alloc(2784);
  readonly map = Buffer.alloc(8800);
  readonly obj = Buffer.alloc(472);
  private readonly things = Buffer.alloc(208 * 3);
  private readonly lists = Buffer.alloc(400);
  private readonly texts = Buffer.alloc(1024);
  gameAt = AT.game;
  /** Changing data that holds nothing, so that a search has something to read. */
  private readonly rest = Buffer.alloc(0x20000);

  constructor() {
    this.game.write("[vVvVvV]game");
    this.game.writeInt32LE(-1, 920);
    this.room(114, 104);
    this.text(0, "First Place");
    this.text(200, "");
    this.map.writeUInt32LE(TEXTS, 8420);
    this.map.writeUInt32LE(TEXTS + 200, 8428);
    this.list(8552, 0, [
      [4, 15],
      [12, 9],
    ]);
    this.list(8568, 100, [
      [15, 13],
      [6, 3],
      [11, 12],
    ]);
    this.obj.writeUInt32LE(THINGS, 0);
    this.obj.writeUInt32LE(THINGS + this.things.length, 4);
    this.things.writeInt32LE(5, 4); // something else, listed before Viridian
    this.viridian(148, 108);
  }
  state(n: number, ingame = false) {
    this.game.writeUInt32LE(n, 172);
    this.game[2742] = ingame ? 1 : 0;
  }
  room(x: number, y: number) {
    this.game.writeInt32LE(x, 92);
    this.game.writeInt32LE(y, 96);
  }
  text(at: number, s: string | Uint8Array) {
    this.texts.fill(0, at, at + 200);
    this.texts.set(typeof s === "string" ? Buffer.from(s) : s, at);
  }
  /** Text as the compiler keeps it in an object: inside when it is short. */
  string(into: Buffer, at: number, s: string, spare = 600) {
    const bytes = Buffer.from(s);
    into.fill(0, at, at + 28);
    into.writeUInt32LE(bytes.length, at + 16);
    into.writeUInt32LE(bytes.length < 16 ? 15 : 63, at + 20);
    if (bytes.length < 16) return void into.set(bytes, at);
    this.text(spare, s);
    into.writeUInt32LE(TEXTS + spare, at);
  }
  list(at: number, spare: number, rooms: [number, number][]) {
    rooms.flat().forEach((n, i) => this.lists.writeInt32LE(n, spare + 4 * i));
    this.map.writeUInt32LE(LISTS + spare, at);
    this.map.writeUInt32LE(LISTS + spare + 8 * rooms.length, at + 4);
  }
  viridian(x: number, y: number, blinks = false) {
    this.things[208] = blinks ? 1 : 0;
    this.things.writeInt32LE(y, 208 + 188);
    this.things.writeInt32LE(x, 208 + 192);
  }
  time(hours: number, minutes: number, seconds: number) {
    [seconds, minutes, hours].forEach((n, i) => this.game.writeInt32LE(n, 244 + 4 * i));
  }
  deaths(n: number) {
    this.game.writeInt32LE(n, 228);
  }
  save(at: 16 | 52, seconds: number, trinkets: number, crew: number[]) {
    this.game[at] = 1;
    this.game.writeInt32LE(seconds % 60, at + 4);
    this.game.writeInt32LE(Math.floor(seconds / 60), at + 8);
    this.game.writeInt32LE(trinkets, at + 24);
    this.game.set(crew, at + 28);
  }
  file() {
    const header = program().subarray(0, 0x400);
    const at = (rva: number) => BASE + rva;
    return memoryFile([
      [at(0), header],
      [at(this.gameAt), this.game],
      [at(AT.map), this.map],
      [at(AT.obj), this.obj],
      [THINGS, this.things],
      [LISTS, this.lists],
      [TEXTS, this.texts],
      [at(0x3000), this.data()],
    ]);
  }
  private data() {
    this.rest.set(this.game, this.gameAt - 0x3000);
    return this.rest;
  }
}
