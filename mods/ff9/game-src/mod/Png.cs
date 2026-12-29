using System;
using System.IO;
using UnityEngine;

namespace FF9Companion
{
    /// <summary>Writes a PNG without compression, on a background thread. Unity's own encoder only runs on the game thread.</summary>
    static class Png
    {
        static readonly uint[] Table = MakeTable();

        /// <param name="pixels">Rows from the top down.</param>
        public static void Write(Stream file, Color32[] pixels, int width, int height, bool alpha)
        {
            int channels = alpha ? 4 : 3, stride = width * channels + 1;
            byte[] raw = new byte[stride * height];
            int at = 0, from = 0;
            for (int y = 0; y < height; y++)
            {
                raw[at++] = 0; // no filter
                for (int x = 0; x < width; x++)
                {
                    Color32 c = pixels[from++];
                    raw[at++] = c.r;
                    raw[at++] = c.g;
                    raw[at++] = c.b;
                    if (alpha) raw[at++] = c.a;
                }
            }
            byte[] magic = { 137, 80, 78, 71, 13, 10, 26, 10 };
            file.Write(magic, 0, magic.Length);
            byte[] head = new byte[13];
            Put(head, 0, (uint)width);
            Put(head, 4, (uint)height);
            head[8] = 8;
            head[9] = (byte)(alpha ? 6 : 2);
            Chunk(file, "IHDR", head);
            Chunk(file, "IDAT", Stored(raw));
            Chunk(file, "IEND", new byte[0]);
        }

        /// <summary>A zlib stream made of stored blocks.</summary>
        static byte[] Stored(byte[] raw)
        {
            const int Block = 65535;
            int blocks = (raw.Length + Block - 1) / Block;
            byte[] zlib = new byte[2 + blocks * 5 + raw.Length + 4];
            zlib[0] = 0x78;
            zlib[1] = 0x01;
            int at = 2;
            uint a = 1, b = 0;
            for (int from = 0; from < raw.Length; from += Block)
            {
                int n = Math.Min(Block, raw.Length - from);
                zlib[at++] = (byte)(from + n == raw.Length ? 1 : 0);
                zlib[at++] = (byte)n;
                zlib[at++] = (byte)(n >> 8);
                zlib[at++] = (byte)~n;
                zlib[at++] = (byte)(~n >> 8);
                Buffer.BlockCopy(raw, from, zlib, at, n);
                at += n;
            }
            for (int i = 0; i < raw.Length; i++)
            {
                a += raw[i];
                if (a >= 65521) a -= 65521;
                b += a;
                if (b >= 65521) b -= 65521;
            }
            Put(zlib, at, (b << 16) | a);
            return zlib;
        }

        static void Chunk(Stream file, string type, byte[] data)
        {
            byte[] number = new byte[4], body = new byte[4 + data.Length];
            for (int i = 0; i < 4; i++) body[i] = (byte)type[i];
            Buffer.BlockCopy(data, 0, body, 4, data.Length);
            Put(number, 0, (uint)data.Length);
            file.Write(number, 0, 4);
            file.Write(body, 0, body.Length);
            uint crc = 0xffffffff;
            for (int i = 0; i < body.Length; i++) crc = Table[(crc ^ body[i]) & 255] ^ (crc >> 8);
            Put(number, 0, ~crc);
            file.Write(number, 0, 4);
        }

        static void Put(byte[] to, int at, uint value)
        {
            to[at] = (byte)(value >> 24);
            to[at + 1] = (byte)(value >> 16);
            to[at + 2] = (byte)(value >> 8);
            to[at + 3] = (byte)value;
        }

        static uint[] MakeTable()
        {
            uint[] table = new uint[256];
            for (uint n = 0; n < 256; n++)
            {
                uint c = n;
                for (int k = 0; k < 8; k++) c = (c & 1) != 0 ? 0xedb88320 ^ (c >> 1) : c >> 1;
                table[n] = c;
            }
            return table;
        }
    }
}
