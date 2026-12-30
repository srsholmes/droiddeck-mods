using System.IO.Compression;

namespace HollowKit;

#nullable enable

/// <summary>Places pictures on sheets, row by row. Give it the tallest first.</summary>
public sealed class SheetPacker
{
    public readonly int Size;
    const int Gap = 2;
    public const int Marker = 8; // the first rows hold Pixels' test picture
    int x = Gap, y = Marker + Gap, row;

    public SheetPacker(int size) { Size = size; }

    public int UsedHeight => Math.Min(Size, y + row + Gap);

    public bool TryPlace(int w, int h, out int left, out int top)
    {
        if (x + w + Gap > Size) { x = Gap; y += row + Gap; row = 0; }
        (left, top) = (x, y);
        if (x + w + Gap > Size || y + h + Gap > Size) return false;
        x += w + Gap;
        row = Math.Max(row, h);
        return true;
    }
}

public static class Pixels
{
    /// <summary>
    /// Reads the test picture in the first corner of a sheet: lower half red, upper half green. It says whether this computer hands
    /// back the whole sheet upside down, and whether it turned each picture while copying. Null when it is not there: do not use the sheet.
    /// </summary>
    public static (bool Sheet, bool Each)? Turned(byte[] rgba, int size)
    {
        bool Is(int row, int channel)
        {
            var at = (row * size + 1) * 4;
            return rgba[at + channel] > 200 && rgba[at + 1 - channel] < 60;
        }
        if (Is(0, 0)) return (false, false);
        if (Is(0, 1)) return (false, true);
        if (Is(size - 1, 0)) return (true, false);
        if (Is(size - 1, 1)) return (true, true);
        return null;
    }

    public static byte[] MarkerPicture()
    {
        const int n = SheetPacker.Marker;
        var rgba = new byte[n * n * 4];
        for (var i = 0; i < n * n; i++)
        {
            rgba[i * 4 + (i < n * n / 2 ? 0 : 1)] = 255;
            rgba[i * 4 + 3] = 255;
        }
        return rgba;
    }

    /// <summary>
    /// Where a corner of a sprite's own mesh goes on a sheet. The game packs its atlas tightly and turns some pictures over in it, so
    /// only the mesh tells which pixels belong to a sprite and which way up they are.
    /// </summary>
    /// <param name="x">The corner in the sprite's units, from its pivot.</param>
    /// <param name="pivotX">The pivot in pixels, from the picture's lower left.</param>
    /// <param name="left">The picture's lower left on the sheet.</param>
    public static (float X, float Y) Corner(float x, float y, float perUnit, float pivotX, float pivotY, int left, int bottom) =>
        (left + pivotX + x * perUnit, bottom + pivotY + y * perUnit);

    /// <summary>Nothing to see in it. The game has a few drawings like that. Four bytes to a pixel, the last one is how solid it is.</summary>
    public static bool Empty(byte[] pixels, int size, int x, int y, int w, int h)
    {
        for (var row = y; row < y + h; row++) for (var at = (row * size + x) * 4 + 3; at < (row * size + x + w) * 4; at += 4) if (pixels[at] > 8) return false;
        return true;
    }

    /// <summary>One picture cut out and tinted into a new sheet of the same width, whose rows run from the top down.</summary>
    /// <param name="turned">The picture's rows already run from the top down.</param>
    public static void Copy(byte[] from, byte[] to, int size, int x, int y, int w, int h, bool turned, float r, float g, float b, float a)
    {
        for (var row = 0; row < h; row++)
        {
            var s = ((y + row) * size + x) * 4;
            var d = ((y + (turned ? row : h - 1 - row)) * size + x) * 4;
            for (var i = 0; i < w; i++, s += 4, d += 4)
            {
                to[d] = (byte)(from[s] * r);
                to[d + 1] = (byte)(from[s + 1] * g);
                to[d + 2] = (byte)(from[s + 2] * b);
                to[d + 3] = (byte)(from[s + 3] * a);
            }
        }
    }

    public static void FlipRows(byte[] rgba, int size)
    {
        var stride = size * 4;
        var line = new byte[stride];
        for (int top = 0, bottom = size - 1; top < bottom; top++, bottom--)
        {
            Buffer.BlockCopy(rgba, top * stride, line, 0, stride);
            Buffer.BlockCopy(rgba, bottom * stride, rgba, top * stride, stride);
            Buffer.BlockCopy(line, 0, rgba, bottom * stride, stride);
        }
    }
}

/// <summary>Writes a PNG on a background thread; Unity's own encoder is not needed.</summary>
public static class Png
{
    static readonly uint[] Table = Enumerable.Range(0, 256).Select(n =>
    {
        var c = (uint)n;
        for (var k = 0; k < 8; k++) c = (c & 1) != 0 ? 0xedb88320 ^ (c >> 1) : c >> 1;
        return c;
    }).ToArray();

    /// <param name="rgba">Four bytes per pixel, rows from the top down.</param>
    public static void Write(Stream file, byte[] rgba, int width, int height)
    {
        file.Write(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }, 0, 8);
        var head = new byte[13];
        Put(head, 0, (uint)width);
        Put(head, 4, (uint)height);
        head[8] = 8;
        head[9] = 6;
        Chunk(file, "IHDR", head, head.Length);
        using var data = new Parts(file);
        data.WriteByte(0x78);
        data.WriteByte(0x01);
        uint a = 1, b = 0;
        using (var deflate = new DeflateStream(data, CompressionLevel.Fastest, true))
        {
            var line = new byte[width * 4 + 1];
            for (var y = 0; y < height; y++)
            {
                Buffer.BlockCopy(rgba, y * width * 4, line, 1, width * 4);
                deflate.Write(line, 0, line.Length);
                foreach (var v in line)
                {
                    a += v;
                    if (a >= 65521) a -= 65521;
                    b += a;
                    if (b >= 65521) b -= 65521;
                }
            }
        }
        var sum = new byte[4];
        Put(sum, 0, (b << 16) | a);
        data.Write(sum, 0, 4);
        data.Send();
        Chunk(file, "IEND", head, 0);
    }

    static void Chunk(Stream file, string type, byte[] data, int length)
    {
        var number = new byte[4];
        var name = new byte[4];
        for (var i = 0; i < 4; i++) name[i] = (byte)type[i];
        Put(number, 0, (uint)length);
        file.Write(number, 0, 4);
        file.Write(name, 0, 4);
        file.Write(data, 0, length);
        var crc = 0xffffffff;
        foreach (var v in name) crc = Table[(crc ^ v) & 255] ^ (crc >> 8);
        for (var i = 0; i < length; i++) crc = Table[(crc ^ data[i]) & 255] ^ (crc >> 8);
        Put(number, 0, ~crc);
        file.Write(number, 0, 4);
    }

    /// <summary>Passes the squeezed picture on in small parts, so the whole of it is never in memory.</summary>
    sealed class Parts : Stream
    {
        readonly Stream file;
        readonly byte[] part = new byte[1 << 16];
        int used;

        public Parts(Stream file) => this.file = file;

        public override void Write(byte[] from, int offset, int count)
        {
            while (count > 0)
            {
                if (used == part.Length) Send();
                var n = Math.Min(count, part.Length - used);
                Buffer.BlockCopy(from, offset, part, used, n);
                (used, offset, count) = (used + n, offset + n, count - n);
            }
        }

        /// <summary>The packer calls Flush whenever it likes: only what is full goes out before Send.</summary>
        public override void Flush() { }
        public void Send() { if (used > 0) Chunk(file, "IDAT", part, used); used = 0; }

        public override bool CanRead => false;
        public override bool CanSeek => false;
        public override bool CanWrite => true;
        public override long Length => throw new NotSupportedException();
        public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
        public override int Read(byte[] to, int offset, int count) => throw new NotSupportedException();
        public override long Seek(long offset, SeekOrigin from) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
    }

    static void Put(byte[] to, int at, uint value)
    {
        to[at] = (byte)(value >> 24);
        to[at + 1] = (byte)(value >> 16);
        to[at + 2] = (byte)(value >> 8);
        to[at + 3] = (byte)value;
    }
}
