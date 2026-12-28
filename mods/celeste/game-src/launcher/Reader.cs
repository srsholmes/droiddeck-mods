using Celeste;
using Microsoft.Xna.Framework;
using Monocle;

namespace CelesteCompanion;

#nullable enable

/// <summary>
/// Reads the game's own objects, on the game's thread, and only reads. One method per topic: a field another version does
/// not have fails when its method is first compiled, so it costs that topic and no other.
/// </summary>
static class Reader
{
    /// <summary>Says once, in the log, what was left out and why.</summary>
    public static Action<string> Say = _ => { };

    static readonly Stay stay = new();
    static string chapterSent = "", roomSent = "", foundSent = "";

    public static string GameVersion() => global::Celeste.Celeste.Instance.Version.ToString();

    static Session? Visit() => (Engine.Scene as Level)?.Session;
    public static bool Playing() => Visit() != null && SaveData.Instance != null;
    public static bool HasSave() => SaveData.Instance != null && AreaData.Areas != null && SaveData.Instance.Areas.Count > 0;

    static string Key(Session s) => s.Area.ID + "/" + (int)s.Area.Mode;
    static string Hex(Color c) => c.R.ToString("x2") + c.G.ToString("x2") + c.B.ToString("x2");
    static string? Known(string text) => string.IsNullOrEmpty(text) || text == "XXX" ? null : text; // the game's word for "no such text"
    static int Tile(float at) => (int)Math.Floor(at / 8f) * 8;

    static Berry Spot(EntityData e) => new()
    {
        id = new EntityID(e.Level.Name, e.ID).Key, room = e.Level.Name,
        x = e.Level.Bounds.X + (int)e.Position.X, y = e.Level.Bounds.Y + (int)e.Position.Y,
    };

    public static object? Chapter()
    {
        var s = Visit()!;
        if (chapterSent == Key(s)) return null;
        var area = AreaData.Areas[s.Area.ID];
        var mode = area.Mode[(int)s.Area.Mode];
        var c = new Chapter
        {
            id = s.Area.ID, side = (int)s.Area.Mode, name = Known(Dialog.Clean(area.Name)) ?? area.Name, map = mode.Path, emblem = area.Icon,
            @base = Hex(area.TitleBaseColor), accent = Hex(area.TitleAccentColor), spikes = area.Spike,
            // The two hearts that are not placed in the map as such: Forsaken City's bird and Reflection's statue.
            // Farewell's only heart is a fake one that never counts, though the game's DetectedHeartGem has it.
            hasHeart = mode.MapData.Levels.Any(l => l.Entities.Any(e => e.Name == "blackGem" && !e.Bool("fake"))) || (s.Area.Mode == AreaMode.Normal && s.Area.ID is 1 or 6),
        };
        foreach (var l in mode.MapData.Levels) c.rooms.Add(new RoomBox { n = l.Name, x = l.Bounds.X, y = l.Bounds.Y, w = l.Bounds.Width, h = l.Bounds.Height });

        c.sections.Add(new Section());
        foreach (var point in mode.Checkpoints ?? new CheckpointData[0])
            if (point != null) c.sections.Add(new Section { room = point.Level, name = Known(Dialog.Clean(point.Name)) });
        foreach (var berry in mode.MapData.Strawberries.OrderBy(b => b.Int("order")))
        {
            if (berry.Bool("moon")) { Say($"chapter {c.id}: the moon berry in {berry.Level.Name} is a secret and is not listed"); continue; }
            var at = berry.Int("checkpointID");
            if (at < 0 || at >= c.sections.Count) { Say($"chapter {c.id}: berry {Spot(berry).id} names section {at} of {c.sections.Count}; listed under the last one"); at = c.sections.Count - 1; }
            c.sections[at].berries.Add(Spot(berry));
        }
        if (mode.MapData.Goldenberries.Count > 0) c.golden = Spot(mode.MapData.Goldenberries[0]).id;
        c.hasCassette = mode.MapData.Levels.Any(l => l.Entities.Any(e => e.Name == "cassette"));
        chapterSent = Key(s);
        return c;
    }

    public static object? Room()
    {
        var s = Visit()!;
        var key = Key(s) + "/" + s.Level;
        if (roomSent == key) return null;
        var level = s.LevelData;
        if (level == null) { Say($"room {key} is not in the map's list; no tip for it"); return null; }
        roomSent = key;
        return new Room
        {
            n = level.Name,
            things = level.Entities.Select(e => e.Name).Distinct().OrderBy(n => n, StringComparer.Ordinal).ToList(),
            wind = level.WindPattern != WindController.Patterns.None ? true : null,
        };
    }

    public static object? Now()
    {
        var level = (Level)Engine.Scene;
        var s = level.Session;
        var player = level.Tracker.GetEntity<Player>();
        var there = player != null && !player.Dead;
        return new Now
        {
            chapter = s.Area.ID, side = (int)s.Area.Mode, room = s.Level, x = there ? Tile(player!.Position.X) : null, y = there ? Tile(player!.Position.Y) : null,
            roomDeaths = s.DeathsInCurrentLevel, deaths = s.Deaths,
            roomMinutes = stay.Minutes(Key(s), s.Level, s.Time), minutes = Stay.Whole(s.Time),
            paused = level.Paused,
            golden = there && player!.Leader.Followers.Any(f => f.Entity is Strawberry { Golden: true }),
        };
    }

    public static object? Found()
    {
        var s = Visit()!;
        var save = SaveData.Instance;
        var area = save.Areas[s.Area.ID];
        var side = area.Modes[(int)s.Area.Mode];
        var cassette = area.Cassette || s.Cassette;
        var heart = side.HeartGem || s.HeartGem;
        // Counts first: the lists are only copied when one of them grew.
        var key = $"{Key(s)} {save.FileSlot} {save.Time / (10 * TimeSpan.TicksPerMinute)} {side.Strawberries.Count} {side.Checkpoints.Count} {s.LevelFlags.Count} {s.Level} {cassette} {heart}";
        if (foundSent == key) return null;
        foundSent = key;
        return new Found
        {
            chapter = s.Area.ID, side = (int)s.Area.Mode, slot = save.FileSlot, fileMinutes = Stay.Whole(save.Time), cassette = cassette, heart = heart,
            berries = side.Strawberries.Select(b => b.Key).OrderBy(k => k, StringComparer.Ordinal).ToList(),
            rooms = s.LevelFlags.OrderBy(k => k, StringComparer.Ordinal).ToList(),
            checkpoints = side.Checkpoints.OrderBy(k => k, StringComparer.Ordinal).ToList(),
        };
    }

    public static object? Journal()
    {
        var save = SaveData.Instance;
        var j = new Journal
        {
            berries = save.TotalStrawberries, goldens = save.TotalGoldenStrawberries, hearts = save.TotalHeartGems, cassettes = save.TotalCassettes,
            deaths = save.TotalDeaths, sides = save.UnlockedModes,
        };
        for (var i = 0; i < AreaData.Areas.Count && i < save.Areas.Count; i++)
        {
            var area = AreaData.Areas[i];
            var mine = save.Areas[i];
            // As the chapter wheel does: what is not unlocked has no name.
            var reached = i <= save.UnlockedAreas && (i < 10 || save.RevealedChapter9);
            // The game's own count of berries has the golden and moon ones in it, and those of all sides; its total has not.
            var red = area.Mode[0].MapData?.Strawberries.Count(b => !b.Bool("moon") && mine.Modes[0].Strawberries.Contains(new EntityID(b.Level.Name, b.ID)));
            var row = new JournalRow
            {
                id = i, interlude = area.Interlude, name = reached ? Known(Dialog.Clean(area.Name)) : null, emblem = reached ? area.Icon : null,
                berries = red ?? 0, total = area.Mode[0].TotalStrawberries, cassette = mine.Cassette,
            };
            for (var m = 0; m < mine.Modes.Length && area.HasMode((AreaMode)m); m++)
            {
                var golden = area.Mode[m].MapData?.Goldenberries;
                row.done.Add(mine.Modes[m].Completed);
                if (area.CanFullClear) row.hearts.Add(mine.Modes[m].HeartGem);
                row.goldens.Add(golden != null && golden.Any(g => mine.Modes[m].Strawberries.Contains(new EntityID(g.Level.Name, g.ID))));
            }
            j.chapters.Add(row);
        }
        return j;
    }
}
