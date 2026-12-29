namespace TerrariaCompanion;

#nullable enable

/// <summary>What a recipe asks for, copied out of the game once. An id from <see cref="GroupBase"/> up stands for a group such as "any wood".</summary>
public sealed class Row
{
    public const int GroupBase = 1000000;
    public Makeable Makes = new();
    public int Station = -1;
    public bool Water, Honey, Lava, Snow, Graveyard, TorchFavor, Mechdusa;
    public List<Need> Needs = new();
}

/// <summary>What is in reach at this moment.</summary>
public sealed class Reach
{
    public Dictionary<int, int> Items = new();
    public HashSet<int> Stations = new();
    public bool Water, Honey, Lava, Snow, Graveyard, TorchFavor, Mechdusa;

    public void Add(int id, int count)
    {
        Items.TryGetValue(id, out var had);
        Items[id] = had + count;
    }

    /// <summary>Changes only when the answer can change.</summary>
    public string Key() => string.Join(",", Items.OrderBy(i => i.Key).Select(i => i.Key + ":" + i.Value)) + "|" +
        string.Join(",", Stations.OrderBy(s => s)) + "|" + Water + Honey + Lava + Snow + Graveyard + TorchFavor + Mechdusa;
}

/// <summary>The game's own crafting rules (Recipe.UpdateRecipeList), worked out without touching the game's list.</summary>
public static class Recipes
{
    public const int Most = 150;
    /// <summary>How many pictures an item's file holds; the launcher asks the game.</summary>
    public static Func<int, int?> Frames = _ => null;
    static readonly string[] Useful = { "tool", "weapon", "armor", "accessory", "heal", "mana", "ammo", "potion", "other", "block" };

    public static Craft Craftable(IEnumerable<Row> rows, Reach reach, IReadOnlyDictionary<int, int[]> groups)
    {
        var have = new Dictionary<int, int>(reach.Items);
        foreach (var g in groups) have[Row.GroupBase + g.Key] = g.Value.Sum(id => reach.Items.TryGetValue(id, out var n) ? n : 0);
        var found = new List<Makeable>();
        foreach (var row in rows)
        {
            if (row.Needs.Count == 0 || !Allowed(row, reach)) continue;
            var times = int.MaxValue;
            foreach (var need in row.Needs)
            {
                have.TryGetValue(need.id, out var n);
                times = Math.Min(times, n / Math.Max(1, need.c));
                if (times == 0) break;
            }
            if (times == 0) continue;
            var m = row.Makes;
            found.Add(new Makeable
            {
                id = m.id, f = m.f, n = m.n, r = m.r, k = m.k, c = m.c, times = times, pick = m.pick, axe = m.axe, hammer = m.hammer, damage = m.damage,
                defense = m.defense, place = m.place, gives = m.gives,
                needs = row.Needs.Select(need =>
                {
                    var id = Shown(need.id, reach, groups);
                    return new Need { id = id, f = Frames(id), n = need.n, c = need.c, have = have[need.id] };
                }).ToList(),
            });
        }
        // The same thing by two recipes is one line: the one there is more material for.
        var best = found.GroupBy(m => m.id).Select(g => g.OrderByDescending(m => m.times).First()).ToList();
        return new Craft
        {
            total = best.Count,
            items = best.OrderBy(m => Array.IndexOf(Useful, m.k)).ThenByDescending(m => m.r).ThenBy(m => m.id).Take(Most).ToList(),
        };
    }

    static bool Allowed(Row row, Reach at) =>
        (row.Station < 0 || at.Stations.Contains(row.Station)) && (!row.Water || at.Water) && (!row.Honey || at.Honey) && (!row.Lava || at.Lava) &&
        (!row.Snow || at.Snow) && (!row.Graveyard || at.Graveyard) && (!row.TorchFavor || at.TorchFavor) && (!row.Mechdusa || at.Mechdusa);

    /// <summary>A group has no picture: show the member the player has most of.</summary>
    static int Shown(int id, Reach reach, IReadOnlyDictionary<int, int[]> groups)
    {
        if (id < Row.GroupBase) return id;
        return groups[id - Row.GroupBase].OrderByDescending(i => reach.Items.TryGetValue(i, out var n) ? n : 0).First();
    }
}
