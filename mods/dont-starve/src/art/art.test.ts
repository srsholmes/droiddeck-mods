import { deflateRawSync } from "node:zlib";
import { expect, test } from "vitest";
import { layOut, readAtlas, readFont } from "./atlas.ts";
import { openTexture, readRegion } from "./ktex.ts";
import { unzip } from "./zip.ts";

/** An 8x8 DXT5 texture made by hand: the stored bottom left block is half transparent red, the others are solid blue. */
function handMade() {
  const block = (alpha: number, colour: number) => [alpha, alpha, 0, 0, 0, 0, 0, 0, colour & 255, colour >> 8, colour & 255, colour >> 8, 0, 0, 0, 0];
  const blue = block(255, 31);
  const pixels = [...block(128, 16 << 11), ...blue, ...blue, ...blue];
  const file = new Uint8Array(18 + pixels.length);
  const view = new DataView(file.buffer);
  view.setUint32(0, 0x4b544558);
  view.setUint32(4, (2 << 4) | (1 << 13), true);
  view.setUint16(8, 8, true);
  view.setUint16(10, 8, true);
  view.setUint32(14, pixels.length, true);
  file.set(pixels, 18);
  return file;
}

test("turns a texture the right way up and undoes the darkening", () => {
  const texture = openTexture(handMade());
  const all = readRegion(texture, 0, 0, 8, 8);
  expect([...all.slice(0, 4)]).toEqual([0, 0, 255, 255]);
  expect([...all.slice(7 * 8 * 4, 7 * 8 * 4 + 4)]).toEqual([255, 0, 0, 128]);
  expect([...readRegion(texture, 3, 7, 2, 1)]).toEqual([255, 0, 0, 128, 0, 0, 255, 255]);
});

test("a cut or foreign file is an error, not a wrong picture", () => {
  expect(() => openTexture(handMade().slice(0, 40))).toThrow("cut short");
  expect(() => openTexture(new Uint8Array(40))).toThrow("not a KTEX");
});

test("atlas positions are measured from the bottom", () => {
  const atlas = readAtlas(
    '<Elements><Element name="axe.tex" u1="0" u2="0.5" v1="0.75" v2="1" /><Element name="bad.tex" u1="0" u2="0" v1="0" v2="0" /></Elements>',
    64,
    64,
  );
  expect([...atlas]).toEqual([["axe", { x: 0, y: 0, w: 32, h: 16 }]]);
});

test("lettering, or nothing when a letter is missing", () => {
  const font = readFont(
    '<info size="100"/><common lineHeight="100" base="81"/><char id="65" x="1" y="2" width="3" height="4" xoffset="-1" yoffset="5" xadvance="10" />',
  );
  expect(layOut(font, "AA")).toMatchObject({ width: 20, places: [{ x: 0 }, { x: 10 }] });
  expect(layOut(font, "AB")).toBeUndefined();
});

test("a packed file inside a zip", async () => {
  const body = deflateRawSync(Buffer.from("hello"));
  const name = Buffer.from("font.fnt");
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50);
  local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(body.length, 20);
  central.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(30 + name.length + body.length, 16);
  const zip = new Uint8Array(Buffer.concat([local, name, body, central, name, end]));
  expect(new TextDecoder().decode(await unzip(zip, "font.fnt"))).toBe("hello");
  await expect(unzip(zip, "other")).rejects.toThrow("not in the zip");
});
