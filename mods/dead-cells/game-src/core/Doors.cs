namespace DeadCellsCompanion;

/// <summary>Which timed doors lie ahead. The page does the counting down.</summary>
public static class Doors
{
    /// <param name="At">The first second at which it is closed.</param>
    public sealed record Door(string Name, int At, string When);

    /// <param name="levelId">The biome or passage the player is in.</param>
    /// <param name="exits">Passages this level really has in this run; empty when unknown, then the database's list is used.</param>
    public static List<Door> Ahead(Catalog catalog, string levelId, IReadOnlyCollection<string> exits)
    {
        var doors = new List<Door>();
        if (!catalog.Levels.TryGetValue(levelId, out var here)) return doors;
        var seen = new HashSet<string>();

        void Add(IEnumerable<string> passages, string when)
        {
            foreach (var id in passages)
                if (catalog.Levels[id].TimedMinutes is { } minutes && seen.Add(id))
                    doors.Add(new Door(catalog.PlaceName(id)!, (int)Math.Round(minutes * 60) + 1, when)); // the game gives one second more (ChallengeZDoor.checkChallengeCondition)
        }

        // The run's own exits prove which expansions the player has; doors further on in other expansions stay out.
        var owned = exits.Append(levelId).Select(id => catalog.Levels.GetValueOrDefault(id)?.Dlc).OfType<string>().ToHashSet();
        IEnumerable<string> From(Catalog.Level biome) => biome.Next.Where(id =>
            catalog.Levels.TryGetValue(id, out var l) && l.Passage && (l.Dlc == null || owned.Contains(l.Dlc)));
        IEnumerable<string> Beyond(IEnumerable<string> passages) => passages.SelectMany(id => catalog.Levels[id].Next)
            .Where(id => catalog.Levels.TryGetValue(id, out var l) && (l.Dlc == null || owned.Contains(l.Dlc)))
            .SelectMany(id => From(catalog.Levels[id])).Distinct();

        List<string> frontier;
        if (here.Passage)
        {
            Add([levelId], "here");
            frontier = [levelId];
        }
        else
        {
            var real = exits.Where(id => catalog.Levels.TryGetValue(id, out var l) && l.Passage).Distinct().ToList();
            frontier = real.Count > 0 ? real : [.. From(here)];
            Add(frontier, "next");
        }
        for (var depth = 0; depth < 4; depth++)
        {
            var before = doors.Count;
            frontier = [.. Beyond(frontier)];
            Add(frontier, "later");
            if (doors.Count > before) break;
        }
        return doors;
    }
}
