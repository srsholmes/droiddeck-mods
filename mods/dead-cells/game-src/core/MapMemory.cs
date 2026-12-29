namespace DeadCellsCompanion;

/// <summary>The map the player is on, the main map of the level, and the rooms seen on every map so far.</summary>
public sealed class MapMemory
{
    readonly Dictionary<string, HashSet<int>> explored = [];
    int rooms;

    public LevelLayout? Layout { get; private set; }

    /// <summary>Stays while the player is in a side area or a rift: the level's exits are here.</summary>
    public LevelLayout? Main { get; private set; }

    /// <param name="index">
    /// Place in the game's list of the level's maps, 0 for the main one. The areas behind its doors have the same id and seed,
    /// and each map numbers its rooms from 0, so nothing else tells them apart.
    /// </param>
    public static string Key(object? run, object? id, int seed, int index) => $"{run}:{id}:{seed}:{index}";

    /// <param name="roomCount">The game's own count: an entry that is not a room is skipped in the copy.</param>
    public bool Has(string key, int roomCount) => Layout?.Key == key && rooms == roomCount;

    public void Enter(LevelLayout layout, int roomCount, bool main)
    {
        Layout = layout;
        rooms = roomCount;
        if (main) Main = layout;
        explored.TryAdd(layout.Key, []);
    }

    public void See(int room) => explored[Layout!.Key].Add(room);

    public int[] Seen => Layout == null ? [] : [.. explored[Layout.Key]];
}
