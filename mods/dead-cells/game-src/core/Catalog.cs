using System.Text;
using Newtonsoft.Json.Linq;

namespace DeadCellsCompanion;

/// <summary>What the game's own database says about items and levels, with English names. Built from res.pak, never from this repo.</summary>
public sealed class Catalog
{
    public sealed record Item(string Name, int[] Icon, string[] Stats, bool LimitedAmmo);

    /// <param name="Passage">The short stretch between two biomes, where timed doors stand.</param>
    /// <param name="TimedMinutes">Run time at which the passage's timed door closes.</param>
    public sealed record Level(string Id, string Name, bool Passage, double? TimedMinutes, string[] Next, string? Dlc);

    public Dictionary<string, Item> Items { get; } = new(StringComparer.Ordinal);
    public Dictionary<string, Level> Levels { get; } = new(StringComparer.Ordinal);

    public static Catalog From(Pak pak) => new(Encoding.UTF8.GetString(pak.Read("data.cdb")), Translations(pak.Read("lang/main.en.mo")));

    public Catalog(string cdb, Dictionary<string, string> english)
    {
        string English(JToken row) => (english.TryGetValue((string?)row["name"] ?? "", out var e) && e.Length > 0 ? e : (string?)row["name"] ?? (string)row["id"]!).Trim();
        static bool Tagged(JToken row, string tag) => row["tags"]?.Any(t => (string?)t["tag"] == tag) == true;
        var sheets = ((JArray)JObject.Parse(cdb)["sheets"]!).ToDictionary(s => (string)s["name"]!, s => (JArray)s["lines"]!);
        foreach (var row in sheets["item"])
        {
            var icon = row["icon"];
            Items[(string)row["id"]!] = new Item(
                English(row),
                icon == null ? [] : [(int)icon["x"]!, (int)icon["y"]!],
                [.. new[] { "tier1", "tier2" }.Select(t => (string?)row[t] switch { "Brutality" => "brutality", "Tactic" => "tactics", "Survival" => "survival", _ => null }).OfType<string>()],
                Tagged(row, "LimitedAmmo") && !Tagged(row, "DisableVerboseAmmo")); // the second: the game hides the count too, as for a boomerang
        }
        foreach (var row in sheets["level"])
        {
            var id = (string)row["id"]!;
            Levels[id] = new Level(
                id,
                English(row),
                id.StartsWith("T_", StringComparison.Ordinal),
                (double?)row["props"]?["timedDoor"],
                [.. row["nextLevels"]?.Select(n => (string?)n["level"]).OfType<string>() ?? []],
                (string?)row["dlc"]);
        }
    }

    /// <summary>"Stilt Village, Slumbering Sanctuary" for a passage, the biome's own name otherwise.</summary>
    public string? PlaceName(string? id)
    {
        if (id == null || !Levels.TryGetValue(id, out var level)) return null;
        if (!level.Passage) return level.Name;
        var names = level.Next.Where(Levels.ContainsKey).Select(n => Levels[n]).Where(l => l.Dlc == null || l.Dlc == level.Dlc || level.Next.Length == 1).Select(l => l.Name).Distinct().ToArray();
        return names.Length > 0 ? string.Join(", ", names) : level.Name;
    }

    /// <summary>A GNU .mo file: the game's text (mostly French) to English.</summary>
    public static Dictionary<string, string> Translations(byte[] mo)
    {
        if (mo.Length < 20 || BitConverter.ToUInt32(mo, 0) != 0x950412de) throw new InvalidDataException("not a .mo file");
        int I(int at) => BitConverter.ToInt32(mo, at);
        string S(int table, int i) => Encoding.UTF8.GetString(mo, I(table + 8 * i + 4), I(table + 8 * i));
        var result = new Dictionary<string, string>(StringComparer.Ordinal);
        for (var i = 0; i < I(8); i++) result[S(I(12), i)] = S(I(16), i);
        return result;
    }
}
