using System.IO.Compression;

namespace TerrariaCompanion;

#nullable enable

/// <summary>The world cut into squares, each one a picture with a fixed name.</summary>
public static class Pieces
{
    /// <summary>The largest world of the game is 8400 x 2400 tiles.</summary>
    public const int Size = 600, Columns = 14, Rows = 4;

    public static string FileName(int n) => n.ToString("00") + ".png";

    /// <summary>All pieces of a world, the player's own first, then by distance.</summary>
    public static List<int> Order(int width, int height, double x, double y)
    {
        var list = new List<(int N, double Far)>();
        for (var row = 0; row < Math.Min(Rows, (height + Size - 1) / Size); row++)
            for (var column = 0; column < Math.Min(Columns, (width + Size - 1) / Size); column++)
            {
                double dx = (column + 0.5) * Size - x, dy = (row + 0.5) * Size - y;
                list.Add((row * Columns + column, dx * dx + dy * dy));
            }
        return list.OrderBy(p => p.Far).Select(p => p.N).ToList();
    }

    /// <summary>The first pass over a world: what is left of it, but every fourth turn the player's own piece again, so that digging shows meanwhile.</summary>
    public static int First(List<int> todo, int turn, int own)
    {
        if (turn % 4 == 0) return own;
        var n = todo[0];
        todo.RemoveAt(0);
        return n;
    }

    /// <summary>Pieces that show on the panel around the player and are worth looking at often.</summary>
    public static List<int> Near(int width, int height, double x, double y, int around)
    {
        var order = Order(width, height, x, y);
        return order.Where(n =>
        {
            int left = n % Columns * Size, top = n / Columns * Size;
            return x + around >= left && x - around < left + Size && y + around >= top && y - around < top + Size;
        }).ToList();
    }
}

/// <summary>Writes a see-through picture. The runtime's own classes for this need Windows drawing, which Wine may lack.</summary>
public static class Png
{
    static readonly uint[] Table = Enumerable.Range(0, 256).Select(n =>
    {
        var c = (uint)n;
        for (var k = 0; k < 8; k++) c = (c & 1) != 0 ? 0xedb88320 ^ (c >> 1) : c >> 1;
        return c;
    }).ToArray();

    /// <param name="rgba">Four bytes per pixel, rows from the top down.</param>
    public static byte[] Make(byte[] rgba, int width, int height)
    {
        using var file = new MemoryStream();
        file.Write(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }, 0, 8);
        var head = new byte[13];
        Put(head, 0, (uint)width);
        Put(head, 4, (uint)height);
        head[8] = 8;
        head[9] = 6;
        Chunk(file, "IHDR", head);
        using var data = new MemoryStream();
        data.WriteByte(0x78);
        data.WriteByte(0x01);
        uint a = 1, b = 0;
        using (var deflate = new DeflateStream(data, CompressionMode.Compress, true))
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
        Chunk(file, "IDAT", data.ToArray());
        Chunk(file, "IEND", new byte[0]);
        return file.ToArray();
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
        to[at] = (byte)(value >> 24);
        to[at + 1] = (byte)(value >> 16);
        to[at + 2] = (byte)(value >> 8);
        to[at + 3] = (byte)value;
    }
}
