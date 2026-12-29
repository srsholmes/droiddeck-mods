using System.Text;

namespace DeadCellsCompanion;

/// <summary>Reads files out of the game's res.pak (the Heaps "PAK" archive). Read only, and it shares the file with the game.</summary>
public sealed class Pak : IDisposable
{
    readonly FileStream file;
    readonly Dictionary<string, (long At, int Size)> entries = new(StringComparer.Ordinal);

    /// <summary>Changes when the archive does.</summary>
    public string Stamp { get; }
    public IEnumerable<string> Names => entries.Keys;

    public Pak(string path)
    {
        file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
        try
        {
            using var head = new BinaryReader(file, Encoding.UTF8, leaveOpen: true);
            if (head.ReadByte() != 'P' || head.ReadByte() != 'A' || head.ReadByte() != 'K') throw new InvalidDataException("not a PAK file");
            var version = head.ReadByte();
            if (version > 1) throw new InvalidDataException($"PAK version {version} is unknown");
            var headerSize = head.ReadInt32();
            head.ReadInt32();
            if (headerSize < 16 || headerSize > 64 << 20) throw new InvalidDataException("bad PAK header");
            Stamp = $"{file.Length}-{(version == 1 ? Convert.ToHexString(head.ReadBytes(64)) : "")}";
            using var table = new BinaryReader(new MemoryStream(head.ReadBytes(headerSize - (int)file.Position)), Encoding.UTF8);
            ReadEntry(table, "", headerSize, 0);
        }
        catch
        {
            file.Dispose();
            throw;
        }
    }

    void ReadEntry(BinaryReader r, string folder, long dataStart, int depth)
    {
        if (depth > 32) throw new InvalidDataException("PAK folders are too deep");
        var name = Encoding.UTF8.GetString(r.ReadBytes(r.ReadByte()));
        var path = folder.Length == 0 ? name : folder + "/" + name;
        var flags = r.ReadByte();
        if ((flags & 1) != 0)
        {
            for (var n = r.ReadInt32(); n > 0; n--) ReadEntry(r, path, dataStart, depth + 1);
            return;
        }
        var at = (flags & 2) != 0 ? (long)r.ReadDouble() : r.ReadUInt32();
        var size = r.ReadInt32();
        r.ReadInt32(); // checksum
        entries[path] = (dataStart + at, size);
    }

    public bool Has(string name) => entries.ContainsKey(name);

    public byte[] Read(string name)
    {
        if (!entries.TryGetValue(name, out var e)) throw new FileNotFoundException($"res.pak has no {name}");
        if (e.Size < 0 || e.At < 0 || e.At + e.Size > file.Length) throw new InvalidDataException($"{name} lies outside res.pak");
        var bytes = new byte[e.Size];
        file.Position = e.At;
        file.ReadExactly(bytes);
        return bytes;
    }

    public void Dispose() => file.Dispose();
}
