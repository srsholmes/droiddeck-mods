namespace DeadCellsCompanion;

/// <summary>Plain values copied out of the game on its own thread. Nothing here points back into the game.</summary>
public sealed record Snapshot(RunValues? Run, IReadOnlyList<ItemValues> Items, LevelLayout? Level, int[] Explored, int? Room, int HeroX, int HeroY)
{
    /// <summary>The level's main map; the same as Level unless the player is in a side area or a rift.</summary>
    public LevelLayout? Main { get; init; }
}

public sealed record RunValues(
    int Life, int MaxLife, int Gold, int Cells, int Brutality, int Tactics, int Survival, int KillsWithoutHit, int Curse, double Seconds, bool? ClockRunning,
    int? Flask, int? FlaskMax, string? MainLevel);

/// <param name="Kind">The game's own word: Weapon, Active, Talisman, Perk, Aspect.</param>
public sealed record ItemValues(string Kind, string Id, int Position, int Ammo);

public sealed record LevelLayout(string Key, string? Id, int Width, int Height, IReadOnlyDictionary<int, RoomValues> Rooms);

/// <param name="Links">Openings: x and y inside the room, and the room behind.</param>
public sealed record RoomValues(int Id, int X, int Y, int Width, int Height, string? Type, string? ExitLevel, (int X, int Y, int Peer)[] Links);
