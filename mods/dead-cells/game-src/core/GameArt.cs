using System.Text;

namespace DeadCellsCompanion;

/// <summary>
/// Copies the few pictures the page draws with from the player's own res.pak into the mod's data folder. The archive is
/// 2 GB and DroidDeck can only hand the page whole files, so the page cannot open it itself.
/// </summary>
public static class GameArt
{
    const string Backdrops = "textures/loadingScreens/";

    /// <summary>Pictures inside atlas/ui.png the page uses.</summary>
    static readonly string[] Wanted =
    [
        "boxValidation", "skillBgA", "iconCell", "iconCoin27", "leaderboardTime", "mapCircleTeleport", "mapCircleHero", "chestCurse", "heart_full",
        "worldMapBeheaded0",
    ];

    /// <summary>Name to [x, y, width, height] in ui.png.</summary>
    public static Dictionary<string, int[]> Sprites(byte[] atlas)
    {
        using var r = new BinaryReader(new MemoryStream(atlas), Encoding.UTF8);
        if (Encoding.ASCII.GetString(r.ReadBytes(4)) != "BATL") throw new InvalidDataException("atlas/ui.atlas has an unknown format");
        string Text() => Encoding.UTF8.GetString(r.ReadBytes(r.ReadByte()));
        var found = new Dictionary<string, int[]>();
        var page = Text();
        while (page.Length > 0)
        {
            for (var name = Text(); name.Length > 0; name = Text())
            {
                int index = r.ReadUInt16(), x = r.ReadUInt16(), y = r.ReadUInt16(), w = r.ReadUInt16(), h = r.ReadUInt16();
                r.ReadBytes(8); // the untrimmed frame
                var shortName = name[(name.LastIndexOf('/') + 1)..];
                if (index == 0 && page == "ui.png" && Wanted.Contains(shortName)) found.TryAdd(shortName, [x, y, w, h]);
            }
            if (r.BaseStream.Position >= r.BaseStream.Length) break;
            page = Text();
        }
        return found;
    }

    /// <summary>Loading screens, by level id.</summary>
    public static HashSet<string> BackdropIds(Pak pak) =>
        [.. pak.Names.Where(n => n.StartsWith(Backdrops, StringComparison.Ordinal) && n.EndsWith(".png", StringComparison.Ordinal)).Select(n => n[Backdrops.Length..^4])];

    /// <summary>Copies what is missing. Returns how many files it wrote; none after the first start.</summary>
    public static int Copy(Pak pak, string folder)
    {
        var stamp = Path.Combine(folder, "source.txt");
        var fresh = File.Exists(stamp) && File.ReadAllText(stamp) == pak.Stamp;
        var written = 0;
        void One(string name, string to)
        {
            var target = Path.Combine(folder, to);
            if (fresh && File.Exists(target)) return;
            Directory.CreateDirectory(Path.GetDirectoryName(target)!);
            var bytes = pak.Read(name);
            if (bytes.Length < 8 || bytes[1] != 'P' || bytes[2] != 'N' || bytes[3] != 'G') throw new InvalidDataException($"{name} is not a PNG");
            File.WriteAllBytes(target + ".part", bytes);
            File.Move(target + ".part", target, overwrite: true);
            written++;
        }
        One("atlas/ui.png", "ui.png");
        One("cardIcons.png", "cardIcons.png");
        foreach (var id in BackdropIds(pak)) One(Backdrops + id + ".png", $"loading/{id}.png");
        File.WriteAllText(stamp, pak.Stamp);
        return written;
    }

    /// <summary>The loading screen that fits a level: its own, or that of the biome a passage leads to.</summary>
    public static string? BackdropFor(Catalog catalog, IReadOnlySet<string> ids, string? levelId)
    {
        if (levelId == null) return null;
        if (ids.Contains(levelId)) return levelId;
        return catalog.Levels.TryGetValue(levelId, out var level) && level.Passage ? level.Next.FirstOrDefault(ids.Contains) : null;
    }
}
