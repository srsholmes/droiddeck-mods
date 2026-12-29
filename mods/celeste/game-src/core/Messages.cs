namespace CelesteCompanion;

// The topics of ../../src/protocol.ts, field for field. A null field is left out of the message.
#nullable enable

public sealed class Hello { public string mod = ""; public string? game; public bool? files; }

public sealed class Status
{
    public string stage = "menu";
    public Dictionary<string, string> parts = new();
    public double slowestMs;
    public string? error;
}

public sealed class RoomBox { public string n = ""; public int x, y, w, h; }
public sealed class Berry { public string id = "", room = ""; public int x, y; }
public sealed class Section { public string? name, room; public List<Berry> berries = new(); }

public sealed class Chapter
{
    public int id, side;
    public string name = "", map = "", emblem = "", @base = "", accent = "";
    public string? spikes, golden;
    public List<RoomBox> rooms = new();
    public List<Section> sections = new();
    public bool hasCassette, hasHeart;
}

public sealed class Found
{
    public int chapter, side, slot;
    public long fileMinutes;
    public List<string> berries = new(), rooms = new(), checkpoints = new();
    public bool cassette, heart;
}

public sealed class Now
{
    public int chapter, side;
    public string room = "";
    public int? x, y;
    public int roomDeaths, deaths;
    public long roomMinutes, minutes;
    public bool paused, golden;
}

public sealed class Room { public string n = ""; public List<string> things = new(); public bool? wind; }

public sealed class JournalRow
{
    public int id, berries, total;
    public string? name, emblem;
    public bool interlude, cassette;
    public List<bool> done = new(), hearts = new(), goldens = new();
}

public sealed class Journal
{
    public int berries, goldens, hearts, cassettes, deaths, sides;
    public List<JournalRow> chapters = new();
}
