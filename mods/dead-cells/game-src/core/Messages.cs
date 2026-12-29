using System.Text.RegularExpressions;

namespace DeadCellsCompanion;

/// <summary>Turns a snapshot into the messages of src/protocol.ts. Names come from the catalog; until it is loaded, from the ids.</summary>
public static partial class Messages
{
    public static object Run(Snapshot s, Catalog? catalog, IReadOnlySet<string> backdrops)
    {
        if (s.Run is not { } r) return new { active = false };
        var level = catalog?.Levels.ContainsKey(s.Level?.Id ?? "") == true ? s.Level!.Id : r.MainLevel ?? s.Level?.Id;
        return new
        {
            active = true, life = r.Life, maxLife = r.MaxLife, gold = r.Gold, cells = r.Cells,
            stats = new { brutality = r.Brutality, tactics = r.Tactics, survival = r.Survival },
            noHitKills = r.KillsWithoutHit >= 0 ? r.KillsWithoutHit : (int?)null, // the game sets it far below zero where it does not count
            curse = r.Curse > 0 ? r.Curse : (int?)null,
            time = (int)r.Seconds, clock = r.ClockRunning,
            flask = r.Flask is { } left && r.FlaskMax is { } max ? new { left, max } : null,
            biome = level == null ? null : catalog?.PlaceName(level) ?? Words(level),
            backdrop = catalog == null ? null : GameArt.BackdropFor(catalog, backdrops, level),
        };
    }

    static readonly Dictionary<string, string> Slots = new() { ["Weapon"] = "weapon", ["Active"] = "skill", ["Talisman"] = "amulet", ["Perk"] = "mutation", ["Aspect"] = "aspect" };

    public static object Gear(Snapshot s, Catalog? catalog) => new
    {
        items = s.Items.Where(i => Slots.ContainsKey(i.Kind) && (i.Position >= 0 || i.Kind is not ("Weapon" or "Active"))).Select(i =>
        {
            var known = catalog?.Items.GetValueOrDefault(i.Id);
            return new
            {
                // Two weapons are in the hands; the game stores a third one, in the backpack, at position 2.
                slot = i.Kind == "Weapon" && i.Position >= 2 ? "backpack" : Slots[i.Kind],
                pos = i.Position >= 0 ? i.Position : (int?)null,
                id = i.Id, name = known?.Name ?? Words(i.Id),
                icon = known?.Icon is { Length: 2 } icon ? icon : null,
                stats = known?.Stats is { Length: > 0 } stats ? stats : null,
                ammo = known?.LimitedAmmo == true && i.Ammo >= 0 ? i.Ammo : (int?)null,
            };
        }).ToArray(),
    };

    /// <summary>Explored rooms only: an unexplored one never leaves the game, just the opening that leads to it.</summary>
    public static object? Map(Snapshot s, Catalog? catalog)
    {
        if (s.Level is not { } level) return null;
        var explored = s.Explored.ToHashSet();
        return new
        {
            level = level.Key,
            rooms = s.Explored.Where(level.Rooms.ContainsKey).Order().Select(id => level.Rooms[id]).Select(r => new
            {
                id = r.Id, x = r.X, y = r.Y, w = r.Width, h = r.Height, type = r.Type,
                to = r.ExitLevel == null ? null : catalog?.PlaceName(r.ExitLevel) ?? Words(r.ExitLevel),
                links = r.Links.Select(l => new[] { l.X, l.Y, explored.Contains(l.Peer) ? 1 : 0 }).ToArray(),
            }).ToArray(),
        };
    }

    public static object Here(Snapshot s) => new { x = s.HeroX, y = s.HeroY, room = s.Room };

    public static object? DoorList(Snapshot s, Catalog? catalog)
    {
        if (catalog == null || s.Run == null) return null;
        var id = (s.Main ?? s.Level)?.Id is { } own && catalog.Levels.ContainsKey(own) ? own : s.Run.MainLevel;
        if (id == null) return null;
        // A side area has no exits of its own, so the main map's count there too.
        string[] exits = [.. new[] { s.Main, s.Level }.OfType<LevelLayout>().SelectMany(l => l.Rooms.Values).Select(r => r.ExitLevel).OfType<string>().Distinct()];
        return new { doors = Doors.Ahead(catalog, id, exits).Select(d => new { name = d.Name, at = d.At, when = d.When }).ToArray() };
    }

    /// <summary>"T_PrisonDepths" to "Prison Depths".</summary>
    public static string Words(string id) => Gaps().Replace(id.StartsWith("T_") || id.StartsWith("P_") ? id[2..] : id, " ").Replace('_', ' ');

    [GeneratedRegex("(?<=[a-z])(?=[A-Z0-9])")]
    private static partial Regex Gaps();
}
