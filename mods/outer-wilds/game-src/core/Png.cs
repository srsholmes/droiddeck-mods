using System.IO.Compression;

namespace OuterWildsCompanion;

#nullable enable

public static class Pixels
{
    public const int Marker = 8;

    /// <summary>The test picture: lower half red, upper half green, rows from the bottom up as Unity takes them.</summary>
    public static byte[] MarkerPicture()
    {
        var rgba = new byte[Marker * Marker * 4];
        for (var i = 0; i < Marker * Marker; i++)
        {
            rgba[i * 4 + (i < Marker * Marker / 2 ? 0 : 1)] = 255;
            rgba[i * 4 + 3] = 255;
        }
        return rgba;
    }

    /// <summary>Whether this computer hands pictures back with the top row first. Null: the test picture did not come back, so do not trust any.</summary>
    public static bool? TopFirst(byte[] rgba)
    {
        if (rgba.Length != Marker * Marker * 4) return null;
        var last = rgba.Length - 4;
        bool red(int at) => rgba[at] > 200 && rgba[at + 1] < 60;
        bool green(int at) => rgba[at + 1] > 200 && rgba[at] < 60;
        if (red(0) && green(last)) return false;
        if (green(0) && red(last)) return true;
        return null;
    }

    /// <summary>The size a picture is copied at: whole, never larger than it is.</summary>
    public static (int W, int H) Fit(int w, int h, int most)
    {
        var scale = Math.Min(1.0, most / (double)Math.Max(w, h));
        return (Math.Max(1, (int)Math.Round(w * scale)), Math.Max(1, (int)Math.Round(h * scale)));
    }
}

/// <summary>Writes a PNG without Unity, so it can be done on a background thread.</summary>
public static class Png
{
    static readonly uint[] Table = Enumerable.Range(0, 256).Select(n =>
    {
        var c = (uint)n;
        for (var k = 0; k < 8; k++) c = (c & 1) != 0 ? 0xedb88320 ^ (c >> 1) : c >> 1;
        return c;
    }).ToArray();

    /// <param name="rgba">Four bytes per pixel.</param>
    /// <param name="topFirst">Whether its first row is the top one.</param>
    public static void Write(Stream file, byte[] rgba, int width, int height, bool topFirst)
    {
        file.Write(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }, 0, 8);
        var head = new byte[13];
        Put(head, 0, (uint)width);
        Put(head, 4, (uint)height);
        (head[8], head[9]) = (8, 6);
        Chunk(file, "IHDR", head);
        using var data = new MemoryStream();
        data.WriteByte(0x78);
        data.WriteByte(0x01);
        uint a = 1, b = 0;
        using (var deflate = new DeflateStream(data, CompressionLevel.Fastest, true))
        {
            var line = new byte[width * 4 + 1];
            for (var y = 0; y < height; y++)
            {
                Buffer.BlockCopy(rgba, (topFirst ? y : height - 1 - y) * width * 4, line, 1, width * 4);
                deflate.Write(line, 0, line.Length);
                foreach (var v in line) { a = (a + v) % 65521; b = (b + a) % 65521; }
            }
        }
        var sum = new byte[4];
        Put(sum, 0, (b << 16) | a);
        data.Write(sum, 0, 4);
        Chunk(file, "IDAT", data.ToArray());
        Chunk(file, "IEND", Array.Empty<byte>());
    }

    static void Chunk(Stream file, string type, byte[] data)
    {
        var number = new byte[4];
        var body = new byte[4 + data.Length];
        for (var i = 0; i < 4; i++) body[i] = (byte)type[i];
        Buffer.BlockCopy(data, 0, body, 4, data.Length);
        Put(number, 0, (uint)data.Length);
        file.Write(number, 0, 4);
        file.Write(body, 0, body.Length);
        var crc = 0xffffffff;
        foreach (var v in body) crc = Table[(crc ^ v) & 255] ^ (crc >> 8);
        Put(number, 0, ~crc);
        file.Write(number, 0, 4);
    }

    static void Put(byte[] to, int at, uint value)
    {
        for (var i = 0; i < 4; i++) to[at + i] = (byte)(value >> (24 - 8 * i));
    }
}
