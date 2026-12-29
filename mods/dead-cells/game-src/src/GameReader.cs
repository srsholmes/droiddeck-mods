using CompanionKit;
using dc.level;
using dc.tool;
using dc.tool.mainSkills.blackboards;

namespace DeadCellsCompanion;

/// <summary>
/// The only file that touches game objects. Runs on the game thread, reads and never writes.
/// Stats come from the hero: GameData's copies are only brought up to date between levels.
/// </summary>
public sealed class GameReader(ModLog log)
{
    readonly MapMemory maps = new();
    readonly Dictionary<string, int> failures = [];
    LevelMap? layoutOf;
    int layoutRooms;

    /// <summary>Values this game build does not hand out. The page leaves them out and says so.</summary>
    public IEnumerable<string> Missing => failures.Where(f => f.Value >= 3).Select(f => f.Key);

    /// <summary>Cheap enough for several times a second, so running through a room still counts as having seen it.</summary>
    public void TrackRoom()
    {
        if (Current() is not var (hero, game)) return;
        var map = game.curLevel?.map;
        if (map == null) return;
        ReadLayout(game, map);
        if (map.getRoomAt(hero.cx, hero.cy) is { } room) maps.See(room.id);
    }

    public Snapshot Read()
    {
        if (Current() is not var (hero, game)) return new Snapshot(null, [], null, [], null, 0, 0);
        TrackRoom();
        var data = game.data;
        var flask = Optional("flask", () =>
        {
            var board = (HealBlackBoard)hero.mainSkillsManager.getBlackBoard(HealBlackBoard.Class);
            return (Left: board.healings, Max: board.get_maxHealings());
        });
        var run = new RunValues(
            hero.life, hero.maxLife, data.money, hero.cells, hero.brutalityTier, hero.tacticTier, hero.survivalTier, data.killCount, hero.curseCounter,
            data.gameTimeS, Optional("clock", () => game.isGameTimeRunning()), flask?.Left, flask?.Max, data.mainLevel?.ToString());

        var items = new List<ItemValues>();
        var list = hero.inventory.items;
        for (var i = 0; i < list.length; i++)
            if ((object)list.getDyn(i) is InventItem item && Kind(item) is var (kind, id)) items.Add(new ItemValues(kind, id, item.posID, item.ammo));

        var map = game.curLevel?.map;
        var here = map?.getRoomAt(hero.cx, hero.cy);
        if (map == null) return new Snapshot(run, items, null, [], null, hero.cx, hero.cy);
        return new Snapshot(run, items, maps.Layout, maps.Seen, here?.id, hero.cx, hero.cy) { Main = maps.Main };
    }

    static (dc.en.Hero, dc.pr.Game)? Current()
    {
        var hero = ModCore.Modules.Game.Instance.HeroInstance;
        var game = dc.pr.Game.Class.ME;
        return hero == null || game?.data == null ? null : (hero, game);
    }

    /// <summary>Rooms do not move, so they are copied once per level.</summary>
    void ReadLayout(dc.pr.Game game, LevelMap map)
    {
        var rooms = map.rooms;
        if (ReferenceEquals(map, layoutOf) && layoutRooms == rooms.length) return;
        var index = IndexOfLevel(game);
        var key = MapMemory.Key(game.data.curRunId, map.id, map.seed, index);
        if (maps.Has(key, rooms.length))
        {
            layoutOf = map;
            return;
        }
        var copy = new Dictionary<int, RoomValues>();
        for (var i = 0; i < rooms.length; i++)
        {
            if ((object)rooms.getDyn(i) is not Room r) continue;
            var links = new List<(int, int, int)>();
            for (var l = 0; l < (r.links?.length ?? 0); l++)
                if ((object)r.links!.getDyn(l) is RoomLink { peer: { } peer } link) links.Add((link.cx, link.cy, peer.id));
            copy[r.id] = new RoomValues(r.id, r.x, r.y, r.wid, r.hei, r.rType?.ToString(), r.exitLevel?.ToString(), [.. links]);
        }
        var layout = new LevelLayout(key, map.id?.ToString(), map.wid, map.hei, copy);
        maps.Enter(layout, rooms.length, main: index == 0);
        layoutOf = map;
        layoutRooms = rooms.length;
        failures.Clear(); // a new level gets a fresh try at the values that failed in the last one
        log.Line($"level {layout.Id} map {index}: {copy.Count} rooms, {copy.Values.Sum(r => r.Links.Length)} openings, exits {string.Join(",", copy.Values.Select(r => r.ExitLevel).OfType<string>())}");
    }

    /// <summary>The game builds the main map first, then the areas behind its doors, and adds a rift when the player opens one.</summary>
    static int IndexOfLevel(dc.pr.Game game)
    {
        var levels = game.subLevels;
        for (var i = 0; i < levels.length; i++)
            if ((object)levels.getDyn(i) is dc.pr.Level level && level.HashlinkPointer == game.curLevel.HashlinkPointer) return i;
        return -1;
    }

    // Reflection, because the enum's base type is not visible to a plain net11.0 build.
    static readonly System.Reflection.PropertyInfo KindOf = typeof(InventItem).GetProperty("kind")!;
    static readonly Dictionary<Type, System.Reflection.PropertyInfo?> KindId = [];

    static (string, string)? Kind(InventItem item)
    {
        if (KindOf.GetValue(item) is not { } kind) return null;
        var type = kind.GetType();
        if (!KindId.TryGetValue(type, out var id)) KindId[type] = id = type.GetProperty("Param0");
        return id?.GetValue(kind)?.ToString() is { } name ? (type.Name, name) : null;
    }

    /// <summary>A value the page can do without: after three failures in a row it is not asked for again on this level.</summary>
    T? Optional<T>(string name, Func<T> read) where T : struct
    {
        var failed = failures.GetValueOrDefault(name);
        if (failed >= 3) return null;
        try
        {
            var value = read();
            failures[name] = 0;
            return value;
        }
        catch (Exception e)
        {
            failures[name] = failed + 1;
            log.Line($"cannot read {name}: {e.GetType().Name}: {e.Message}");
            return null;
        }
    }
}
