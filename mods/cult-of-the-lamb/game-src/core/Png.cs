using System.IO.Compression;

namespace CultOfTheLambCompanion;

#nullable enable

public static class Pixels
{
    public const int Marker = 8;

    /// <summary>
    /// What we draw onto nothing comes out with its colours already dimmed by how solid each point is. A PNG holds them undimmed, or
    /// soft edges would get dark rims.
    /// </summary>
    /// <param name="linear">The game mixes its colours as light, so the dimming has to be undone there.</param>
    public static void Straight(byte[] rgba, bool linear = false)
    {
        for (var i = 0; i + 3 < rgba.Length; i += 4)
        {
            int solid = rgba[i + 3];
            if (solid is 0 or 255) continue;
            for (var c = i; c < i + 3; c++) rgba[c] = linear ? Byte(Light[rgba[c]] * 255 / solid) : (byte)Math.Min(255, (rgba[c] * 255 + solid / 2) / solid);
        }
    }

    static readonly double[] Light = Enumerable.Range(0, 256).Select(n => n / 255.0).Select(v => v <= .04045 ? v / 12.92 : Math.Pow((v + .055) / 1.055, 2.4)).ToArray();

    static byte Byte(double light)
    {
        light = Math.Min(1, light);
        return (byte)Math.Round(255 * (light <= .0031308 ? light * 12.92 : 1.055 * Math.Pow(light, 1 / 2.4) - .055));
    }

    /// <summary>
    /// For after `Straight`: whether the soft points are still dimmed, because the drawings held dimmed colours and the shader dimmed
    /// them again. A dimmed colour is never brighter than its point is solid, so one that is tells they are not.
    /// </summary>
    public static bool StillDimmed(byte[] rgba, bool linear = false)
    {
        for (var i = 0; i + 3 < rgba.Length; i += 4)
        {
            int solid = rgba[i + 3], most = Math.Max(rgba[i], Math.Max(rgba[i + 1], rgba[i + 2]));
            if (solid is > 24 and < 230 && (linear ? Light[most] : most / 255.0) > solid / 255.0 + .06) return false;
        }
        return true;
    }

    /// <summary>Whether there is anything to see: not only empty points.</summary>
    /// <param name="lit">And not only black ones, which is what a shader of the game leaves when it misses its lights.</param>
    public static bool Visible(byte[] rgba, bool lit = false)
    {
        int solid = 0, bright = 0, enough = Math.Max(1, rgba.Length / 4 / 500);
        for (var i = 0; i + 3 < rgba.Length; i += 4)
        {
            if (rgba[i + 3] < 16) continue;
            solid++;
            if (Math.Max(rgba[i], Math.Max(rgba[i + 1], rgba[i + 2])) >= 32) bright++;
        }
        return solid >= enough && (!lit || bright >= enough);
    }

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
