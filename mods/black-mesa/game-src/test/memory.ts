import { memoryFile } from "@mods/cli/testing";
import { client, engine, SIZE } from "./program.ts";

export const BASE = { engine: 0x20000000, client: 0x30000000 };
const LIST = 0x40000000;
const PLAYER = 0x41000000;
const WEAPON = 0x42000000;
const CHANNEL = 0x43000000;
const SERIAL = 5;

/** A made-up Black Mesa in a level, laid out as its two libraries say. */
export class Memory {
  private readonly engineData = Buffer.alloc(SIZE);
  private readonly clientData = Buffer.alloc(SIZE);
  private readonly list = Buffer.alloc(4 + 16 * 128);
  readonly player = Buffer.alloc(0x1000);
  readonly weapon = Buffer.alloc(0x800);
  private readonly channel = Buffer.alloc(0x100);

  constructor(
    private readonly c = client(),
    private readonly e = engine(),
  ) {
    c.file.copy(this.clientData, 0, 0, 0x400);
    e.file.copy(this.engineData, 0, 0, 0x400);
    this.clientData.writeUInt32LE(LIST, c.list);
    this.engineData.writeUInt32LE(CHANNEL, e.at.channel);
    this.channel.writeUInt32LE(BASE.engine + e.channelKind, 0);
    this.server(true);
    this.level("bm_c1a2a");
    this.player.writeUInt32LE(BASE.client + c.functions, 0);
    this.thing(1, PLAYER);
    this.thing(77, WEAPON);
    this.health(78);
    this.suit(true);
    this.armour(45);
    this.holds({ clip: 30, type: 1, alt: 6 });
  }
  private thing(i: number, at: number) {
    this.list.writeUInt32LE(at, 4 + 16 * i);
    this.list.writeUInt32LE(SERIAL, 8 + 16 * i);
  }
  level(name: string | undefined) {
    this.engineData.writeUInt32LE(name === undefined ? 2 : 6, this.e.at.state);
    this.engineData.fill(0, this.e.at.level, this.e.at.level + 64);
    this.engineData.write(name ?? "", this.e.at.level);
  }
  /** Our number among the players. */
  slot(i: number) {
    this.engineData.writeUInt32LE(i, this.e.at.slot);
    this.thing(1, 0);
    this.thing(i + 1, PLAYER);
  }
  server(own: boolean) {
    this.channel.writeUInt32LE(own ? 1 : 3, 0x98);
  }
  there(yes: boolean) {
    this.thing(1, yes ? PLAYER : 0);
  }
  health(n: number) {
    this.player.writeInt32LE(n, this.c.places.m_iHealth);
  }
  /** `base` is the same name in the class below: the game leaves it at 0. */
  armour(n: number, base = 0) {
    this.player.writeInt32LE(n, this.c.armour.own);
    this.player.writeInt32LE(base, this.c.armour.base);
  }
  suit(on: boolean) {
    this.player[this.c.places.m_Local + this.c.places.m_bWearingSuit] = on ? 1 : 0;
  }
  ammo(kind: number, n: number) {
    this.player.writeInt32LE(n, this.c.places.m_iAmmo + 4 * kind);
  }
  holds(w: { clip?: number; type?: number; alt?: number; serial?: number } | null) {
    this.player.writeUInt32LE(w ? (((w.serial ?? SERIAL) << this.c.bits) | 77) >>> 0 : 0xffffffff, this.c.places.m_hActiveWeapon);
    if (!w) return;
    this.weapon.writeInt32LE(w.clip ?? -1, this.c.places.m_iClip1);
    this.weapon.writeInt32LE(w.type ?? -1, this.c.places.m_iPrimaryAmmoType);
    this.weapon.writeInt32LE(w.alt ?? -1, this.c.places.m_iSecondaryAmmoType);
  }
  file() {
    return memoryFile([
      [BASE.engine, this.engineData],
      [BASE.client, this.clientData],
      [LIST, this.list],
      [PLAYER, this.player],
      [WEAPON, this.weapon],
      [CHANNEL, this.channel],
    ]);
  }
}
