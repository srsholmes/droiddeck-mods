namespace CelesteCompanion;

/// <summary>How long you have been in a room. The game counts deaths per room, but not time.</summary>
public sealed class Stay
{
    const long TicksPerMinute = 600_000_000;
    string? chapter, room;
    long since;

    /// <param name="time">Play time of this visit, in ticks. It starts again when the chapter does.</param>
    public long Minutes(string nowChapter, string nowRoom, long time)
    {
        if (nowChapter != chapter || nowRoom != room || time < since) (chapter, room, since) = (nowChapter, nowRoom, time);
        return (time - since) / TicksPerMinute;
    }

    public static long Whole(long ticks) => ticks / TicksPerMinute;
}
